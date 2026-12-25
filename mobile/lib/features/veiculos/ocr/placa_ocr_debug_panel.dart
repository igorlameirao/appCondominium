import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'placa_ocr_evidence.dart';

/// Painel temporário de diagnóstico OCR (apenas [kDebugMode]).
class PlacaOcrDebugPanel extends StatelessWidget {
  const PlacaOcrDebugPanel({
    super.key,
    required this.expandido,
    required this.onToggle,
    required this.stats,
    required this.etapa1,
    required this.etapa2a,
    required this.etapa2b,
    required this.onEtapa1Asset,
    required this.onEtapa1Galeria,
    required this.onEtapa2Foto,
    required this.onRepetirStream,
  });

  final bool expandido;
  final VoidCallback onToggle;
  final PlacaOcrStreamStats stats;
  final PlacaOcrEvidence? etapa1;
  final PlacaOcrEvidence? etapa2a;
  final PlacaOcrEvidence? etapa2b;
  final VoidCallback onEtapa1Asset;
  final VoidCallback onEtapa1Galeria;
  final VoidCallback onEtapa2Foto;
  final VoidCallback onRepetirStream;

  @override
  Widget build(BuildContext context) {
    if (!kDebugMode) return const SizedBox.shrink();

    final ultima = stats.ultimaEvidencia;
    final etapa = ultima?.etapaFalha ?? EtapaFalhaOcr.desconhecida;

    return Positioned(
      left: 8,
      right: 8,
      top: 4,
      child: SafeArea(
        bottom: false,
        child: Material(
          color: Colors.black.withValues(alpha: 0.72),
          borderRadius: BorderRadius.circular(8),
          child: InkWell(
            onTap: onToggle,
            borderRadius: BorderRadius.circular(8),
            child: Padding(
              padding: const EdgeInsets.all(8),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.42,
                ),
                child: SingleChildScrollView(
                  child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'DIAG OCR (dev) · stream falha: ${_rotuloEtapa(etapa)}',
                    style: const TextStyle(
                      color: Colors.amberAccent,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    'frames=${stats.framesRecebidos} ocr=${stats.tentativasOcr} '
                    'vazio=${stats.ocrVazio} parser0=${stats.parserVazio} '
                    'ok=${stats.sucessoParser} busy/erro=${stats.errosCanal}',
                    style: const TextStyle(color: Colors.white70, fontSize: 10),
                  ),
                  if (expandido) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 4,
                      runSpacing: 4,
                      children: [
                        _botao('1 Asset', onEtapa1Asset),
                        _botao('1 Galeria', onEtapa1Galeria),
                        _botao('2 takePicture', onEtapa2Foto),
                        _botao('3 último stream', onRepetirStream),
                      ],
                    ),
                    if (etapa1 != null) _bloco('Etapa 1 estática', etapa1!),
                    if (etapa2a != null) _bloco('Etapa 2a foto rot=0', etapa2a!),
                    if (etapa2b != null)
                      _bloco('Etapa 2b foto rot=sensor', etapa2b!),
                    if (ultima != null) _bloco('Stream (último)', ultima),
                  ] else
                    const Text(
                      'Toque para expandir · testes A/B/C',
                      style: TextStyle(color: Colors.white54, fontSize: 10),
                    ),
                ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _botao(String label, VoidCallback onPressed) {
    return TextButton(
      style: TextButton.styleFrom(
        minimumSize: Size.zero,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        foregroundColor: Colors.white,
        backgroundColor: Colors.white12,
      ),
      onPressed: onPressed,
      child: Text(label, style: const TextStyle(fontSize: 10)),
    );
  }

  Widget _bloco(String titulo, PlacaOcrEvidence e) {
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Text(
        '$titulo · ${_rotuloEtapa(e.etapaFalha)}\n'
        'origem=${e.origem} jpeg=${e.jpegBytes} rot=${e.rotationEnviada}\n'
        'bitmap=${e.bitmapDecodificado} ${e.bitmapLargura}x${e.bitmapAltura} '
        'cfg=${e.bitmapConfig ?? '-'} recycledAntes=${e.bitmapRecycledBeforeProcess} '
        'busy=${e.busyBloqueado}\n'
        '${e.frameMeta ?? ''}\n'
        'linhas(${e.linhas.length}): ${e.resumoLinhas}\n'
        'parser: ${e.resumoCandidatos}\n'
        '${e.platformCode != null ? 'plat: ${e.platformCode} ${e.platformMessage}\n' : ''}'
        '${e.errorDetail != null ? 'nativo:\n${e.errorDetail}\n' : ''}'
        '${e.excecao != null ? 'ex: ${e.excecao}\n' : ''}'
        '${e.fullText != null && e.fullText!.length < 120 ? 'texto: ${e.fullText}\n' : ''}',
        style: const TextStyle(color: Colors.white, fontSize: 9, height: 1.25),
      ),
    );
  }

  static String _rotuloEtapa(EtapaFalhaOcr e) {
    switch (e) {
      case EtapaFalhaOcr.nenhuma:
        return 'OK';
      case EtapaFalhaOcr.semJpeg:
        return 'sem JPEG';
      case EtapaFalhaOcr.canalBusy:
        return 'canal busy';
      case EtapaFalhaOcr.bitmapDecode:
        return 'bitmap inválido';
      case EtapaFalhaOcr.ocrVazio:
        return 'ML Kit 0 linhas';
      case EtapaFalhaOcr.parserVazio:
        return 'parser 0';
      case EtapaFalhaOcr.platformError:
        return 'erro nativo';
      case EtapaFalhaOcr.excecaoDart:
        return 'exceção Dart';
      case EtapaFalhaOcr.desconhecida:
        return '?';
    }
  }
}