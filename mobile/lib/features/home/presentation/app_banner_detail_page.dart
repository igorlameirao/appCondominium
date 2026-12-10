import 'package:flutter/material.dart';

import '../domain/models/app_banner_framing.dart';
import '../domain/models/home_models.dart';
import 'app_banner_html_text.dart';
import 'app_banner_navigation.dart';
import 'widgets/app_banner_network_image.dart';

class AppBannerDetailPage extends StatelessWidget {
  const AppBannerDetailPage({super.key, required this.highlight});

  final HomeFeaturedHighlight highlight;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(highlight.title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (highlight.primaryImageApiPath != null)
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: SizedBox(
                width: double.infinity,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 360),
                  child: GestureDetector(
                    onTap: () => abrirDestinoBanner(
                      context,
                      highlight.copyWithTipoDestino(AppBannerTipoDestino.ampliarImagem),
                    ),
                    child: AppBannerNetworkImage(
                      highlight: highlight,
                      fit: BoxFit.contain,
                      framing: null,
                    ),
                  ),
                ),
              ),
            ),
          const SizedBox(height: 16),
          Text(
            highlight.categoryLabel,
            style: Theme.of(context).textTheme.labelMedium,
          ),
          const SizedBox(height: 8),
          Text(highlight.title, style: Theme.of(context).textTheme.titleLarge),
          if (highlight.subtitle.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(highlight.subtitle, style: Theme.of(context).textTheme.bodyMedium),
          ],
          const SizedBox(height: 16),
          AppBannerHtmlText(html: highlight.descricaoCompletaHtml),
        ],
      ),
    );
  }
}

extension on HomeFeaturedHighlight {
  HomeFeaturedHighlight copyWithTipoDestino(int tipo) => HomeFeaturedHighlight(
        id: id,
        kind: kind,
        categoryLabel: categoryLabel,
        title: title,
        subtitle: subtitle,
        actionLabel: actionLabel,
        destination: destination,
        sortOrder: sortOrder,
        imageAssetPath: imageAssetPath,
        imageApiPath: imageApiPath,
        imageApiPathArte: imageApiPathArte,
        formato: formato,
        tipoDestino: tipo,
        destinoPayload: destinoPayload,
        descricaoCompletaHtml: descricaoCompletaHtml,
        versaoConteudo: versaoConteudo,
        framingLateral: framingLateral,
        framingArte: framingArte,
        estiloVisual: estiloVisual,
        corDestaque: corDestaque,
        codigoIcone: codigoIcone,
        codigoCategoria: codigoCategoria,
      );
}