import 'package:flutter/foundation.dart';

/// Evita aberturas concorrentes ou repetidas dos cards de troca de contexto.
class ContextSwitchSheetCoordinator {
  ContextSwitchSheetCoordinator._();

  static final ContextSwitchSheetCoordinator instance =
      ContextSwitchSheetCoordinator._();

  bool _aberturaEmAndamento = false;

  bool tryIniciarAbertura() {
    if (_aberturaEmAndamento) return false;
    _aberturaEmAndamento = true;
    return true;
  }

  void encerrarAbertura() {
    _aberturaEmAndamento = false;
  }

  @visibleForTesting
  void reset() {
    _aberturaEmAndamento = false;
  }

  @visibleForTesting
  bool get aberturaEmAndamento => _aberturaEmAndamento;
}