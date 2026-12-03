package expo.modules.fitaigrpc

import android.util.Base64
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import io.grpc.CallOptions
import io.grpc.ClientCall
import io.grpc.ManagedChannel
import io.grpc.Metadata
import io.grpc.MethodDescriptor
import io.grpc.Status
import io.grpc.okhttp.OkHttpChannelBuilder
import java.io.ByteArrayInputStream
import java.io.InputStream
import java.net.URI
import java.util.ArrayDeque
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit

class FitaiGrpcModule : Module() {
  private val executor = Executors.newSingleThreadExecutor()
  private val channels = mutableMapOf<String, ManagedChannel>()
  private val calls = mutableMapOf<String, PendingCall>()
  private val marshaller = object : MethodDescriptor.Marshaller<ByteArray> {
    override fun stream(value: ByteArray): InputStream = ByteArrayInputStream(value)
    override fun parse(stream: InputStream): ByteArray = stream.readBytes()
  }

  override fun definition() = ModuleDefinition {
    Name("FitaiGrpc")

    AsyncFunction("open") { id: String, origin: String, method: String, kind: String,
      headers: Map<String, String>, timeoutMs: Double, promise: Promise ->
      dispatch(promise) {
        require(!calls.containsKey(id)) { "Duplicate call ID" }
        require(calls.size < 64) { "Too many active calls" }
        require(method.matches(Regex("[A-Za-z_][A-Za-z0-9_.]*/[A-Za-z_][A-Za-z0-9_]*"))) {
          "Invalid gRPC method"
        }
        require(timeoutMs.isFinite() && timeoutMs >= 0) { "Invalid deadline" }
        val type = when (kind) {
          "unary" -> MethodDescriptor.MethodType.UNARY
          "server_streaming" -> MethodDescriptor.MethodType.SERVER_STREAMING
          "client_streaming" -> MethodDescriptor.MethodType.CLIENT_STREAMING
          "bidi_streaming" -> MethodDescriptor.MethodType.BIDI_STREAMING
          else -> error("Unsupported method kind")
        }
        val descriptor = MethodDescriptor.newBuilder<ByteArray, ByteArray>()
          .setType(type).setFullMethodName(method)
          .setRequestMarshaller(marshaller).setResponseMarshaller(marshaller).build()
        val options = if (timeoutMs > 0) {
          CallOptions.DEFAULT.withDeadlineAfter(timeoutMs.toLong(), TimeUnit.MILLISECONDS)
        } else CallOptions.DEFAULT
        val metadata = Metadata()
        headers.forEach { (key, value) ->
          if (key.endsWith(Metadata.BINARY_HEADER_SUFFIX)) {
            metadata.put(Metadata.Key.of(key, Metadata.BINARY_BYTE_MARSHALLER),
              Base64.decode(value, Base64.DEFAULT))
          } else {
            metadata.put(Metadata.Key.of(key, Metadata.ASCII_STRING_MARSHALLER), value)
          }
        }
        val call = channel(origin).newCall(descriptor, options)
        val pending = PendingCall(id, call, type.clientSendsOneMessage())
        calls[id] = pending
        try {
          call.start(pending.listener, metadata)
          promise.resolve()
        } catch (error: Exception) {
          calls.remove(id)
          call.cancel("Call could not be started", error)
          throw error
        }
      }
    }

    AsyncFunction("read") { id: String, promise: Promise ->
      dispatch(promise) {
        val pending = requireNotNull(calls[id]) { "Call is closed" }
        require(pending.reader == null) { "Concurrent reads are not supported" }
        if (pending.events.isNotEmpty()) {
          val event = pending.events.removeFirst()
          if (event["kind"] == "close") calls.remove(id)
          promise.resolve(event)
        } else {
          pending.reader = promise
          if (!pending.requested && !pending.closed) {
            pending.requested = true
            pending.call.request(1)
          }
        }
      }
    }

    AsyncFunction("write") { id: String, bytes: ByteArray, promise: Promise ->
      dispatch(promise) {
        val pending = requireNotNull(calls[id]) { "Call is closed" }
        if (pending.closed) {
          val status = pending.terminalStatus ?: Status.CANCELLED
          promise.reject("ERR_GRPC_STATUS_${status.code.value()}",
            status.description ?: "Request stream closed", null)
          return@dispatch
        }
        require(!pending.finished) { "Request stream is closed" }
        require(!pending.singleRequest || !pending.sent) { "Request already sent" }
        require(pending.writer == null) { "Concurrent writes are not supported" }
        require(bytes.size <= 4 * 1024 * 1024) { "Message exceeds 4 MiB" }
        pending.writer = promise
        pending.outgoing = bytes
        pending.flush()
      }
    }

    AsyncFunction("finish") { id: String, promise: Promise ->
      dispatch(promise) {
        val pending = requireNotNull(calls[id]) { "Call is closed" }
        if (pending.closed) { promise.resolve(); return@dispatch }
        require(pending.writer == null) { "Write is pending" }
        if (!pending.finished) {
          pending.finished = true
          pending.call.halfClose()
        }
        promise.resolve()
      }
    }

    AsyncFunction("cancel") { id: String, promise: Promise ->
      dispatch(promise) {
        calls.remove(id)?.dispose()
        promise.resolve()
      }
    }

    OnDestroy {
      dispatch {
        calls.values.toList().forEach { it.dispose() }
        calls.clear()
        channels.values.forEach { it.shutdownNow() }
        channels.clear()
        executor.shutdown()
      }
    }
  }

