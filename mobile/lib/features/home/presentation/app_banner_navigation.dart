import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../domain/models/app_banner_framing.dart';
import '../domain/models/home_models.dart';
import 'app_banner_detail_page.dart';
import 'app_banner_zoom_page.dart';

void abrirDestinoBanner(BuildContext context, HomeFeaturedHighlight highlight) {
  switch (highlight.tipoDestino) {
    case AppBannerTipoDestino.nenhuma:
      return;
    case AppBannerTipoDestino.detalhes:
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => AppBannerDetailPage(highlight: highlight),
        ),
      );
      return;
    case AppBannerTipoDestino.ampliarImagem:
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => AppBannerZoomPage(highlight: highlight),
        ),
      );
      return;
    case AppBannerTipoDestino.rotaInterna:
      _abrirRotaInterna(context, highlight.destinoPayload);
      return;
    case AppBannerTipoDestino.linkExterno:
      _abrirLinkExterno(highlight.destinoPayload);
      return;
    default:
      return;
  }
}

void _abrirRotaInterna(BuildContext context, String? payload) {
  if (payload == null) return;
  try {
    final map = jsonDecode(payload);
    if (map is! Map<String, dynamic>) return;
    final rota = map['rota'] as String? ?? map['path'] as String?;
    if (rota == null || rota.trim().isEmpty) return;
    final path = rota.startsWith('/') ? rota : '/$rota';
    context.push(path);
  } catch (_) {
    return;
  }
}

Future<void> _abrirLinkExterno(String? payload) async {
  if (payload == null) return;
  String? url;
  try {
    final map = jsonDecode(payload);
    if (map is Map<String, dynamic>) {
      url = map['url'] as String? ?? map['href'] as String?;
    }
  } catch (_) {
    url = payload.trim();
  }
  if (url == null || !url.toLowerCase().startsWith('https://')) return;
  final uri = Uri.tryParse(url);
  if (uri == null) return;
  await launchUrl(uri, mode: LaunchMode.externalApplication);
}