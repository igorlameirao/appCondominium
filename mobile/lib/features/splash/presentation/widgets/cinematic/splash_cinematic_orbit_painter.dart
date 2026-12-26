import 'dart:math' as math;
import 'package:flutter/material.dart';

import '../../splash_cinematic_timeline.dart';

/// Órbitas de fundo e rastro luminoso atrás do símbolo.
class SplashCinematicOrbitPainter extends CustomPainter {
  SplashCinematicOrbitPainter({
    required this.elapsed,
    required this.layoutWidth,
    required this.layoutHeight,
  });

  final double elapsed;
  final double layoutWidth;
  final double layoutHeight;

  Offset _ellipse(
    double a, {
    double rx = 236,
    double ry = 105,
    double cx = 288,
    double cy = 460,
    double angle = -0.46,
  }) {
    final sx = layoutWidth / 576;
    final sy = layoutHeight / 1152;
    final x = rx * math.cos(a);
    final y = ry * math.sin(a);
    return Offset(
      (cx + x * math.cos(angle) - y * math.sin(angle)) * sx,
      (cy + x * math.sin(angle) + y * math.cos(angle)) * sy,
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    final fade = SplashCinematicTimeline.orbitFade(elapsed);
    if (fade <= 0.001) return;

    final sx = layoutWidth / 576;
    final a0 = -1.7 + elapsed * 0.14;

    void drawArcPath({
      required double rx,
      required double ry,
      required double from,
      required double to,
      required Color color,
      required double width,
    }) {
      final path = Path();
      final steps = 120;
      for (var i = 0; i <= steps; i++) {
        final t = from + (to - from) * (i / steps);
        final p = _ellipse(t, rx: rx * sx, ry: ry * sx);
        if (i == 0) {
          path.moveTo(p.dx, p.dy);
        } else {
          path.lineTo(p.dx, p.dy);
        }
      }
      final paint = Paint()
        ..color = color.withValues(alpha: fade)
        ..style = PaintingStyle.stroke
        ..strokeWidth = width
        ..isAntiAlias = true;
      canvas.drawPath(path, paint);
    }

    drawArcPath(
      rx: 236,
      ry: 105,
      from: a0,
      to: a0 + 4.0,
      color: const Color.fromRGBO(64, 170, 181, 0.16),
      width: 1,
    );
    drawArcPath(
      rx: 250,
      ry: 120,
      from: a0 + 1.1,
      to: a0 + 3.6,
      color: const Color.fromRGBO(208, 172, 106, 0.15),
      width: 1,
    );

    if (!SplashCinematicTimeline.showOrbitTracer(elapsed)) return;

    final orbitP = SplashCinematicTimeline.orbitTracerProgress(elapsed);
    final angle = -2.55 + orbitP * 5.5;
    final tracer = Paint()
      ..strokeCap = StrokeCap.round
      ..isAntiAlias = true;

    for (var j = 1; j <= 50; j++) {
      final a = angle - (50 - j) * 0.032;
      final p = _ellipse(a, rx: 226 * sx, ry: 107 * sx);
      final q = _ellipse(a + 0.03, rx: 226 * sx, ry: 107 * sx);
      final val = j / 50;
      tracer.color = const Color.fromRGBO(80, 234, 235, 1)
          .withValues(alpha: 0.94 * val * fade);
      tracer.strokeWidth = 1 + 4 * val;
      canvas.drawLine(p, q, tracer);
    }
  }

  @override
  bool shouldRepaint(covariant SplashCinematicOrbitPainter oldDelegate) =>
      oldDelegate.elapsed != elapsed ||
      oldDelegate.layoutWidth != layoutWidth ||
      oldDelegate.layoutHeight != layoutHeight;
}