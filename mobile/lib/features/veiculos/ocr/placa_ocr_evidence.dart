/// Evidências do pipeline OCR (somente diagnóstico; não persistir placas).
class PlacaOcrEvidence {
  const PlacaOcrEvidence({
    required this.origem,
    required this.instante,
    this.frameMeta,
    this.jpegBytes,
    this.rotationEnviada = 0,
    this.bitmapDecodificado,
    this.bitmapLargura,
    this.bitmapAltura,
    this.bitmapConfig,
    this.bitmapRecycledBeforeProcess,
    this.busyBloqueado = false,
    this.canalOk = false,
    this.platformCode,
    this.platformMessage,
    this.errorDetail,
    this.excecao,
    this.fullText,
    this.linhas = const [],
    this.candidatos = const [],
    this.etapaFalha = EtapaFalhaOcr.desconhecida,
  });

  final String origem;
  final DateTime instante;
  final String? frameMeta;
  final int? jpegBytes;
  final int rotationEnviada;
  final bool? bitmapDecodificado;
  final int? bitmapLargura;
  final int? bitmapAltura;
  final String? bitmapConfig;
  final bool? bitmapRecycledBeforeProcess;
  final bool busyBloqueado;
  final bool canalOk;
  final String? platformCode;
  final String? platformMessage;
  final String? errorDetail;
  final String? excecao;
  final String? fullText;
  final List<String> linhas;
  final List<String> candidatos;
  final EtapaFalhaOcr etapaFalha;

  String get resumoLinhas =>
      linhas.isEmpty ? '(vazio)' : linhas.take(4).join(' | ');

  String get resumoCandidatos =>
      candidatos.isEmpty ? '(nenhum)' : candidatos.join(', ');
}

enum EtapaFalhaOcr {
  nenhuma,
  semJpeg,
  canalBusy,
  bitmapDecode,
  ocrVazio,
  parserVazio,
  platformError,
  excecaoDart,
  desconhecida,
}

/// Contadores do stream em tempo real (debug).
class PlacaOcrStreamStats {
  int framesRecebidos = 0;
  int ignoradosIntervalo = 0;
  int ignoradosProcessando = 0;
  int tentativasOcr = 0;
  int semJpeg = 0;
  int ocrVazio = 0;
  int parserVazio = 0;
  int sucessoParser = 0;
  int errosCanal = 0;
  PlacaOcrEvidence? ultimaEvidencia;
}