import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../shared/widgets/auth/coming_soon_message.dart';
import '../../domain/models/home_models.dart';
import '../theme/home_surface.dart';
import 'home_coming_soon_badge.dart';

/// Cinco atalhos de largura igual; com [items].length == 5, «Início» fica no centro geométrico.
class HomeBottomNavigation extends StatelessWidget {
  const HomeBottomNavigation({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.inicioIndex,
    required this.onSelected,
    required this.onMoreTap,
  });

  final List<HomeBottomNavItem> items;
  final int selectedIndex;
  final int inicioIndex;
  final ValueChanged<int> onSelected;
  final VoidCallback onMoreTap;

  @override
  Widget build(BuildContext context) {
    assert(
      items.length == 5,
      'HomeBottomNavigation exige exatamente 5 itens para harmonia homologada.',
    );
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: isDark
            ? AppColors.navyCard.withValues(alpha: 0.98)
            : Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.22 : 0.04),
            blurRadius: 6,
            offset: const Offset(0, -1),
          ),
        ],
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.neutral100.withValues(alpha: 0.95),
          ),
        ),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.xs,
            6,
            AppSpacing.xs,
            AppSpacing.xs,
          ),
          child: Row(
            children: [
              for (var i = 0; i < items.length; i++)
                Expanded(
                  child: _NavItem(
                    item: items[i],
                    selected: i == selectedIndex,
                    emphasized: i == inicioIndex,
                    onTap: () => _onTap(context, i),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _onTap(BuildContext context, int index) {
    if (index == selectedIndex &&
        items[index].destination == HomeBottomNavDestination.inicio) {
      return;
    }

    final destination = items[index].destination;
    switch (destination) {
      case HomeBottomNavDestination.encomendas:
        context.push(AppRoute.encomendasLista.path);
        return;
      case HomeBottomNavDestination.ocorrencias:
        context.push(AppRoute.chamadosLista.path);
        return;
      case HomeBottomNavDestination.inicio:
        onSelected(index);
        return;
      case HomeBottomNavDestination.financeiro:
      case HomeBottomNavDestination.reservas:
        showComingSoonMessage(context);
        return;
      case HomeBottomNavDestination.mais:
        onMoreTap();
        return;
    }
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.item,
    required this.selected,
    required this.emphasized,
    required this.onTap,
  });

  final HomeBottomNavItem item;
  final bool selected;
  final bool emphasized;
  final VoidCallback onTap;

  bool get _comingSoonLabel =>
      item.destination == HomeBottomNavDestination.financeiro ||
      item.destination == HomeBottomNavDestination.reservas;

  @override
  Widget build(BuildContext context) {
    final activeColor = HomeSurface.iconAccent(context);
    final inactiveColor = HomeSurface.secondaryText(context);
    final iconSize = emphasized ? 26.0 : 23.0;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: EdgeInsets.symmetric(vertical: emphasized ? 2 : 4),
          decoration: BoxDecoration(
            color: selected
                ? activeColor.withValues(alpha: emphasized ? 0.16 : 0.12)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(emphasized ? 16 : 14),
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox(
                  width: 30,
                  height: 26,
                  child: Stack(
                    clipBehavior: Clip.none,
                    alignment: Alignment.center,
                    children: [
                      Icon(
                        item.icon,
                        size: iconSize,
                        color: selected ? activeColor : inactiveColor,
                      ),
                      if (_comingSoonLabel)
                        Positioned(
                          bottom: emphasized ? 1 : 0,
                          left: 0,
                          right: 0,
                          child: Center(
                            child: HomeComingSoonBadge(
                              compact: true,
                              fontSize: emphasized ? 5.5 : 6,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: selected ? activeColor : inactiveColor,
                        fontWeight: selected || emphasized
                            ? FontWeight.w700
                            : FontWeight.w500,
                        fontSize: emphasized ? 10.5 : 10,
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