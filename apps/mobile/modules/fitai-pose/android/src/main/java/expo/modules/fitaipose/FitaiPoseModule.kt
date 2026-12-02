package expo.modules.fitaipose

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

class FitaiPoseModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FitaiPose")
    Events("onDownloadProgress")

    AsyncFunction("prepareModel") { source: String, expectedHash: String, expectedBytes: Int ->
      require(expectedHash.matches(Regex("[a-fA-F0-9]{64}"))) { "Invalid model hash" }
      require(expectedBytes in 1..15_000_000) { "Model exceeds the 15 MB budget" }
      val url = URL(source)
      require(url.protocol == "https" && url.userInfo == null) { "Model URL must use HTTPS" }
      val context = requireNotNull(appContext.reactContext)
      val directory = File(context.filesDir, "pose-models").apply { mkdirs() }
      val target = File(directory, "${expectedHash.lowercase()}.onnx")
      if (target.exists() && target.length() == expectedBytes.toLong() && sha256(target) == expectedHash.lowercase()) {
        return@AsyncFunction target.absolutePath
      }
      target.delete()
      val temporary = File.createTempFile("pose-", ".part", directory)
      val connection = url.openConnection() as HttpURLConnection
      try {
        connection.connectTimeout = 15_000
        connection.readTimeout = 30_000
        connection.instanceFollowRedirects = false
        require(connection.responseCode == 200) { "Model download failed (${connection.responseCode})" }
        if (connection.contentLengthLong > 0) {
          require(connection.contentLengthLong == expectedBytes.toLong()) { "Unexpected model size" }
        }
        var written = 0L
        var lastProgress = 0L
        connection.inputStream.use { input ->
          temporary.outputStream().use { output ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
              val count = input.read(buffer)
              if (count < 0) break
              written += count
              require(written <= expectedBytes) { "Model exceeds the expected size" }
              output.write(buffer, 0, count)
              if (written - lastProgress >= 256 * 1024 || written == expectedBytes.toLong()) {
                sendEvent("onDownloadProgress", mapOf("bytes" to written, "total" to expectedBytes))
                lastProgress = written
              }
            }
          }
        }
        require(written == expectedBytes.toLong()) { "Model download is incomplete" }
        require(sha256(temporary) == expectedHash.lowercase()) { "Model checksum does not match" }
        check(temporary.renameTo(target)) { "Could not store the model" }
        target.absolutePath
      } finally {
        temporary.delete()
        connection.disconnect()
      }
    }

    View(PoseCameraView::class) {
      Events("onPose", "onCameraError", "onVideoEnded")
      Prop("modelPath") { view: PoseCameraView, path: String -> view.setModel(path) }
      Prop("frontCamera") { view: PoseCameraView, enabled: Boolean -> view.setFrontCamera(enabled) }
      Prop("videoUri") { view: PoseCameraView, uri: String? -> view.setVideoUri(uri) }
      Prop("active") { view: PoseCameraView, active: Boolean -> view.setActive(active) }
      OnViewDestroys { view: PoseCameraView -> view.dispose() }
    }
  }

  private fun sha256(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buffer = ByteArray(64 * 1024)
      while (true) {
        val count = input.read(buffer)
        if (count < 0) break
        digest.update(buffer, 0, count)
      }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }
}
