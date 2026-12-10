import 'package:flutter/material.dart';

import '../domain/models/home_models.dart';
import 'widgets/app_banner_network_image.dart';

class AppBannerZoomPage extends StatelessWidget {
  const AppBannerZoomPage({super.key, required this.highlight});

  final HomeFeaturedHighlight highlight;

  @override
  Widget build(BuildContext context) {
    final path = highlight.isArteCompleta
        ? (highlight.imageApiPathArte ?? highlight.imageApiPath)
        : highlight.imageApiPath;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
      ),
      body: InteractiveViewer(
        minScale: 1,
        maxScale: 4,
        child: Center(
          child: path == null
              ? const Icon(Icons.broken_image_outlined, color: Colors.white54, size: 64)
              : AppBannerNetworkImage(
                  highlight: highlight,
                  apiPath: path,
                  fit: BoxFit.contain,
                ),
        ),
      ),
    );
  }
}