package br.com.appcondominium.mobile

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.atomic.AtomicBoolean

object PlacaOcrHandler {
    private const val CHANNEL = "br.com.appcondominium.mobile/placa_ocr"
    private val busy = AtomicBoolean(false)

    fun register(messenger: BinaryMessenger) {
        MethodChannel(messenger, CHANNEL).setMethodCallHandler { call, result ->
            when (call.method) {
                "recognizeJpeg" -> {
                    if (!busy.compareAndSet(false, true)) {
                        result.success(null)
                        return@setMethodCallHandler
                    }
                    processJpegOcr(call, result, diagnostic = false)
                }

                "recognizeJpegDiag" -> {
                    if (busy.get()) {
                        result.success(
                            hashMapOf(
                                "busyBlocked" to true,
                                "jpegBytes" to (call.argument<ByteArray>("bytes")?.size ?: 0),
                            ),
                        )
                        return@setMethodCallHandler
                    }
                    if (!busy.compareAndSet(false, true)) {
                        result.success(
                            hashMapOf(
                                "busyBlocked" to true,
                                "jpegBytes" to (call.argument<ByteArray>("bytes")?.size ?: 0),
                            ),
                        )
                        return@setMethodCallHandler
                    }
                    processJpegOcr(call, result, diagnostic = true)
                }

                else -> result.notImplemented()
            }
        }
    }

    private fun processJpegOcr(
        call: io.flutter.plugin.common.MethodCall,
        result: MethodChannel.Result,
        diagnostic: Boolean,
    ) {
        var bitmap: Bitmap? = null
        try {
            val bytes = call.argument<ByteArray>("bytes")
            if (bytes == null || bytes.isEmpty()) {
                busy.set(false)
                if (diagnostic) {
                    result.success(
                        hashMapOf(
                            "bitmapDecoded" to false,
                            "jpegBytes" to 0,
                            "lines" to emptyList<String>(),
                        ),
                    )
                } else {
                    result.success(emptyList<String>())
                }
                return
            }
            val rotation = call.argument<Int>("rotation") ?: 0
            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            if (bitmap == null) {
                busy.set(false)
                if (diagnostic) {
                    result.success(
                        hashMapOf(
                            "bitmapDecoded" to false,
                            "jpegBytes" to bytes.size,
                            "rotationSent" to rotation,
                            "lines" to emptyList<String>(),
                        ),
                    )
                } else {
                    result.success(emptyList<String>())
                }
                return
            }
            val decoded = bitmap
            val w = decoded.width
            val h = decoded.height
            val config = decoded.config?.name
            val recycledBefore = decoded.isRecycled
            // InputImage.fromBitmap guarda a mesma referência; o process() é assíncrono.
            val image = InputImage.fromBitmap(decoded, rotation)
            val recognizer =
                TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            recognizer.process(image)
                .addOnSuccessListener { visionText ->
                    val linhas = visionText.textBlocks
                        .flatMap { block -> block.lines.map { it.text } }
                        .filter { it.isNotBlank() }
                    if (diagnostic) {
                        result.success(
                            hashMapOf(
                                "bitmapDecoded" to true,
                                "bitmapWidth" to w,
                                "bitmapHeight" to h,
                                "bitmapConfig" to config,
                                "bitmapRecycledBeforeProcess" to recycledBefore,
                                "jpegBytes" to bytes.size,
                                "rotationSent" to rotation,
                                "fullText" to visionText.text,
                                "lines" to linhas,
                                "lineCount" to linhas.size,
                            ),
                        )
                    } else {
                        result.success(linhas)
                    }
                }
                .addOnFailureListener { e ->
                    val dump = dumpThrowable(e)
                    if (diagnostic) {
                        result.success(
                            hashMapOf(
                                "bitmapDecoded" to true,
                                "bitmapWidth" to w,
                                "bitmapHeight" to h,
                                "bitmapConfig" to config,
                                "bitmapRecycledBeforeProcess" to recycledBefore,
                                "jpegBytes" to bytes.size,
                                "rotationSent" to rotation,
                                "errorCode" to "ocr_failed",
                                "errorMessage" to (e.message ?: e.toString()),
                                "errorDetail" to dump,
                                "lines" to emptyList<String>(),
                            ),
                        )
                    } else {
                        result.error("ocr_failed", e.message, dump)
                    }
                }
                .addOnCompleteListener {
                    if (!decoded.isRecycled) {
                        decoded.recycle()
                    }
                    busy.set(false)
                    recognizer.close()
                }
        } catch (e: Exception) {
            bitmap?.let {
                if (!it.isRecycled) it.recycle()
            }
            busy.set(false)
            val dump = dumpThrowable(e)
            if (diagnostic) {
                result.success(
                    hashMapOf(
                        "errorCode" to "ocr_failed",
                        "errorMessage" to (e.message ?: e.toString()),
                        "errorDetail" to dump,
                        "lines" to emptyList<String>(),
                    ),
                )
            } else {
                result.error("ocr_failed", e.message, dump)
            }
        }
    }

    private fun dumpThrowable(erro: Throwable): String {
        val sb = StringBuilder()
        var atual: Throwable? = erro
        var nivel = 0
        while (atual != null && nivel < 8) {
            sb.append('[').append(nivel).append("] ")
                .append(atual.javaClass.name)
            if (atual is MlKitException) {
                sb.append(" code=").append(atual.errorCode)
            }
            sb.append(": ").append(atual.message ?: "").append('\n')
            atual.stackTrace.take(16).forEach { frame ->
                sb.append("    at ").append(frame.toString()).append('\n')
            }
            atual = atual.cause
            nivel++
        }
        return sb.toString()
    }
}
