import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/errors/app_failure.dart';
import '../../application/home_recent_activities_provider.dart';
import '../../domain/models/home_models.dart';
import '../theme/home_layout.dart';
import '../theme/home_surface.dart';
import '../../application/home_section_collapse_store.dart';
import 'home_expandable_section_header.dart';

class HomeRecentActivitiesSection extends ConsumerWidget {
  const HomeRecentActivitiesSection({super.key, required this.viewport});

  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activitiesAsync = ref.watch(homeRecentActivitiesAsyncProvider);

    return activitiesAsync.when(
      skipLoadingOnReload: true,
      data: (items) => _Content(
        items: items,
        viewport: viewport,
        isRefreshing: activitiesAsync.isReloading,
      ),
      loading: () => _Chrome(
        viewport: viewport,
        child: const _LoadingState(),
      ),
      error: (err, _) => _Chrome(
        viewport: viewport,
        child: _ErrorState(
          message: err is AppFailure
              ? err.message
              : 'Não foi possível carregar as atividades.',
          onRetry: () => ref.invalidate(homeRecentActivitiesAsyncProvider),
        ),
      ),
    );
  }
}

class _Chrome extends StatelessWidget {
  const _Chrome({required this.viewport, required this.child});

  final BoxConstraints viewport;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const HomeExpandableSectionHeader(
          sectionKey: HomeSectionCollapseKey.activities,
          title: 'Últimas atividades',
          icon: Icons.history_rounded,
        ),
        HomeExpandableSectionBody(
          sectionKey: HomeSectionCollapseKey.activities,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: HomeLayout.quickAccessTitleGap(viewport)),
              child,
            ],
          ),
        ),
      ],
    );
  }
}

class _Content extends StatelessWidget {
  const _Content({
    required this.items,
    required this.viewport,
    required this.isRefreshing,
  });

  final List<HomeActivityItem> items;
  final BoxConstraints viewport;
  final bool isRefreshing;

  @override
  Widget build(BuildContext context) {
    final preview = items.take(3).toList();
    final showViewAll = items.length > 3;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        HomeExpandableSectionHeader(
          sectionKey: HomeSectionCollapseKey.activities,
          title: 'Últimas atividades',
          icon: Icons.history_rounded,
          trailing: showViewAll
              ? TextButton(
                  onPressed: () => context.push(AppRoute.homeAtividades.path),
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xs),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    visualDensity: VisualDensity.compact,
                  ),
                  child: Text(
                    'Ver todas',
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                          color: HomeSurface.iconAccent(context),
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                  ),
                )
              : null,
        ),
        HomeExpandableSectionBody(
          sectionKey: HomeSectionCollapseKey.activities,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: HomeLayout.quickAccessTitleGap(viewport)),
              if (items.isEmpty)
                const _EmptyState()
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
                          _ActivityTile(item: preview[i], viewport: viewport),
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

class _ActivityTile extends StatelessWidget {
  const _ActivityTile({required this.item, required this.viewport});

  final HomeActivityItem item;
  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    final secondary = HomeSurface.secondaryText(context);
    final route = item.routePath;
    final vPad = HomeLayout.activityTileVerticalPadding(viewport);

    final child = Padding(
      padding: EdgeInsets.fromLTRB(
        AppSpacing.sm,
        vPad,
        AppSpacing.sm,
        vPad,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(item.icon, size: 20, color: accent),
          const SizedBox(width: AppSpacing.xs),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: HomeSurface.primaryText(context),
                        fontWeight: FontWeight.w700,
                      ),
                ),
                const SizedBox(height: 2),
                Text(
                  item.description,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: secondary,
                        fontWeight: FontWeight.w500,
                        fontSize: 11,
                      ),
                ),
                const SizedBox(height: 2),
                Text(
                  formatHomeActivityTimestamp(item.occurredAt),
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: secondary,
                        fontWeight: FontWeight.w600,
                        fontSize: 10,
                      ),
                ),
              ],
            ),
          ),
          if (route != null)
            Icon(Icons.chevron_right_rounded, size: 20, color: secondary),
        ],
      ),
    );

    if (route == null) return child;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => context.push(route),
        child: child,
      ),
    );
  }
}

class _LoadingState extends StatelessWidget {
  const _LoadingState();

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
                'Carregando atividades…',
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

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: HomeSurface.sectionListDecoration(context),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.sm),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              message,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: HomeSurface.secondaryText(context),
                  ),
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: onRetry,
                child: const Text('Tentar novamente'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState();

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
              Icons.inbox_outlined,
              size: 20,
              color: HomeSurface.secondaryText(context),
            ),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: Text(
                'Nenhuma movimentação recente.',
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