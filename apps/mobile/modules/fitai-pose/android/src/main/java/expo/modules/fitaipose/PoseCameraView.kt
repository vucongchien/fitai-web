package expo.modules.fitaipose

import android.content.Context
import android.os.SystemClock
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

class PoseCameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onPose by EventDispatcher()
  private val onCameraError by EventDispatcher()
  private val preview = PreviewView(context)
  private val executor = Executors.newSingleThreadExecutor()
  private val environment = OrtEnvironment.getEnvironment()
  private var session: OrtSession? = null
  private var provider: ProcessCameraProvider? = null
  private var previewUseCase: Preview? = null
  private var analyzer: ImageAnalysis? = null
  private var requestedPath = ""
  @Volatile private var active = false
  @Volatile private var generation = 0
  private var disposed = false
  private val input = FloatArray(3 * 640 * 640)

  init {
    preview.scaleType = PreviewView.ScaleType.FIT_CENTER
    addView(preview, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  fun setModel(path: String) {
    if (disposed) return
    if (requestedPath == path) return
    requestedPath = path
    val currentGeneration = generation
    executor.execute {
      try {
        val root = File(context.filesDir, "pose-models").canonicalFile
        val model = File(path).canonicalFile
        require(model.parentFile == root && model.extension == "onnx") { "Invalid cached model path" }
        session?.close()
        session = null
        val options = OrtSession.SessionOptions()
        options.setIntraOpNumThreads(2)
        val loaded = options.use { environment.createSession(model.absolutePath, it) }
        val shape = (loaded.inputInfo.values.first().info as TensorInfo).shape
        if (!shape.contentEquals(longArrayOf(1, 3, 640, 640))) {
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
    if (isAttachedToWindow && value) bindCamera() else unbindCamera()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (active) bindCamera()
  }

  override fun onDetachedFromWindow() {
    active = false
    generation += 1
    unbindCamera()
    executor.execute {
      session?.close()
      session = null
    }
    super.onDetachedFromWindow()
  }

  fun dispose() {
    if (disposed) return
    disposed = true
    active = false
    generation += 1
    unbindCamera()
    executor.execute {
      session?.close()
      session = null
    }
    executor.shutdown()
  }

  private fun bindCamera() {
    if (analyzer != null) return
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      if (!active || !isAttachedToWindow || analyzer != null) return@addListener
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
        analysis.setAnalyzer(executor) { image -> analyze(image) }
        previewUseCase = cameraPreview
        analyzer = analysis
        provider!!.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, cameraPreview, analysis)
      } catch (error: Exception) {
        unbindCamera()
        reportError(error)
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun unbindCamera() {
    analyzer?.clearAnalyzer()
    val cameraPreview = previewUseCase
    val analysis = analyzer
    if (cameraPreview != null && analysis != null) provider?.unbind(cameraPreview, analysis)
    analyzer = null
    previewUseCase = null
  }

  private fun analyze(image: ImageProxy) {
    try {
      val current = session ?: return
      if (!active) return
      val start = SystemClock.elapsedRealtimeNanos()
      packFrame(image)
      OnnxTensor.createTensor(environment, FloatBuffer.wrap(input), longArrayOf(1, 3, 640, 640)).use { tensor ->
        current.run(mapOf(current.inputNames.first() to tensor)).use { output ->
          val result = output[0] as OnnxTensor
          val shape = result.info.shape
          require(shape.size == 3 && shape[1] == 56L) { "Expected a COCO-17 YOLO pose output [1, 56, N]" }
          val data = result.floatBuffer
          val anchors = shape[2].toInt()
          var best = -1
          var bestScore = 0.5f
          for (index in 0 until anchors) {
            val score = data.get(4 * anchors + index)
            if (score > bestScore) {
              bestScore = score
              best = index
            }
          }
          val points = if (best < 0) emptyList() else (0 until 17).map { joint ->
            mapOf(
              "x" to data.get((5 + joint * 3) * anchors + best).toDouble(),
              "y" to data.get((6 + joint * 3) * anchors + best).toDouble(),
              "score" to data.get((7 + joint * 3) * anchors + best).toDouble()
            )
          }
          val finished = SystemClock.elapsedRealtimeNanos()
          onPose(mapOf(
            "keypoints" to points,
            "timestampMs" to finished / 1_000_000.0,
            "latencyMs" to (finished - start) / 1_000_000.0
          ))
        }
      }
    } catch (error: Exception) {
      active = false
      post { unbindCamera() }
      reportError(error)
    } finally {
      image.close()
    }
  }

  private fun packFrame(image: ImageProxy) {
    val rotation = image.imageInfo.rotationDegrees
    val sourceWidth = image.width
    val sourceHeight = image.height
    val rotatedWidth = if (rotation == 90 || rotation == 270) sourceHeight else sourceWidth
    val rotatedHeight = if (rotation == 90 || rotation == 270) sourceWidth else sourceHeight
    val scale = min(640.0 / rotatedWidth, 640.0 / rotatedHeight)
    val offsetX = (640 - rotatedWidth * scale) / 2
    val offsetY = (640 - rotatedHeight * scale) / 2
    val plane = image.planes[0]
    val buffer = plane.buffer
    val pixels = 640 * 640
    input.fill(114f / 255f)
    for (y in 0 until 640) {
      val ry = (y - offsetY) / scale
      if (ry < 0 || ry >= rotatedHeight) continue
      for (x in 0 until 640) {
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
        val target = y * 640 + x
        input[target] = (buffer.get(source).toInt() and 255) / 255f
        input[pixels + target] = (buffer.get(source + 1).toInt() and 255) / 255f
        input[2 * pixels + target] = (buffer.get(source + 2).toInt() and 255) / 255f
      }
    }
  }

  private fun reportError(error: Exception) {
    post { onCameraError(mapOf("message" to (error.message ?: "Camera processing failed"))) }
  }
}
