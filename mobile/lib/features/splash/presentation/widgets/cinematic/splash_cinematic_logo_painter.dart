import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../../splash_cinematic_timeline.dart';
import 'logo_trace_routes.dart';

class SplashCinematicLogoPainter extends CustomPainter {
  SplashCinematicLogoPainter({
    required this.image,
    required this.elapsed,
    required this.reduceMotion,
  });

  final ui.Image image;
  final double elapsed;
  final bool reduceMotion;

  static const _side = 1254.0;
  static const _bounds = Rect.fromLTWH(0, 0, _side, _side);

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;

    final zoom = reduceMotion
        ? 1.0
        : SplashCinematicTimeline.logoZoom(elapsed);
    final drawSide = size.width * zoom;
    final offset = Offset(
      (size.width - drawSide) / 2,
      (size.height - drawSide) / 2,
    );

    final src = Rect.fromLTWH(
      0,
      0,
      image.width.toDouble(),
      image.height.toDouble(),
    );

    final texturePaint = Paint()..filterQuality = FilterQuality.high;

    canvas.save();
    canvas.translate(offset.dx, offset.dy);
    canvas.saveLayer(Rect.fromLTWH(0, 0, drawSide, drawSide), Paint());
    canvas.scale(drawSide / _side);

    final traceComplete =
        reduceMotion || elapsed >= SplashCinematicTimeline.traceSequenceEnd;

    if (traceComplete) {
      _drawDropShadow(canvas, src);
      canvas.drawImageRect(image, src, _bounds, texturePaint);
      _drawMetalSweep(canvas, src);
    } else {
      _drawArchitecturalBlueprint(canvas);

      canvas.saveLayer(_bounds, Paint());
      final stroke = Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..isAntiAlias = true;

      for (final route in logoTraceRoutes) {
        final p = SplashCinematicTimeline.routeProgress(
          elapsed: elapsed,
          startJson: route.startJson,
          endJson: route.endJson,
        );
        if (p <= 0) continue;
        stroke.strokeWidth = route.width;
        canvas.drawPath(
          route.metric.extractPath(0, route.metric.length * p),
          stroke,
        );
      }

      texturePaint.blendMode = BlendMode.srcIn;
      canvas.drawImageRect(image, src, _bounds, texturePaint);
      canvas.restore();

      _drawRouteHeadLights(canvas);
      _drawMetalSweep(canvas, src);
    }

    canvas.restore();
    canvas.restore();
  }

  void _drawArchitecturalBlueprint(Canvas canvas) {
    final fade = SplashCinematicTimeline.blueprintFade(elapsed);
    if (fade < 0.02) return;

    for (final route in logoTraceRoutes) {
      final color = route.highlightGold
          ? const Color.fromRGBO(255, 221, 158, 1)
          : const Color.fromRGBO(45, 201, 213, 1);
      final outline = Paint()
        ..color = color.withValues(alpha: 0.38 * fade)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..isAntiAlias = true;
      canvas.drawPath(route.metric.extractPath(0, route.metric.length), outline);
    }

    final silhouette = Paint()
      ..color = const Color.fromRGBO(89, 249, 244, 1).withValues(alpha: 0.055 * fade)
      ..blendMode = BlendMode.plus;
    canvas.drawImageRect(
      image,
      Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
      _bounds,
      silhouette,
    );
  }

  void _drawDropShadow(Canvas canvas, Rect src) {
    canvas.save();
    canvas.translate(0, 8);
    canvas.drawImageRect(
      image,
      src,
      _bounds,
      Paint()
        ..color = const Color(0x5900030C)
        ..filterQuality = FilterQuality.high
        ..imageFilter = ui.ImageFilter.blur(sigmaX: 8, sigmaY: 8),
    );
    canvas.restore();
  }

  void _drawRouteHeadLights(Canvas canvas) {
    for (final route in logoTraceRoutes) {
      final p = SplashCinematicTimeline.routeProgress(
        elapsed: elapsed,
        startJson: route.startJson,
        endJson: route.endJson,
      );
      if (p <= 0 || p >= 1) continue;

      final fade =
          SplashCinematicTimeline.smooth(p / 0.12) *
          SplashCinematicTimeline.smooth((1 - p) / 0.13);
      if (fade <= 0) continue;

      final end = route.metric.length * p;
      final headLen = math.min(34.0, end);
      final headPath = route.metric.extractPath(end - headLen, end);
      final color = route.highlightGold
          ? const Color.fromRGBO(255, 221, 158, 1)
          : const Color.fromRGBO(89, 249, 244, 1);

      canvas.saveLayer(_bounds, Paint());
      final glow = Paint()
        ..color = color.withValues(alpha: 0.55 * fade)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 10
        ..strokeCap = StrokeCap.round
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 5);
      canvas.drawPath(headPath, glow);
      canvas.restore();

      final tip = Paint()
        ..color = color.withValues(alpha: 0.65 * fade)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..strokeCap = StrokeCap.round
        ..isAntiAlias = true;
      canvas.drawPath(headPath, tip);

      final tangent = route.metric.getTangentForOffset(end);
      if (tangent != null) {
        canvas.drawCircle(
          tangent.position,
          3,
          Paint()
            ..color = const Color.fromRGBO(245, 255, 255, 1)
                .withValues(alpha: 0.9 * fade),
        );
      }
    }
  }

  void _drawMetalSweep(Canvas canvas, Rect src) {
    if (reduceMotion) return;
    if (elapsed < 2.73 || elapsed > 3.30) return;

    final u = (elapsed - 2.73) / 0.57;
    final loc = -115 + u * (_side + 165);

    canvas.saveLayer(_bounds, Paint());
    final sweep = Paint()
      ..shader = ui.Gradient.linear(
        Offset(loc, 0),
        Offset(loc + 48, _side),
        [
          Colors.white.withValues(alpha: 0),
          Colors.white.withValues(alpha: 0.5),
          Colors.white.withValues(alpha: 0),
        ],
        const [0, 0.5, 1],
      )
      ..blendMode = BlendMode.plus;
    canvas.drawRect(_bounds, sweep);
    canvas.drawImageRect(image, src, _bounds, Paint()..blendMode = BlendMode.dstIn);
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant SplashCinematicLogoPainter oldDelegate) =>
      oldDelegate.image != image ||
      oldDelegate.elapsed != elapsed ||
      oldDelegate.reduceMotion != reduceMotion;
}