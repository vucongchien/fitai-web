package expo.modules.fitaipose

import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.os.SystemClock
import android.view.Gravity
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import ai.onnxruntime.TensorInfo
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.File
import java.nio.FloatBuffer
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.min

private const val POSE_SIZE = 640
private const val POSE_CHANNELS = 3

class PoseCameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true
  private val onPose by EventDispatcher()
  private val onCameraError by EventDispatcher()
  private val onVideoEnded by EventDispatcher()
  private val preview = PreviewView(context)
  private val executor = Executors.newSingleThreadExecutor()
  private val environment = OrtEnvironment.getEnvironment()
  private var session: OrtSession? = null
  private var provider: ProcessCameraProvider? = null
  private var previewUseCase: Preview? = null
  private var analyzer: ImageAnalysis? = null
  private var requestedPath = ""
  private var videoUri: String? = null
  private var video: PoseVideoSource? = null
  private var frontCamera = false
  @Volatile private var trackingEpoch = 0
  private var lockedBox: FloatArray? = null
  private var trackedEpoch = -1
  private var lastInferenceMs = 0L
  @Volatile private var active = false
  @Volatile private var generation = 0
  private var disposed = false
  private val input = FloatArray(POSE_CHANNELS * POSE_SIZE * POSE_SIZE)
  private val inputShape = longArrayOf(1, POSE_CHANNELS.toLong(), POSE_SIZE.toLong(), POSE_SIZE.toLong())
  private val videoPixels = IntArray(480 * 480)

  init {
    preview.scaleType = PreviewView.ScaleType.FIT_CENTER
    addView(preview, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  fun setModel(path: String) {
    if (disposed) return
    if (requestedPath == path && session != null) return
    requestedPath = path
    val currentGeneration = generation
    executor.execute {
      try {
        val root = File(context.filesDir, "pose-models").canonicalFile
        val model = File(path).canonicalFile
        require(model.parentFile == root && model.extension == "onnx") { "Invalid cached model path" }
        session?.close()
        session = null
        lockedBox = null
        val options = OrtSession.SessionOptions()
        options.setIntraOpNumThreads(2)
        val loaded = options.use { environment.createSession(model.absolutePath, it) }
        val shape = (loaded.inputInfo.values.first().info as TensorInfo).shape
        if (!shape.contentEquals(inputShape)) {
          loaded.close()
          error("The mobile pose model must have input shape [1, 3, 640, 640]")
        }
        if (currentGeneration == generation) session = loaded else loaded.close()
      } catch (error: Exception) {
        reportError(error)
      }
    }
  }

  fun setActive(value: Boolean) {
    if (disposed) return
    active = value
    if (isAttachedToWindow && value) bindSource() else unbindSource()
  }

  fun setFrontCamera(value: Boolean) {
    if (frontCamera == value) return
    frontCamera = value
    if (active && isAttachedToWindow && videoUri == null) {
      unbindSource()
      bindSource()
    }
  }

  fun setVideoUri(uri: String?) {
    if (videoUri == uri) return
    videoUri = uri
    if (active && isAttachedToWindow) {
      unbindSource()
      bindSource()
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (requestedPath.isNotEmpty() && session == null) setModel(requestedPath)
    if (active) bindSource()
  }

  override fun onDetachedFromWindow() {
    unbindSource()
    super.onDetachedFromWindow()
  }

  fun dispose() {
    if (disposed) return
    disposed = true
    active = false
    generation += 1
    unbindSource()
    executor.execute {
      session?.close()
      session = null
    }
    executor.shutdown()
  }

  private fun bindSource() {
    val source = videoUri
    if (source == null) {
      preview.visibility = VISIBLE
      bindCamera()
      return
    }
    if (video != null) return
    try {
      val uri = Uri.parse(source)
      require(uri.scheme == "file" || uri.scheme == "content") { "Choose a video on this device." }
      preview.visibility = GONE
      val sourceEpoch = trackingEpoch
      video = PoseVideoSource(context, uri, { frame, time, done ->
        executor.execute {
          try {
            if (active && sourceEpoch == trackingEpoch) {
              val start = SystemClock.elapsedRealtimeNanos()
              packBitmap(frame)
              infer(frame.width, frame.height, start, sourceEpoch, time)
            }
          } catch (error: Exception) {
            active = false
            post { unbindSource() }
            reportError(error)
          } finally {
            done()
          }
        }
      }, { onVideoEnded(emptyMap<String, Any>()) }, { error ->
        unbindSource()
        reportError(error)
      }).also { sourceView ->
        addView(sourceView.view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT).apply {
          gravity = Gravity.CENTER
        })
      }
    } catch (error: Exception) {
      reportError(error)
    }
  }

  private fun unbindSource() {
    unbindCamera()
    video?.let { source ->
      source.close()
      removeView(source.view)
    }
    video = null
  }

  private fun bindCamera() {
    if (analyzer != null) return
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      if (!active || !isAttachedToWindow || analyzer != null || videoUri != null) return@addListener
      try {
        val owner = appContext.currentActivity as? LifecycleOwner ?: error("Camera lifecycle is unavailable")
        provider = future.get()
        val cameraPreview = Preview.Builder().build()
        cameraPreview.setSurfaceProvider(preview.surfaceProvider)
        val analysis = ImageAnalysis.Builder()
          .setTargetResolution(Size(640, 480))
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
          .build()
        val sourceEpoch = trackingEpoch
        analysis.setAnalyzer(executor) { image -> analyze(image, sourceEpoch) }
        previewUseCase = cameraPreview
        analyzer = analysis
        val selector = if (frontCamera) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        provider!!.bindToLifecycle(owner, selector, cameraPreview, analysis)
      } catch (error: Exception) {
        unbindCamera()
        reportError(error)
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun unbindCamera() {
    trackingEpoch += 1
    analyzer?.clearAnalyzer()
    val cameraPreview = previewUseCase
    val analysis = analyzer
    if (cameraPreview != null && analysis != null) provider?.unbind(cameraPreview, analysis)
    analyzer = null
    previewUseCase = null
  }

  private fun analyze(image: ImageProxy, sourceEpoch: Int) {
    try {
      if (session == null) return
      if (!active || sourceEpoch != trackingEpoch) return
      val now = SystemClock.elapsedRealtime()
      if (now - lastInferenceMs < 66) return
      lastInferenceMs = now
      val start = SystemClock.elapsedRealtimeNanos()
      packFrame(image)
      val rotation = image.imageInfo.rotationDegrees
      val width = if (rotation == 90 || rotation == 270) image.height else image.width
      val height = if (rotation == 90 || rotation == 270) image.width else image.height
      infer(width, height, start, sourceEpoch)
    } catch (error: Exception) {
      active = false
      post { unbindCamera() }
      reportError(error)
    } finally {
      image.close()
    }
  }

  private fun infer(width: Int, height: Int, start: Long, sourceEpoch: Int, videoTime: Double? = null) {
      if (sourceEpoch != trackingEpoch) return
      if (trackedEpoch != sourceEpoch) {
        lockedBox = null
        trackedEpoch = sourceEpoch
      }
      val current = session ?: return
      OnnxTensor.createTensor(environment, FloatBuffer.wrap(input), inputShape).use { tensor ->
        current.run(mapOf(current.inputNames.first() to tensor)).use { output ->
          val result = output[0] as OnnxTensor
          val shape = result.info.shape
          require(shape.size == 3 && shape[1] == 56L) { "Expected a COCO-17 YOLO pose output [1, 56, N]" }
          val data = result.floatBuffer
          val anchors = shape[2].toInt()
          var best = -1
          var bestScore = 0.5f
          val previous = lockedBox
          for (index in 0 until anchors) {
            val score = data.get(4 * anchors + index)
            val box = floatArrayOf(data.get(index), data.get(anchors + index), data.get(2 * anchors + index), data.get(3 * anchors + index))
            val samePerson = previous == null || boxOverlap(previous, box) > 0.3f
            if (score > bestScore && samePerson) {
              bestScore = score
              best = index
            }
          }
          if (best >= 0) lockedBox = floatArrayOf(data.get(best), data.get(anchors + best), data.get(2 * anchors + best), data.get(3 * anchors + best))
          val scale = min(POSE_SIZE.toDouble() / width, POSE_SIZE.toDouble() / height)
          val offsetX = (POSE_SIZE - width * scale) / 2
          val offsetY = (POSE_SIZE - height * scale) / 2
          val points = if (best < 0) emptyList() else (0 until 17).map { joint ->
            val x = (data.get((5 + joint * 3) * anchors + best) - offsetX) / scale / width
            val y = (data.get((6 + joint * 3) * anchors + best) - offsetY) / scale / height
            mapOf(
              "x" to x.coerceIn(0.0, 1.0),
              "y" to y.coerceIn(0.0, 1.0),
              "score" to if (x in 0.0..1.0 && y in 0.0..1.0) data.get((7 + joint * 3) * anchors + best).toDouble() else 0.0
            )
          }
          val finished = SystemClock.elapsedRealtimeNanos()
          onPose(mapOf(
            "keypoints" to points,
            "timestampMs" to (videoTime ?: finished / 1_000_000.0),
            "latencyMs" to (finished - start) / 1_000_000.0,
            "width" to width,
            "height" to height
          ))
        }
      }
  }

  private fun packBitmap(bitmap: Bitmap) {
    val width = bitmap.width
    val height = bitmap.height
    val scale = min(POSE_SIZE.toDouble() / width, POSE_SIZE.toDouble() / height)
    val offsetX = (POSE_SIZE - width * scale) / 2
    val offsetY = (POSE_SIZE - height * scale) / 2
    val pixels = POSE_SIZE * POSE_SIZE
    bitmap.getPixels(videoPixels, 0, width, 0, 0, width, height)
    input.fill(114f / 255f)
    for (y in 0 until POSE_SIZE) {
      val sy = (y - offsetY) / scale
      if (sy < 0 || sy >= height) continue
      val row = sy.toInt() * width
      for (x in 0 until POSE_SIZE) {
        val sx = (x - offsetX) / scale
        if (sx < 0 || sx >= width) continue
        val color = videoPixels[row + sx.toInt()]
        val target = y * POSE_SIZE + x
        input[target] = ((color shr 16) and 255) / 255f
        input[pixels + target] = ((color shr 8) and 255) / 255f
        input[2 * pixels + target] = (color and 255) / 255f
      }
    }
  }

  private fun packFrame(image: ImageProxy) {
    val rotation = image.imageInfo.rotationDegrees
    val sourceWidth = image.width
    val sourceHeight = image.height
    val rotatedWidth = if (rotation == 90 || rotation == 270) sourceHeight else sourceWidth
    val rotatedHeight = if (rotation == 90 || rotation == 270) sourceWidth else sourceHeight
    val scale = min(POSE_SIZE.toDouble() / rotatedWidth, POSE_SIZE.toDouble() / rotatedHeight)
    val offsetX = (POSE_SIZE - rotatedWidth * scale) / 2
    val offsetY = (POSE_SIZE - rotatedHeight * scale) / 2
    val plane = image.planes[0]
    val buffer = plane.buffer
    val pixels = POSE_SIZE * POSE_SIZE
    input.fill(114f / 255f)
    for (y in 0 until POSE_SIZE) {
      val ry = (y - offsetY) / scale
      if (ry < 0 || ry >= rotatedHeight) continue
      for (x in 0 until POSE_SIZE) {
        val rx = (x - offsetX) / scale
        if (rx < 0 || rx >= rotatedWidth) continue
        val sx: Int
        val sy: Int
        when (rotation) {
          90 -> { sx = ry.toInt(); sy = sourceHeight - 1 - rx.toInt() }
          180 -> { sx = sourceWidth - 1 - rx.toInt(); sy = sourceHeight - 1 - ry.toInt() }
          270 -> { sx = sourceWidth - 1 - ry.toInt(); sy = rx.toInt() }
          else -> { sx = rx.toInt(); sy = ry.toInt() }
        }
        val source = max(0, min(sourceHeight - 1, sy)) * plane.rowStride +
          max(0, min(sourceWidth - 1, sx)) * plane.pixelStride
        val target = y * POSE_SIZE + x
        input[target] = (buffer.get(source).toInt() and 255) / 255f
        input[pixels + target] = (buffer.get(source + 1).toInt() and 255) / 255f
        input[2 * pixels + target] = (buffer.get(source + 2).toInt() and 255) / 255f
      }
    }
  }

  private fun boxOverlap(a: FloatArray, b: FloatArray): Float {
    val left = max(a[0] - a[2] / 2, b[0] - b[2] / 2)
    val top = max(a[1] - a[3] / 2, b[1] - b[3] / 2)
    val right = min(a[0] + a[2] / 2, b[0] + b[2] / 2)
    val bottom = min(a[1] + a[3] / 2, b[1] + b[3] / 2)
    val intersection = max(0f, right - left) * max(0f, bottom - top)
    return intersection / max(0.001f, a[2] * a[3] + b[2] * b[3] - intersection)
  }

  private fun reportError(error: Exception) {
    post { onCameraError(mapOf("message" to (error.message ?: "Camera processing failed"))) }
  }
}
