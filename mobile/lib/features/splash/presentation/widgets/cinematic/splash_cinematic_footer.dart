import 'package:flutter/material.dart';

import '../../../../../core/constants/asset_paths.dart';
import '../../splash_cinematic_timeline.dart';

/// Slogan + logotipo 3L7 (referência homologada).
class SplashCinematicFooter extends StatelessWidget {
  const SplashCinematicFooter({
    super.key,
    required this.layoutWidth,
    required this.opacity,
  });

  final double layoutWidth;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    final sloganSize = 17 * (layoutWidth / 576).clamp(0.85, 1.05);
    final partnerWidth =
        SplashCinematicTimeline.partnerLogoWidth(layoutWidth);

    return Opacity(
      opacity: opacity,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            'Gestão que conecta.',
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: const Color(0xFF7D9FB1),
                  fontSize: sloganSize,
                ),
          ),
          const SizedBox(height: 10),
          Center(
            child: SizedBox(
              width: partnerWidth,
              child: Image.asset(
                AssetPaths.logo3l7Tecnologia,
                fit: BoxFit.contain,
                alignment: Alignment.center,
                filterQuality: FilterQuality.high,
                gaplessPlayback: true,
              ),
            ),
          ),
        ],
      ),
    );
  }
}