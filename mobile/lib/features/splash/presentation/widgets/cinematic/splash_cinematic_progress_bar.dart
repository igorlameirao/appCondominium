import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Barra fina indeterminada (azul-marinho / turquesa), sem percentual falso.
class SplashCinematicProgressBar extends StatefulWidget {
  const SplashCinematicProgressBar({
    super.key,
    required this.visible,
    required this.motionEnabled,
    required this.elapsed,
  });

  final bool visible;
  final bool motionEnabled;
  final double elapsed;

  @override
  State<SplashCinematicProgressBar> createState() =>
      _SplashCinematicProgressBarState();
}

class _SplashCinematicProgressBarState extends State<SplashCinematicProgressBar>
    with SingleTickerProviderStateMixin {
  late final AnimationController _loop;

  @override
  void initState() {
    super.initState();
    _loop = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1250),
    );
    if (widget.motionEnabled && widget.visible) {
      _loop.repeat();
    }
  }

  @override
  void didUpdateWidget(SplashCinematicProgressBar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.motionEnabled && widget.visible) {
      if (!_loop.isAnimating) _loop.repeat();
    } else {
      _loop.stop();
    }
  }

  @override
  void dispose() {
    _loop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.visible) return const SizedBox.shrink();

    final w = MediaQuery.sizeOf(context).width;
    final trackWidth = (w * (230 / 576)).clamp(200.0, 320.0);
    const trackHeight = 4.0;
    const trackColor = Color(0xFF1F3E4D);
    const highlight = Color(0xFF50EFE0);

    return SizedBox(
      width: trackWidth,
      height: trackHeight,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(3),
        child: ColoredBox(
          color: trackColor,
          child: widget.motionEnabled
              ? AnimatedBuilder(
                  animation: _loop,
                  builder: (context, _) {
                    final p = _loop.value;
                    final center = trackWidth * (p * 1.45 - 0.22);
                    return CustomPaint(
                      painter: _ShimmerPainter(
                        center: center,
                        highlight: highlight,
                        trackColor: trackColor,
                      ),
                      size: Size(trackWidth, trackHeight),
                    );
                  },
                )
              : const ColoredBox(color: Color(0xFF2387B4)),
        ),
      ),
    );
  }
}

class _ShimmerPainter extends CustomPainter {
  _ShimmerPainter({
    required this.center,
    required this.highlight,
    required this.trackColor,
  });

  final double center;
  final Color highlight;
  final Color trackColor;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = trackColor);
    for (var x = 0.0; x <= size.width; x++) {
      final v = math.exp(-math.pow((x - center) / 43, 2));
      if (v < 0.03) continue;
      final paint = Paint()
        ..color = Color.lerp(trackColor, highlight, v)!;
      canvas.drawLine(Offset(x, 1), Offset(x, size.height - 1), paint);
    }
  }

  @override
  bool shouldRepaint(covariant _ShimmerPainter oldDelegate) =>
      oldDelegate.center != center;
}