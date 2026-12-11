import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../core/errors/app_failure.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../application/home_recent_activities_provider.dart';
import '../domain/models/home_models.dart';
import 'theme/home_layout.dart';
import 'theme/home_surface.dart';

class HomeActivitiesListPage extends ConsumerWidget {
  const HomeActivitiesListPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activitiesAsync = ref.watch(homeRecentActivitiesAsyncProvider);

    return EncomendaMoradorPageShell(
      title: 'Últimas atividades',
      leading: IconButton(
        icon: Icon(
          Icons.arrow_back_rounded,
          color: HomeSurface.primaryText(context),
        ),
        onPressed: () => context.pop(),
      ),
      body: activitiesAsync.when(
        skipLoadingOnReload: true,
        loading: () => const Center(
          child: AppLoadingIndicator(message: 'Carregando atividades…'),
        ),
        error: (err, _) => Padding(
          padding: const EdgeInsets.fromLTRB(
            HomeLayout.pageHorizontalPadding,
            AppSpacing.sm,
            HomeLayout.pageHorizontalPadding,
            AppSpacing.lg,
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                err is AppFailure
                    ? err.message
                    : 'Não foi possível carregar as atividades.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: HomeSurface.secondaryText(context),
                    ),
              ),
              const SizedBox(height: AppSpacing.sm),
              FilledButton(
                onPressed: () =>
                    ref.invalidate(homeRecentActivitiesAsyncProvider),
                child: const Text('Tentar novamente'),
              ),
            ],
          ),
        ),
        data: (items) {
          if (items.isEmpty) {
            return Center(
              child: Text(
                'Nenhuma movimentação recente.',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: HomeSurface.secondaryText(context),
                    ),
              ),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.fromLTRB(
              HomeLayout.pageHorizontalPadding,
              AppSpacing.sm,
              HomeLayout.pageHorizontalPadding,
              AppSpacing.lg,
            ),
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.xs),
            itemBuilder: (context, index) {
              return _ActivityCard(item: items[index]);
            },
          );
        },
      ),
    );
  }
}

class _ActivityCard extends StatelessWidget {
  const _ActivityCard({required this.item});

  final HomeActivityItem item;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    final route = item.routePath;
    final secondary = HomeSurface.secondaryText(context);

    final card = DecoratedBox(
      decoration: HomeSurface.sectionListDecoration(context),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.sm),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(item.icon, color: accent, size: 22),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.title,
                    style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                          color: HomeSurface.primaryText(context),
                          fontWeight: FontWeight.w700,
                        ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    item.description,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: secondary,
                        ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    formatHomeActivityTimestamp(item.occurredAt),
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: secondary,
                          fontWeight: FontWeight.w600,
                        ),
                  ),
                ],
              ),
            ),
            if (route != null)
              Icon(Icons.chevron_right_rounded, color: secondary),
          ],
        ),
      ),
    );

    if (route == null) return card;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        onTap: () => context.push(route),
        child: card,
      ),
    );
  }
}