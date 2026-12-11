import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../application/home_section_collapse_store.dart';
import '../theme/home_surface.dart';

/// Chevron de recolher/expandir — sempre na extremidade direita do cabeçalho.
class HomeSectionCollapseChevron extends ConsumerWidget {
  const HomeSectionCollapseChevron({
    super.key,
    required this.sectionKey,
  });

  final HomeSectionCollapseKey sectionKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final expanded = ref.watch(homeSectionExpandedProvider(sectionKey));
    final secondary = HomeSurface.secondaryText(context);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () =>
            ref.read(homeSectionExpandedProvider(sectionKey).notifier).toggle(),
        borderRadius: BorderRadius.circular(8),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 2),
          child: AnimatedRotation(
            turns: expanded ? 0.5 : 0,
            duration: const Duration(milliseconds: 220),
            curve: Curves.easeOutCubic,
            child: Icon(
              Icons.expand_more_rounded,
              size: 22,
              color: secondary,
            ),
          ),
        ),
      ),
    );
  }
}