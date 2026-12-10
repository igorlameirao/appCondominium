import 'dart:async';

import 'package:flutter/material.dart';

import '../../../../app/theme/app_colors.dart';
import '../../domain/models/app_banner_framing.dart';
import '../../domain/models/home_models.dart';
import '../app_banner_navigation.dart';
import 'app_banner_network_image.dart';
import '../theme/home_layout.dart';
import '../theme/home_surface.dart';
import 'app_banner_icons.dart';

const _bannerAccentPadrao = Color(0xFF0E7490);
const _bannerCleanBg = Color(0xFFF8FAFC);
const _bannerCleanBorder = Color(0xFFE2E8F0);
const _bannerAcaoClean = Color(0xFF2563EB);

/// Carrossel de destaques do condomínio (assembleias, comunicados, manutenção).
class HomeFeaturedBannerCarousel extends StatefulWidget {
  const HomeFeaturedBannerCarousel({
    super.key,
    required this.highlights,
    required this.viewport,
  });

  final List<HomeFeaturedHighlight> highlights;
  final BoxConstraints viewport;

  @override
  State<HomeFeaturedBannerCarousel> createState() =>
      _HomeFeaturedBannerCarouselState();
}

class _HomeFeaturedBannerCarouselState
    extends State<HomeFeaturedBannerCarousel> with WidgetsBindingObserver {
  static const _autoAdvanceInterval = Duration(seconds: 6);
  static const _resumeAfterInteraction = Duration(seconds: 2);

  late final PageController _controller;
  Timer? _autoAdvanceTimer;
  int _index = 0;
  bool _userInteracting = false;

  List<HomeFeaturedHighlight> get _orderedHighlights {
    final copy = [...widget.highlights];
    copy.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return copy;
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _controller = PageController();
    WidgetsBinding.instance.addPostFrameCallback((_) => _scheduleAutoAdvance());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.inactive ||
        state == AppLifecycleState.detached) {
      _autoAdvanceTimer?.cancel();
    } else if (state == AppLifecycleState.resumed) {
      _scheduleAutoAdvance();
    }
  }

  @override
  void didUpdateWidget(covariant HomeFeaturedBannerCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.highlights != widget.highlights) {
      _index = _index.clamp(0, _orderedHighlights.length - 1);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _autoAdvanceTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  bool get _animationsEnabled {
    return !MediaQuery.disableAnimationsOf(context);
  }

  void _scheduleAutoAdvance() {
    _autoAdvanceTimer?.cancel();
    if (!_animationsEnabled || _userInteracting || _orderedHighlights.length < 2) {
      return;
    }
    _autoAdvanceTimer = Timer(_autoAdvanceInterval, _advanceToNextPage);
  }

  void _advanceToNextPage() {
    if (!mounted || !_controller.hasClients || _orderedHighlights.isEmpty) {
      return;
    }
    final next = (_index + 1) % _orderedHighlights.length;
    _controller
        .animateToPage(
          next,
          duration: const Duration(milliseconds: 420),
          curve: Curves.easeInOut,
        )
        .whenComplete(_scheduleAutoAdvance);
  }

  void _onUserInteractionStart() {
    _userInteracting = true;
    _autoAdvanceTimer?.cancel();
  }

  void _onUserInteractionEnd() {
    _userInteracting = false;
    Future<void>.delayed(_resumeAfterInteraction, () {
      if (mounted) _scheduleAutoAdvance();
    });
  }

  @override
  Widget build(BuildContext context) {
    final highlights = _orderedHighlights;
    if (highlights.isEmpty) {
      return const SizedBox.shrink();
    }

    final bannerHeight = HomeLayout.bannerHeight(widget.viewport);
    final imageWidth = HomeLayout.bannerImageWidth(widget.viewport);
    final cardPadding = HomeLayout.bannerCardVerticalPadding(widget.viewport);

    return Column(
      children: [
        SizedBox(
          height: bannerHeight,
          child: Listener(
            onPointerDown: (_) => _onUserInteractionStart(),
            onPointerUp: (_) => _onUserInteractionEnd(),
            onPointerCancel: (_) => _onUserInteractionEnd(),
            child: PageView.builder(
              controller: _controller,
              itemCount: highlights.length,
              onPageChanged: (value) {
                setState(() => _index = value);
                _scheduleAutoAdvance();
              },
              itemBuilder: (context, index) {
                return HomeFeaturedBannerCard(
                  highlight: highlights[index],
                  imageWidth: imageWidth,
                  verticalPadding: cardPadding,
                  viewport: widget.viewport,
                );
              },
            ),
          ),
        ),
        if (highlights.length > 1) ...[
          SizedBox(height: HomeLayout.bannerDotsGap(widget.viewport)),
          _BannerDots(
            count: highlights.length,
            index: _index,
          ),
        ],
      ],
    );
  }
}

