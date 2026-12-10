import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/app_banner_image_keys.dart';
import '../../domain/models/app_banner_framing.dart';
import '../../domain/models/home_models.dart';
import '../providers/app_banner_image_provider.dart';

class AppBannerNetworkImage extends ConsumerWidget {
  const AppBannerNetworkImage({
    super.key,
    required this.highlight,
    this.fit = BoxFit.cover,
    this.framing,
    this.apiPath,
  });

  final HomeFeaturedHighlight highlight;
  final BoxFit fit;
  final AppBannerImageFraming? framing;
  final String? apiPath;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final path = apiPath ?? highlight.primaryImageApiPath;
    if (path == null || path.isEmpty) {
      return const ColoredBox(color: Color(0xFFE2E8F0));
    }

    final imageKey = appBannerImageKeyForDisplay(highlight, path);
    final scope = ref.watch(appBannerImageScopeProvider);
    if (imageKey == null || scope == null) {
      return const ColoredBox(color: Color(0xFFE2E8F0));
    }

    final cache = ref.read(appBannerImageCacheProvider);
    final cached = cache.peek(imageKey, scope);
    if (cached != null) {
      return _framedImage(cached, framing ?? highlight.primaryFraming);
    }

    final asyncBytes = ref.watch(appBannerImageBytesProvider(imageKey));

    return asyncBytes.when(
      loading: () => const Center(
        child: SizedBox(
          width: 22,
          height: 22,
          child: CircularProgressIndicator(strokeWidth: 2),
        ),
      ),
      error: (_, __) => const ColoredBox(color: Color(0xFFE2E8F0)),
      data: (bytes) {
        if (bytes == null) {
          return const ColoredBox(color: Color(0xFFE2E8F0));
        }
        return _framedImage(bytes, framing ?? highlight.primaryFraming);
      },
    );
  }

  Widget _framedImage(Uint8List bytes, AppBannerImageFraming? frame) {
    Widget img = Image.memory(
      bytes,
      fit: fit,
      width: double.infinity,
      height: double.infinity,
      gaplessPlayback: true,
    );
    if (frame != null &&
        (frame.scale != 1 || frame.offsetX != 0 || frame.offsetY != 0)) {
      img = Transform.translate(
        offset: Offset(frame.offsetX, frame.offsetY),
        child: Transform.scale(scale: frame.scale, child: img),
      );
    }
    return ClipRect(child: img);
  }
}