import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/theme/app_spacing.dart';
import '../../application/home_section_collapse_store.dart';
import '../theme/home_surface.dart';
import 'home_section_collapse_chevron.dart';

/// Cabeçalho de seção recolhível: toque em título/ícone/chevron; [trailing] independente.
class HomeExpandableSectionHeader extends ConsumerWidget {
  const HomeExpandableSectionHeader({
    super.key,
    required this.sectionKey,
    required this.title,
    required this.icon,
    this.iconColor,
    this.trailing,
  });

  final HomeSectionCollapseKey sectionKey;
  final String title;
  final IconData icon;
  final Color? iconColor;
  final Widget? trailing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final accent = iconColor ?? HomeSurface.iconAccent(context);
    void toggle() =>
        ref.read(homeSectionExpandedProvider(sectionKey).notifier).toggle();

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: toggle,
              borderRadius: BorderRadius.circular(8),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Row(
                  children: [
                    Icon(icon, size: 18, color: accent),
                    const SizedBox(width: AppSpacing.xs),
                    Expanded(
                      child: Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              color: HomeSurface.primaryText(context),
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (trailing != null) trailing!,
        HomeSectionCollapseChevron(sectionKey: sectionKey),
      ],
    );
  }
}

/// Corpo animado da seção (altura + fade).
class HomeExpandableSectionBody extends ConsumerWidget {
  const HomeExpandableSectionBody({
    super.key,
    required this.sectionKey,
    required this.child,
  });

  final HomeSectionCollapseKey sectionKey;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final expanded = ref.watch(homeSectionExpandedProvider(sectionKey));
    return AnimatedSize(
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      clipBehavior: Clip.hardEdge,
      child: expanded
          ? child
          : const SizedBox(width: double.infinity, height: 0),
    );
  }
}