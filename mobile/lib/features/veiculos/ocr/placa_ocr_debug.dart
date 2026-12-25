import 'package:flutter/foundation.dart';

/// Logs de diagnóstico OCR — apenas em modo debug; sem persistência.
void placaOcrDebug(String mensagem) {
  if (kDebugMode) {
    debugPrint('[placa-ocr] $mensagem');
  }
}