class HomeFeaturedBannerCard extends StatelessWidget {
  const HomeFeaturedBannerCard({
    super.key,
    required this.highlight,
    required this.imageWidth,
    required this.verticalPadding,
    required this.viewport,
  });

  final HomeFeaturedHighlight highlight;
  final double imageWidth;
  final double verticalPadding;
  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context) {
    if (highlight.isArteCompleta && highlight.primaryImageApiPath != null) {
      return _ArteCompletaCard(highlight: highlight, viewport: viewport);
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final estilo = highlight.estiloVisual;
    final accent = _parseCor(highlight.corDestaque) ?? _bannerAccentPadrao;
    final exibirAcao = highlight.tipoDestino != AppBannerTipoDestino.nenhuma &&
        highlight.actionLabel.trim().isNotEmpty;
    final classico = estilo == 1;
    final clean = estilo == 2;
    final moderno = estilo == 3;
    final titleColor = classico || moderno
        ? Colors.white
        : HomeSurface.primaryText(context);
    final subColor = classico || moderno
        ? Colors.white.withValues(alpha: 0.88)
        : HomeSurface.secondaryText(context);
    final catColor = classico || moderno ? Colors.white : accent;
    final catBg = classico || moderno
        ? Colors.white.withValues(alpha: 0.2)
        : accent.withValues(alpha: 0.14);

    final borderRadius = BorderRadius.circular(clean ? 16 : 12);

    final decoration = switch (estilo) {
      1 => BoxDecoration(
          color: accent,
          borderRadius: borderRadius,
        ),
      3 => BoxDecoration(
          borderRadius: borderRadius,
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [accent, const Color(0xFF7C3AED)],
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.35 : 0.16),
              blurRadius: 14,
              offset: const Offset(0, 6),
            ),
          ],
        ),
      _ => BoxDecoration(
          color: isDark ? HomeSurface.cardBackground(context) : _bannerCleanBg,
          borderRadius: borderRadius,
          border: Border.all(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : _bannerCleanBorder,
          ),
        ),
    };

    return DecoratedBox(
      decoration: decoration,
      child: ClipRRect(
        borderRadius: borderRadius,
        child: Stack(
          children: [
            if (moderno)
              Positioned(
                right: -10,
                top: -12,
                child: Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Colors.white.withValues(alpha: 0.12),
                  ),
                ),
              ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (classico)
                  Container(
                    width: 3,
                    color: Colors.white.withValues(alpha: 0.35),
                  ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(8),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        DecoratedBox(
                          decoration: BoxDecoration(
                            color: catBg,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 5,
                              vertical: 1,
                            ),
                            child: Text(
                              highlight.categoryLabel.toUpperCase(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context)
                                  .textTheme
                                  .labelSmall
                                  ?.copyWith(
                                    color: catColor,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 9,
                                    letterSpacing: 0.1,
                                  ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          highlight.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context).textTheme.titleSmall?.copyWith(
                                color: titleColor,
                                fontWeight: FontWeight.w800,
                                fontSize: 12,
                                height: 1.15,
                              ),
                        ),
                        if (highlight.subtitle.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Row(
                            children: [
                              Icon(
                                iconBannerSubtitulo(
                                  codigoIcone: highlight.codigoIcone,
                                  codigoCategoria: highlight.codigoCategoria,
                                ),
                                size: 12,
                                color: subColor,
                              ),
                              const SizedBox(width: 4),
                              Flexible(
                                child: Text(
                                  highlight.subtitle,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodySmall
                                      ?.copyWith(
                                        color: subColor,
                                        fontWeight: FontWeight.w500,
                                        fontSize: 10,
                                      ),
                                ),
                              ),
                            ],
                          ),
                        ],
                        if (exibirAcao) ...[
                          const SizedBox(height: 4),
                          moderno
                              ? FilledButton(
                                  onPressed: () =>
                                      abrirDestinoBanner(context, highlight),
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 24),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 2,
                                    ),
                                    backgroundColor: Colors.white,
                                    foregroundColor: accent,
                                    shape: const StadiumBorder(),
                                    textStyle: const TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  child: Text(highlight.actionLabel),
                                )
                              : Material(
                                  color: Colors.transparent,
                                  child: InkWell(
                                    onTap: () =>
                                        abrirDestinoBanner(context, highlight),
                                    borderRadius: BorderRadius.circular(8),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(
                                        vertical: 2,
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Text(
                                            highlight.actionLabel,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: Theme.of(context)
                                                .textTheme
                                                .labelMedium
                                                ?.copyWith(
                                                  color: classico
                                                      ? const Color(0xFFE0F2FE)
                                                      : (isDark
                                                          ? AppColors.cyanSoft
                                                          : _bannerAcaoClean),
                                                  fontWeight: FontWeight.w700,
                                                  fontSize: 10,
                                                ),
                                          ),
                                          Icon(
                                            Icons.chevron_right_rounded,
                                            size: 14,
                                            color: classico
                                                ? const Color(0xFFE0F2FE)
                                                : (isDark
                                                    ? AppColors.cyanSoft
                                                    : _bannerAcaoClean),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                        ],
                      ],
                    ),
                  ),
                ),
                ClipRRect(
                  borderRadius: BorderRadius.horizontal(
                    right: borderRadius.topRight,
                  ),
                  child: SizedBox(
                    width: imageWidth,
                    child: _BannerSideImage(
                      highlight: highlight,
                      imageWidth: imageWidth,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static Color? _parseCor(String? hex) {
    final raw = (hex ?? '').trim();
    if (raw.isEmpty) return null;
    var h = raw.startsWith('#') ? raw.substring(1) : raw;
    if (h.length == 6) h = 'FF$h';
    if (h.length != 8) return null;
    final value = int.tryParse(h, radix: 16);
    if (value == null) return null;
    return Color(value);
  }

}

class _ArteCompletaCard extends StatelessWidget {
  const _ArteCompletaCard({required this.highlight, required this.viewport});

  final HomeFeaturedHighlight highlight;
  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => abrirDestinoBanner(context, highlight),
      child: DecoratedBox(
        decoration: HomeSurface.minimalCardDecoration(context),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
          child: SizedBox(
            width: double.infinity,
            height: HomeLayout.bannerHeight(viewport),
            child: AppBannerNetworkImage(
              highlight: highlight,
              fit: BoxFit.cover,
            ),
          ),
        ),
      ),
    );
  }
}

class _BannerSideImage extends StatelessWidget {
  const _BannerSideImage({
    required this.highlight,
    required this.imageWidth,
  });

  final HomeFeaturedHighlight highlight;
  final double imageWidth;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (highlight.primaryImageApiPath != null) {
      return ColoredBox(
        color: const Color(0xFFE2E8F0),
        child: AppBannerNetworkImage(highlight: highlight),
      );
    }

    if (highlight.imageAssetPath != null) {
      return Image.asset(
        highlight.imageAssetPath!,
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) => _PlaceholderIcon(
          highlight: highlight,
          isDark: isDark,
          imageWidth: imageWidth,
        ),
      );
    }

    return _PlaceholderIcon(
      highlight: highlight,
      isDark: isDark,
      imageWidth: imageWidth,
    );
  }
}

