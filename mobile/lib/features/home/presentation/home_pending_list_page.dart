import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../core/errors/app_failure.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../encomendas/application/encomenda_morador_providers.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import 'providers/home_providers.dart';
import 'theme/home_layout.dart';
import 'theme/home_surface.dart';
import 'widgets/home_pending_item_tile.dart';

/// Listagem completa das pendências reais da Home.
class HomePendingListPage extends ConsumerWidget {
  const HomePendingListPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pendingAsync = ref.watch(homePendingItemsAsyncProvider);

    return EncomendaMoradorPageShell(
      title: 'Minhas Pendências',
      leading: IconButton(
        icon: Icon(
          Icons.arrow_back_rounded,
          color: HomeSurface.primaryText(context),
        ),
        onPressed: () => context.pop(),
      ),
      body: pendingAsync.when(
        skipLoadingOnReload: true,
        loading: () => const Center(
          child: AppLoadingIndicator(
            message: 'Carregando suas pendências…',
          ),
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
                    : 'Não foi possível carregar suas pendências.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: HomeSurface.secondaryText(context),
                    ),
              ),
              const SizedBox(height: AppSpacing.sm),
              TextButton(
                onPressed: () =>
                    ref.invalidate(encomendasMoradorPendentesProvider),
                child: const Text('Tentar novamente'),
              ),
            ],
          ),
        ),
        data: (items) {
          if (items.isEmpty) {
            return Padding(
              padding: const EdgeInsets.fromLTRB(
                HomeLayout.pageHorizontalPadding,
                AppSpacing.sm,
                HomeLayout.pageHorizontalPadding,
                AppSpacing.lg,
              ),
              child: DecoratedBox(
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
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: HomeSurface.secondaryText(context),
                                    fontWeight: FontWeight.w500,
                                  ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }

          return Stack(
            children: [
              ListView.separated(
                padding: const EdgeInsets.fromLTRB(
                  HomeLayout.pageHorizontalPadding,
                  AppSpacing.xs,
                  HomeLayout.pageHorizontalPadding,
                  AppSpacing.lg,
                ),
                itemCount: items.length,
                separatorBuilder: (context, index) =>
                    const SizedBox(height: AppSpacing.xs),
                itemBuilder: (context, index) {
                  return HomePendingItemTile(item: items[index]);
                },
              ),
              if (pendingAsync.isReloading)
                Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  child: LinearProgressIndicator(
                    minHeight: 2,
                    backgroundColor: Colors.transparent,
                    color: HomeSurface.iconAccent(context)
                        .withValues(alpha: 0.65),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}