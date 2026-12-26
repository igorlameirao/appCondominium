import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../../core/constants/asset_paths.dart';
import '../../splash_cinematic_timeline.dart';
import 'splash_cinematic_logo_painter.dart';
import 'splash_cinematic_orbit_painter.dart';

class SplashCinematicHero extends StatefulWidget {
  const SplashCinematicHero({
    super.key,
    required this.elapsed,
    required this.reduceMotion,
    required this.layoutWidth,
    required this.layoutHeight,
  });

  final double elapsed;
  final bool reduceMotion;
  final double layoutWidth;
  final double layoutHeight;

  @override
  State<SplashCinematicHero> createState() => _SplashCinematicHeroState();
}

class _SplashCinematicHeroState extends State<SplashCinematicHero> {
  ui.Image? _logo;

  @override
  void initState() {
    super.initState();
    _decodeLogo();
  }

  Future<void> _decodeLogo() async {
    final data = await rootBundle.load(AssetPaths.logoAppCondominiumIcon);
    final codec = await ui.instantiateImageCodec(
      data.buffer.asUint8List(),
      targetWidth: 1254,
      targetHeight: 1254,
    );
    final frame = await codec.getNextFrame();
    if (!mounted) {
      frame.image.dispose();
      return;
    }
    setState(() => _logo = frame.image);
  }

  @override
  void dispose() {
    _logo?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final logoSide = SplashCinematicTimeline.logoSideForWidth(widget.layoutWidth);
    final top = SplashCinematicTimeline.heroTopForHeight(widget.layoutHeight);

    return SizedBox(
      width: widget.layoutWidth,
      height: top + logoSide,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(
            left: 0,
            right: 0,
            top: 0,
            height: widget.layoutHeight,
            child: CustomPaint(
              painter: SplashCinematicOrbitPainter(
                elapsed: widget.elapsed,
                layoutWidth: widget.layoutWidth,
                layoutHeight: widget.layoutHeight,
              ),
            ),
          ),
          Positioned(
            left: (widget.layoutWidth - logoSide) / 2,
            top: top,
            width: logoSide,
            height: logoSide,
            child: _logo == null
                ? const SizedBox.shrink()
                : RepaintBoundary(
                    child: CustomPaint(
                      isComplex: true,
                      painter: SplashCinematicLogoPainter(
                        image: _logo!,
                        elapsed: widget.elapsed,
                        reduceMotion: widget.reduceMotion,
                      ),
                      size: Size(logoSide, logoSide),
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}