class _PlaceholderIcon extends StatelessWidget {
  const _PlaceholderIcon({
    required this.highlight,
    required this.isDark,
    required this.imageWidth,
  });

  final HomeFeaturedHighlight highlight;
  final bool isDark;
  final double imageWidth;

  @override
  Widget build(BuildContext context) {
    final icon = iconBannerLateral(
      codigoIcone: highlight.codigoIcone,
      codigoCategoria: highlight.codigoCategoria,
    );

    return ColoredBox(
      color: isDark ? const Color(0xFF1E293B) : const Color(0xFFF1F5F9),
      child: Center(
        child: Icon(
          icon,
          color: const Color(0xFF64748B),
          size: 36,
        ),
      ),
    );
  }
}

class _BannerDots extends StatelessWidget {
  const _BannerDots({required this.count, required this.index});

  final int count;
  final int index;

  @override
  Widget build(BuildContext context) {
    final active = HomeSurface.iconAccent(context);
    final inactive = HomeSurface.secondaryText(context).withValues(alpha: 0.35);

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(count, (i) {
        final selected = i == index;
        return AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          margin: const EdgeInsets.symmetric(horizontal: 3),
          width: selected ? 18 : 6,
          height: 6,
          decoration: BoxDecoration(
            color: selected ? active : inactive,
            borderRadius: BorderRadius.circular(4),
          ),
        );
      }),
    );
  }
}