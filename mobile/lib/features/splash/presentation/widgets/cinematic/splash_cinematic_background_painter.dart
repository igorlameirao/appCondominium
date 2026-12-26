import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../../splash_cinematic_timeline.dart';

/// Fundo azul-marinho com halos turquesa/dourado (referência 576×1152).
class SplashCinematicBackgroundPainter extends CustomPainter {
  SplashCinematicBackgroundPainter({required this.elapsed});

  final double elapsed;

  static const _top = Color(0xFF040F1D);
  static const _mid = Color(0xFF071C2D);
  static const _bottom = Color(0xFF040E1A);

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final w = size.width;
    final h = size.height;

    final bg = Paint()
      ..shader = ui.Gradient.linear(
        const Offset(0, 0),
        Offset(0, h),
        const [_top, _mid, _bottom],
        [0, 0.55, 1],
      );
    canvas.drawRect(Offset.zero & size, bg);

    final power = 0.72 + 0.28 * math.sin(math.pi * SplashCinematicTimeline.clamp01(elapsed / 3.8));
    final pulse = SplashCinematicTimeline.smooth(elapsed / 0.70);

    void drawSpot({
      required Offset center,
      required double sigmaX,
      required double sigmaY,
      required Color rgb,
      required double strength,
    }) {
      final rect = Rect.fromCenter(
        center: center,
        width: sigmaX * 2.2,
        height: sigmaY * 2.2,
      );
      final spot = Paint()
        ..shader = ui.Gradient.radial(
          center,
          math.max(sigmaX, sigmaY),
          [
            rgb.withValues(alpha: strength * pulse),
            rgb.withValues(alpha: 0),
          ],
        );
      canvas.drawOval(rect, spot);
    }

    final heroY = h * (435 / 1152);
    drawSpot(
      center: Offset(w * 0.5, heroY),
      sigmaX: w * (215 / 576),
      sigmaY: h * (270 / 1152),
      rgb: const Color.fromRGBO(12, 39, 46, 1),
      strength: 0.55 * power,
    );
    drawSpot(
      center: Offset(w * (134 / 576), h * (615 / 1152)),
      sigmaX: w * (240 / 576),
      sigmaY: h * (285 / 1152),
      rgb: const Color.fromRGBO(0, 10, 23, 1),
      strength: 0.35,
    );
    drawSpot(
      center: Offset(w * (436 / 576), h * (360 / 1152)),
      sigmaX: w * (184 / 576),
      sigmaY: h * (240 / 1152),
      rgb: const Color.fromRGBO(15, 9, 0, 1),
      strength: 0.28,
    );

    final bloom = SplashCinematicTimeline.bloomPeak(elapsed);
    if (bloom > 0.002) {
      drawSpot(
        center: Offset(w * 0.5, heroY),
        sigmaX: w * (166 / 576),
        sigmaY: h * (190 / 1152),
        rgb: const Color.fromRGBO(88, 206, 221, 1),
        strength: bloom,
      );
    }

    final vignette = Paint()
      ..shader = ui.Gradient.radial(
        Offset(w / 2, h / 2),
        math.max(w, h) * 0.72,
        [
          Colors.transparent,
          Colors.black.withValues(alpha: 0.17),
        ],
      )
      ..blendMode = BlendMode.multiply;
    canvas.drawRect(Offset.zero & size, vignette);
  }

  @override
  bool shouldRepaint(covariant SplashCinematicBackgroundPainter oldDelegate) =>
      oldDelegate.elapsed != elapsed;
}