  private fun channel(origin: String): ManagedChannel = channels.getOrPut(origin) {
    require(channels.size < 2) { "Too many gRPC origins" }
    val uri = URI(origin)
    require(uri.scheme == "https" && uri.host != null && uri.userInfo == null &&
      uri.query == null && uri.fragment == null && (uri.path.isNullOrEmpty() || uri.path == "/")) {
      "gRPC requires an HTTPS origin"
    }
    OkHttpChannelBuilder.forAddress(uri.host, if (uri.port == -1) 443 else uri.port)
      .useTransportSecurity().disableRetry().maxInboundMessageSize(4 * 1024 * 1024).build()
  }

  private fun dispatch(promise: Promise? = null, action: () -> Unit) {
    try {
      executor.execute {
        try { action() }
        catch (error: Exception) {
          promise?.reject("ERR_GRPC", error.message ?: "gRPC operation failed", error)
        }
      }
    } catch (error: RejectedExecutionException) {
      promise?.reject("ERR_GRPC", "gRPC module was destroyed", error)
    }
  }

  private fun metadataValues(metadata: Metadata): Map<String, String> =
    metadata.keys().associateWith { name ->
      if (name.endsWith(Metadata.BINARY_HEADER_SUFFIX)) {
        metadata.getAll(Metadata.Key.of(name, Metadata.BINARY_BYTE_MARSHALLER))
          ?.joinToString(",") { Base64.encodeToString(it, Base64.NO_WRAP) } ?: ""
      } else {
        metadata.getAll(Metadata.Key.of(name, Metadata.ASCII_STRING_MARSHALLER))
          ?.joinToString(",") ?: ""
      }
    }

  private inner class PendingCall(
    val id: String,
    val call: ClientCall<ByteArray, ByteArray>,
    val singleRequest: Boolean,
  ) {
    val events = ArrayDeque<Map<String, Any>>()
    var reader: Promise? = null
    var writer: Promise? = null
    var outgoing: ByteArray? = null
    var requested = false
    var closed = false
    var terminalStatus: Status? = null
    var finished = false
    var sent = false

    val listener = object : ClientCall.Listener<ByteArray>() {
      override fun onHeaders(headers: Metadata) {
        dispatch { emit(mapOf("kind" to "headers", "metadata" to metadataValues(headers))) }
      }
      override fun onMessage(message: ByteArray) {
        dispatch {
          requested = false
          emit(mapOf("kind" to "message", "bytes" to message))
        }
      }
      override fun onReady() { dispatch { flush() } }
      override fun onClose(status: Status, trailers: Metadata) {
        dispatch {
          if (closed) return@dispatch
          closed = true
          terminalStatus = status
          val pendingWriter = writer
          writer = null
          outgoing = null
          emit(mapOf("kind" to "close", "code" to status.code.value(),
            "message" to (status.description ?: ""), "metadata" to metadataValues(trailers)))
          if (status.isOk) pendingWriter?.resolve()
          else pendingWriter?.reject("ERR_GRPC_STATUS_${status.code.value()}",
            status.description ?: "Request stream closed", null)
        }
      }
    }

    fun flush() {
      val bytes = outgoing ?: return
      // gRPC-Java suppresses onReady for single-request methods.
      if (closed || (!singleRequest && !call.isReady)) return
      val promise = writer
      writer = null
      outgoing = null
      try {
        call.sendMessage(bytes)
        sent = true
        promise?.resolve()
      } catch (error: Exception) {
        promise?.reject("ERR_GRPC", "Message could not be sent", error)
        dispose()
        calls.remove(id)
      }
    }

    fun emit(event: Map<String, Any>) {
      if (calls[id] !== this) return
      val promise = reader
      if (promise != null) {
        reader = null
        if (event["kind"] == "close") calls.remove(id)
        promise.resolve(event)
      } else {
        // One response credit permits at most headers, one message and close.
        if (events.size >= 3) {
          dispose()
          calls.remove(id)
          return
        }
        events.addLast(event)
      }
    }

    fun dispose() {
      closed = true
      call.cancel("Call canceled", null)
      reader?.reject("ERR_GRPC", "Call canceled", null)
      writer?.reject("ERR_GRPC", "Call canceled", null)
      reader = null
      writer = null
      outgoing = null
      events.clear()
    }
  }
}
