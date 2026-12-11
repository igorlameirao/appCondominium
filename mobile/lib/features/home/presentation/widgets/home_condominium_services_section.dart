import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../shared/widgets/auth/coming_soon_message.dart';
import '../../domain/models/home_models.dart';
import '../theme/home_layout.dart';
import '../theme/home_surface.dart';
import '../../application/home_section_collapse_store.dart';
import 'home_coming_soon_badge.dart';
import 'home_expandable_section_header.dart';

class HomeCondominiumServicesSection extends ConsumerWidget {
  const HomeCondominiumServicesSection({
    super.key,
    required this.items,
    required this.viewport,
    this.showFinanceiroTile = true,
  });

  final List<HomeCondominiumServiceItem> items;
  final BoxConstraints viewport;

  /// Quando falso, o slot «financeiro» da grade 2×3 permanece vazio (sem atalho).
  final bool showFinanceiroTile;

  static const _rowIds = [
    ['controle-acesso', 'encomendas', 'chamados'],
    ['reservas', 'financeiro', 'documentos'],
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final byId = {for (final item in items) item.id: item};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const HomeExpandableSectionHeader(
          sectionKey: HomeSectionCollapseKey.services,
          title: 'Serviços do condomínio',
          icon: Icons.apps_rounded,
        ),
        HomeExpandableSectionBody(
          sectionKey: HomeSectionCollapseKey.services,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: HomeLayout.quickAccessTitleGap(viewport)),
              for (var r = 0; r < _rowIds.length; r++) ...[
                if (r > 0) const SizedBox(height: HomeLayout.mainShortcutRowGap),
                if (r == 1 && !showFinanceiroTile)
                  _CenteredLastServiceRow(
                    viewport: viewport,
                    left: byId['reservas'],
                    right: byId['documentos'],
                    onTap: (item) => _onTap(context, item),
                  )
                else
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (var c = 0; c < _rowIds[r].length; c++) ...[
                        if (c > 0)
                          const SizedBox(width: HomeLayout.mainShortcutRowGap),
                        Expanded(
                          child: _cellFor(
                            context,
                            id: _rowIds[r][c],
                            item: byId[_rowIds[r][c]],
                          ),
                        ),
                      ],
                    ],
                  ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _cellFor(
    BuildContext context, {
    required String id,
    required HomeCondominiumServiceItem? item,
  }) {
    if (id == 'financeiro' && !showFinanceiroTile) {
      return _ServiceGridSpacer(viewport: viewport);
    }
    if (item == null) {
      return _ServiceGridSpacer(viewport: viewport);
    }
    return _ServiceTile(
      item: item,
      viewport: viewport,
      onTap: () => _onTap(context, item),
    );
  }

  void _onTap(BuildContext context, HomeCondominiumServiceItem item) {
    if (item.comingSoon || !item.enabled) {
      showComingSoonMessage(context);
      return;
    }
    switch (item.id) {
      case 'encomendas':
        context.push(AppRoute.encomendasLista.path);
        return;
      case 'chamados':
        context.push(AppRoute.chamadosLista.path);
        return;
      default:
        showComingSoonMessage(context);
    }
  }
}

class _CenteredLastServiceRow extends StatelessWidget {
  const _CenteredLastServiceRow({
    required this.viewport,
    required this.left,
    required this.right,
    required this.onTap,
  });

  final BoxConstraints viewport;
  final HomeCondominiumServiceItem? left;
  final HomeCondominiumServiceItem? right;
  final void Function(HomeCondominiumServiceItem) onTap;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final gap = HomeLayout.mainShortcutRowGap;
        final cellW = (constraints.maxWidth - gap * 2) / 3;
        final inset = (cellW + gap) / 2;
        return Padding(
          padding: EdgeInsets.symmetric(horizontal: inset),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
                Expanded(
                  child: left == null
                      ? _ServiceGridSpacer(viewport: viewport)
                      : _ServiceTile(
                          item: left!,
                          viewport: viewport,
                          onTap: () => onTap(left!),
                        ),
                ),
                SizedBox(width: gap),
                Expanded(
                  child: right == null
                      ? _ServiceGridSpacer(viewport: viewport)
                      : _ServiceTile(
                          item: right!,
                          viewport: viewport,
                          onTap: () => onTap(right!),
                        ),
                ),
              ],
          ),
        );
      },
    );
  }
}

/// Altura fixa para rótulos de até 2 linhas — ícones alinhados no topo da grade.
const _kServiceLabelBlockHeight = 26.0;

/// Mantém a altura da linha da grade sem tile visível (slot oculto).
class _ServiceGridSpacer extends StatelessWidget {
  const _ServiceGridSpacer({required this.viewport});

  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: HomeLayout.mainShortcutMinHeightFor(viewport),
    );
  }
}

class _ServiceTile extends StatelessWidget {
  const _ServiceTile({
    required this.item,
    required this.viewport,
    required this.onTap,
  });

  final HomeCondominiumServiceItem item;
  final BoxConstraints viewport;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    final muted = HomeSurface.secondaryText(context);
    final soft = item.comingSoon || !item.enabled;
    final iconColor = soft ? muted.withValues(alpha: 0.65) : accent;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: HomeLayout.mainShortcutMinHeightFor(viewport),
          ),
          child: Padding(
            padding: EdgeInsets.symmetric(
              vertical: HomeLayout.shortcutCardVerticalPadding(viewport),
              horizontal: 2,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.start,
              children: [
                SizedBox(
                  width: 44,
                  height: 44,
                  child: Stack(
                    clipBehavior: Clip.none,
                    alignment: Alignment.center,
                    children: [
                      DecoratedBox(
                        decoration: soft
                            ? BoxDecoration(
                                color: muted.withValues(alpha: 0.08),
                                borderRadius: BorderRadius.circular(12),
                              )
                            : HomeSurface.shortcutIconBoxDecoration(context),
                        child: SizedBox(
                          width: 44,
                          height: 44,
                          child: Icon(
                            item.icon,
                            color: iconColor,
                            size: HomeLayout.shortcutIconSize,
                          ),
                        ),
                      ),
                      if (item.badgeCount != null && item.badgeCount! > 0)
                        Positioned(
                          top: -2,
                          right: -2,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 5,
                              vertical: 1,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.statusDanger,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              '${item.badgeCount}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                      if (item.comingSoon)
                        const Positioned(
                          bottom: -2,
                          left: 0,
                          right: 0,
                          child: Center(child: HomeComingSoonBadge()),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 4),
                SizedBox(
                  height: _kServiceLabelBlockHeight,
                  width: double.infinity,
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: HomeLayout.shortcutLabel(context, item.label),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}