import 'dart:math' as math;

/// Cronologia da splash cinematográfica (referência homologada).
abstract final class SplashCinematicTimeline {
  static const presentationSeconds = 3.7;
  static const presentationDuration = Duration(milliseconds: 3700);

  /// Escala do símbolo em relação ao quadro 576×1152 (399 px → ~10% menor).
  static const logoScaleFactor = 0.90;

  static const logoReferenceWidth = 399.0;
  static const wordmarkReferenceSize = 46.0;

  /// Deslocamento vertical do símbolo (referência 242 → ~224 em 1152).
  static const heroTopReference = 224.0;
  static const layoutReferenceHeight = 1152.0;

  /// Largura do logotipo 3L7 no rodapé (~25% da tela).
  static const partnerLogoWidthFactor = 0.25;

  /// Entrada suave dos textos/indicador (≤ 300 ms).
  static const chromeEntranceSeconds = 0.30;

  /// Converte tempo do JSON de traçados para segundos decorridos na splash.
  static double jsonToElapsed(double jsonSeconds) => 0.25 + 1.03 * jsonSeconds;

  static double get traceSequenceEnd => jsonToElapsed(2.44);

  static double smooth(double v) {
    final t = v.clamp(0.0, 1.0);
    return t * t * (3 - 2 * t);
  }

  static double clamp01(double v) => v.clamp(0.0, 1.0);

  static double chromeEntranceOpacity(double elapsed) =>
      smooth(elapsed / chromeEntranceSeconds);

  static double routeProgress({
    required double elapsed,
    required double startJson,
    required double endJson,
  }) {
    final start = jsonToElapsed(startJson);
    final end = jsonToElapsed(endJson);
    if (elapsed <= start) return 0;
    if (elapsed >= end) return 1;
    return (elapsed - start) / (end - start);
  }

  static double logoZoom(double elapsed) =>
      0.94 + 0.06 * smooth(elapsed / 2.8);

  static double goldAccentWidthFactor(double elapsed) =>
      chromeEntranceOpacity(elapsed);

  static double blueprintFade(double elapsed) =>
      smooth((elapsed - 0.04) / 0.51) *
      (1 - smooth((elapsed - 2.38) / 0.37));

  static double orbitFade(double elapsed) =>
      (1 - smooth((elapsed - 2.55) / 0.8)) * smooth(elapsed / 0.5);

  static bool showOrbitTracer(double elapsed) =>
      elapsed > 0.97 && elapsed < 2.55;

  static double orbitTracerProgress(double elapsed) =>
      clamp01((elapsed - 0.97) / 1.49);

  static double bloomPeak(double elapsed) =>
      math.exp(-math.pow((elapsed - 2.75) / 0.32, 2).toDouble()) * 0.26;

  static double logoSideForWidth(double layoutWidth) =>
      layoutWidth * (logoReferenceWidth / 576) * logoScaleFactor;

  static double heroTopForHeight(double layoutHeight) =>
      layoutHeight * (heroTopReference / layoutReferenceHeight);

  static double partnerLogoWidth(double layoutWidth) =>
      layoutWidth * partnerLogoWidthFactor;

  static double wordmarkFontSizeForWidth(double layoutWidth) =>
      wordmarkReferenceSize * (layoutWidth / 576).clamp(0.82, 1.08) *
      logoScaleFactor;
}