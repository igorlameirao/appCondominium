import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../encomendas/application/encomenda_morador_providers.dart';
import '../../domain/models/home_models.dart';
import '../providers/home_providers.dart';
import '../theme/home_layout.dart';
import '../theme/home_surface.dart';
import '../../application/home_section_collapse_store.dart';
import 'home_expandable_section_header.dart';
import 'home_pending_item_tile.dart';

class HomePendingSection extends ConsumerWidget {
  const HomePendingSection({
    super.key,
    required this.viewport,
  });

  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pendingAsync = ref.watch(homePendingItemsAsyncProvider);

    return pendingAsync.when(
      skipLoadingOnReload: true,
      data: (items) => _PendingSectionContent(
        items: items,
        viewport: viewport,
        isRefreshing: pendingAsync.isReloading,
      ),
      loading: () => _PendingSectionChrome(
        viewport: viewport,
        child: const _PendingLoadingState(),
      ),
      error: (err, _) => _PendingSectionChrome(
        viewport: viewport,
        child: _PendingErrorState(
          message: err is AppFailure
              ? err.message
              : 'Não foi possível carregar suas pendências.',
          onRetry: () {
            ref.invalidate(encomendasMoradorPendentesProvider);
            ref.invalidate(homePendingItemsAsyncProvider);
          },
        ),
      ),
    );
  }
}

class _PendingSectionChrome extends StatelessWidget {
  const _PendingSectionChrome({
    required this.viewport,
    required this.child,
  });

  final BoxConstraints viewport;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const HomeExpandableSectionHeader(
          sectionKey: HomeSectionCollapseKey.pending,
          title: 'Minhas Pendências',
          icon: Icons.task_alt_rounded,
        ),
        HomeExpandableSectionBody(
          sectionKey: HomeSectionCollapseKey.pending,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: HomeLayout.pendingItemsGap(viewport)),
              child,
            ],
          ),
        ),
      ],
    );
  }
}

class _PendingSectionContent extends StatelessWidget {
  const _PendingSectionContent({
    required this.items,
    required this.viewport,
    required this.isRefreshing,
  });

  final List<HomePendingItem> items;
  final BoxConstraints viewport;
  final bool isRefreshing;

  @override
  Widget build(BuildContext context) {
    final preview = items.take(HomeLayout.pendingPreviewLimit).toList();
    final showViewAll = items.length > HomeLayout.pendingPreviewLimit;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        HomeExpandableSectionHeader(
          sectionKey: HomeSectionCollapseKey.pending,
          title: 'Minhas Pendências',
          icon: Icons.task_alt_rounded,
          trailing: showViewAll
              ? _ViewAllLink(totalCount: items.length)
              : null,
        ),
        HomeExpandableSectionBody(
          sectionKey: HomeSectionCollapseKey.pending,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: HomeLayout.pendingItemsGap(viewport)),
              if (items.isEmpty)
                const _PendingEmptyState()
              else
                DecoratedBox(
                  decoration: HomeSurface.sectionListDecoration(context),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (isRefreshing)
                          LinearProgressIndicator(
                            minHeight: 2,
                            backgroundColor: Colors.transparent,
                            color: HomeSurface.iconAccent(context)
                                .withValues(alpha: 0.65),
                          ),
                        for (var i = 0; i < preview.length; i++) ...[
                          HomePendingItemTile(
                            item: preview[i],
                            compact: true,
                            verticalPadding:
                                HomeLayout.pendingTileVerticalPadding(viewport),
                          ),
                          if (i < preview.length - 1)
                            Divider(
                              height: 1,
                              thickness: 1,
                              color: HomeSurface.listDivider(context),
                            ),
                        ],
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ViewAllLink extends StatelessWidget {
  const _ViewAllLink({required this.totalCount});

  final int totalCount;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);

    return TextButton(
      onPressed: () => context.push(AppRoute.homeCentralNotificacoes.path),
      style: TextButton.styleFrom(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xs),
        minimumSize: Size.zero,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.compact,
      ),
      child: Text(
        'Ver todas ($totalCount)',
        style: Theme.of(context).textTheme.labelMedium?.copyWith(
              color: accent,
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
      ),
    );
  }
}

class _PendingLoadingState extends StatelessWidget {
  const _PendingLoadingState();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: HomeSurface.sectionListDecoration(context),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.sm + 2,
        ),
        child: Row(
          children: [
            SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: HomeSurface.iconAccent(context),
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: Text(
                'Carregando suas pendências…',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: HomeSurface.secondaryText(context),
                      fontWeight: FontWeight.w500,
                    ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PendingErrorState extends StatelessWidget {
  const _PendingErrorState({
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);

    return DecoratedBox(
      decoration: HomeSurface.sectionListDecoration(context),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.sm,
          AppSpacing.sm + 2,
          AppSpacing.sm,
          AppSpacing.xs,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.error_outline_rounded,
                  size: 20,
                  color: HomeSurface.secondaryText(context),
                ),
                const SizedBox(width: AppSpacing.xs),
                Expanded(
                  child: Text(
                    message,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: HomeSurface.secondaryText(context),
                          fontWeight: FontWeight.w500,
                        ),
                  ),
                ),
              ],
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: onRetry,
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xs),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  visualDensity: VisualDensity.compact,
                ),
                child: Text(
                  'Tentar novamente',
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                        color: accent,
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                      ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PendingEmptyState extends StatelessWidget {
  const _PendingEmptyState();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: HomeSurface.sectionListDecoration(context),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.sm + 2,
        ),
        child: Row(
          children: [
            Icon(
              Icons.check_circle_outline_rounded,
              size: 20,
              color: HomeSurface.secondaryText(context),
            ),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: Text(
                'Nenhuma pendência no momento.',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: HomeSurface.secondaryText(context),
                      fontWeight: FontWeight.w500,
                    ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}