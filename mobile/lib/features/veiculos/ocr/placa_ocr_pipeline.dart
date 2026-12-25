import 'dart:typed_data';

import 'package:camera/camera.dart';

import 'camera_yuv_to_jpeg.dart';
import 'placa_brasil_parser.dart';
import 'placa_ocr_evidence.dart';
import 'placa_ocr_platform.dart';

/// Avalia JPEG no canal nativo + parser (diagnóstico).
Future<PlacaOcrEvidence> avaliarJpegOcr({
  required String origem,
  required Uint8List jpeg,
  int rotationEnviada = 0,
  String? frameMeta,
}) async {
  final instante = DateTime.now();
  try {
    final diag = await PlacaOcrPlatform.recognizeJpegDiag(
      jpeg,
      rotation: rotationEnviada,
    );
    if (diag == null) {
      return PlacaOcrEvidence(
        origem: origem,
        instante: instante,
        frameMeta: frameMeta,
        jpegBytes: jpeg.length,
        rotationEnviada: rotationEnviada,
        etapaFalha: EtapaFalhaOcr.desconhecida,
        excecao: 'recognizeJpegDiag retornou null',
      );
    }

    if (diag.busyBloqueado) {
      return PlacaOcrEvidence(
        origem: origem,
        instante: instante,
        frameMeta: frameMeta,
        jpegBytes: jpeg.length,
        rotationEnviada: rotationEnviada,
        busyBloqueado: true,
        canalOk: true,
        etapaFalha: EtapaFalhaOcr.canalBusy,
      );
    }

    if (diag.platformCode != null) {
      return PlacaOcrEvidence(
        origem: origem,
        instante: instante,
        frameMeta: frameMeta,
        jpegBytes: jpeg.length,
        rotationEnviada: rotationEnviada,
        bitmapDecodificado: diag.bitmapDecodificado,
        bitmapLargura: diag.bitmapLargura,
        bitmapAltura: diag.bitmapAltura,
        bitmapConfig: diag.bitmapConfig,
        bitmapRecycledBeforeProcess: diag.bitmapRecycledBeforeProcess,
        platformCode: diag.platformCode,
        platformMessage: diag.platformMessage,
        errorDetail: diag.errorDetail,
        etapaFalha: EtapaFalhaOcr.platformError,
      );
    }

    if (diag.bitmapDecodificado == false) {
      return PlacaOcrEvidence(
        origem: origem,
        instante: instante,
        frameMeta: frameMeta,
        jpegBytes: jpeg.length,
        rotationEnviada: rotationEnviada,
        bitmapDecodificado: false,
        canalOk: true,
        etapaFalha: EtapaFalhaOcr.bitmapDecode,
      );
    }

    final linhas = diag.linhas;
    final candidatos = PlacaBrasilParser.extrairCandidatos(linhas);

    EtapaFalhaOcr etapa = EtapaFalhaOcr.nenhuma;
    if (linhas.isEmpty) {
      etapa = EtapaFalhaOcr.ocrVazio;
    } else if (candidatos.isEmpty) {
      etapa = EtapaFalhaOcr.parserVazio;
    }

    return PlacaOcrEvidence(
      origem: origem,
      instante: instante,
      frameMeta: frameMeta,
      jpegBytes: jpeg.length,
      rotationEnviada: rotationEnviada,
      bitmapDecodificado: diag.bitmapDecodificado,
      bitmapLargura: diag.bitmapLargura,
      bitmapAltura: diag.bitmapAltura,
      bitmapConfig: diag.bitmapConfig,
      bitmapRecycledBeforeProcess: diag.bitmapRecycledBeforeProcess,
      canalOk: true,
      fullText: diag.fullText,
      linhas: linhas,
      candidatos: candidatos,
      etapaFalha: etapa,
    );
  } catch (e) {
    return PlacaOcrEvidence(
      origem: origem,
      instante: instante,
      frameMeta: frameMeta,
      jpegBytes: jpeg.length,
      rotationEnviada: rotationEnviada,
      excecao: e.toString(),
      etapaFalha: EtapaFalhaOcr.excecaoDart,
    );
  }
}

/// Frame do stream → JPEG + evidências de conversão.
Future<({Uint8List? jpeg, String meta})> jpegDoFrameCamera(
  CameraImage image, {
  required int rotationDegrees,
}) async {
  final planes = image.planes
      .map(
        (p) =>
            'row=${p.bytesPerRow} px=${p.bytesPerPixel} len=${p.bytes.length}',
      )
      .join('; ');
  final meta =
      '${image.width}x${image.height} fmt=${image.format.group} rot=$rotationDegrees | $planes';

  final rgb = cameraImageToRgb(image);
  if (rgb == null) {
    return (jpeg: null, meta: '$meta | rgb=null');
  }
  final jpeg = await cameraImageToJpeg(
    image,
    rotationDegrees: rotationDegrees,
  );
  return (jpeg: jpeg, meta: '$meta | rgb=${rgb.width}x${rgb.height}');
}