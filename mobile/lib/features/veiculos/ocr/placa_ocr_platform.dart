import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'placa_ocr_debug.dart';

/// Resposta detalhada do motor nativo (somente [recognizeJpegDiag]).
class PlacaOcrNativeDiag {
  const PlacaOcrNativeDiag({
    this.busyBloqueado = false,
    this.bitmapDecodificado,
    this.bitmapLargura,
    this.bitmapAltura,
    this.bitmapConfig,
    this.bitmapRecycledBeforeProcess,
    this.fullText,
    this.linhas = const [],
    this.platformCode,
    this.platformMessage,
    this.errorDetail,
  });

  final bool busyBloqueado;
  final bool? bitmapDecodificado;
  final int? bitmapLargura;
  final int? bitmapAltura;
  final String? bitmapConfig;
  final bool? bitmapRecycledBeforeProcess;
  final String? fullText;
  final List<String> linhas;
  final String? platformCode;
  final String? platformMessage;
  final String? errorDetail;
}

/// OCR local via canal nativo (ML Kit somente Android / Vision no iOS).
class PlacaOcrPlatform {
  static const _channel = MethodChannel('br.com.appcondominium.mobile/placa_ocr');

  /// [rotation] graus para ML Kit; use 0 se o JPEG já foi rotacionado no Dart.
  static Future<List<String>> recognizeJpeg(
    Uint8List bytes, {
    int rotation = 0,
  }) async {
    if (kIsWeb) return const [];
    try {
      final raw = await _channel.invokeMethod<List<dynamic>>(
        'recognizeJpeg',
        {
          'bytes': bytes,
          'rotation': rotation,
        },
      );
      if (raw == null) {
        placaOcrDebug('platform: resposta null (busy ou canal)');
        return const [];
      }
      return raw.whereType<String>().toList();
    } on PlatformException catch (e) {
      placaOcrDebug('platform error: ${e.code} ${e.message}');
      return const [];
    } catch (e, st) {
      placaOcrDebug('platform excecao: $e\n$st');
      return const [];
    }
  }

  /// Diagnóstico: dimensões do bitmap, texto bruto ML Kit/Vision, erros explícitos.
  static Future<PlacaOcrNativeDiag?> recognizeJpegDiag(
    Uint8List bytes, {
    int rotation = 0,
  }) async {
    if (kIsWeb) return null;
    try {
      final raw = await _channel.invokeMethod<Map<dynamic, dynamic>>(
        'recognizeJpegDiag',
        {
          'bytes': bytes,
          'rotation': rotation,
        },
      );
      if (raw == null) return null;
      final linhasRaw = raw['lines'];
      final linhas = linhasRaw is List
          ? linhasRaw.whereType<String>().toList()
          : <String>[];
      return PlacaOcrNativeDiag(
        busyBloqueado: raw['busyBlocked'] == true,
        bitmapDecodificado: raw['bitmapDecoded'] as bool?,
        bitmapLargura: raw['bitmapWidth'] as int?,
        bitmapAltura: raw['bitmapHeight'] as int?,
        bitmapConfig: raw['bitmapConfig'] as String?,
        bitmapRecycledBeforeProcess: raw['bitmapRecycledBeforeProcess'] as bool?,
        fullText: raw['fullText'] as String?,
        linhas: linhas,
        platformCode: raw['errorCode'] as String?,
        platformMessage: raw['errorMessage'] as String?,
        errorDetail: raw['errorDetail'] as String?,
      );
    } on PlatformException catch (e) {
      placaOcrDebug('platform diag error: ${e.code} ${e.message}');
      return PlacaOcrNativeDiag(
        platformCode: e.code,
        platformMessage: e.message,
        errorDetail: e.details?.toString(),
      );
    } catch (e, st) {
      placaOcrDebug('platform diag excecao: $e\n$st');
      return PlacaOcrNativeDiag(platformMessage: e.toString());
    }
  }
}