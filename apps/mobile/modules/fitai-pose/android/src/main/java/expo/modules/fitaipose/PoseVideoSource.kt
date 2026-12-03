package expo.modules.fitaipose

import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import android.widget.VideoView
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

internal class PoseVideoSource(
  context: Context,
  uri: Uri,
  private val onFrame: (Bitmap, Double, () -> Unit) -> Unit,
  onFinished: () -> Unit,
  onError: (Exception) -> Unit
) {
  val view = VideoView(context)
  private val main = Handler(Looper.getMainLooper())
  private var bitmap: Bitmap? = null
  private var disposed = false
  private var copying = false
  private var ended = false
  private var position = -1
  private val sample = object : Runnable {
    override fun run() {
      if (disposed || ended) return
      val frame = bitmap
      if (!copying && frame != null && view.isPlaying && view.holder.surface.isValid) {
        val time = view.currentPosition
        if (time > position) {
          copying = true
          try {
            PixelCopy.request(view, frame, { result ->
              if (!disposed && result == PixelCopy.SUCCESS) {
                position = time
                onFrame(frame, time.toDouble()) { main.post { copied(onFinished) } }
              } else copied(onFinished)
            }, main)
          } catch (failure: IllegalArgumentException) {
            copying = false
            onError(failure)
            return
          }
        }
      }
      main.postDelayed(this, 66)
    }
  }

  init {
    view.setOnPreparedListener { player ->
      player.setVolume(0f, 0f)
      val width = max(1, player.videoWidth)
      val height = max(1, player.videoHeight)
      val factor = min(1.0, 480.0 / max(width, height))
      bitmap = Bitmap.createBitmap(
        max(1, (width * factor).roundToInt()),
        max(1, (height * factor).roundToInt()),
        Bitmap.Config.ARGB_8888
      )
      view.start()
      main.post(sample)
    }
    view.setOnCompletionListener {
      ended = true
      if (!copying && !disposed) onFinished()
    }
    view.setOnErrorListener { _, _, _ ->
      onError(IllegalStateException("This video could not be played. Try a different clip."))
      true
    }
    view.setVideoURI(uri)
  }

  private fun copied(onFinished: () -> Unit) {
    copying = false
    if (ended && !disposed) onFinished()
  }

  fun close() {
    disposed = true
    main.removeCallbacks(sample)
    view.stopPlayback()
    bitmap = null
  }
}
