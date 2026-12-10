import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../auth/application/auth_session_notifier.dart';
import '../../../chamados/presentation/chamado_home_mapper.dart';
import '../../../encomendas/application/encomenda_morador_providers.dart';
import '../../../encomendas/presentation/encomenda_home_mapper.dart';
import '../../../notifications/application/chamado_notificacao_providers.dart';
import '../../../units/application/selected_unit_notifier.dart';
import '../../data/home_demo_data.dart';
import '../../domain/models/home_models.dart';
import '../../application/home_banners_notifier.dart';

List<HomeShortcutItem> _atalhosComBadges(
  List<HomeShortcutItem> base, {
  required int encomendasPendentes,
  required int ocorrenciasNaoLidas,
}) {
  return base
      .map(
        (item) => switch (item.id) {
          'correspondencias' => HomeShortcutItem(
              id: item.id,
              label: item.label,
              icon: item.icon,
              badgeCount:
                  encomendasPendentes > 0 ? encomendasPendentes : null,
            ),
          'ocorrencias' => HomeShortcutItem(
              id: item.id,
              label: item.label,
              icon: item.icon,
              badgeCount:
                  ocorrenciasNaoLidas > 0 ? ocorrenciasNaoLidas : null,
            ),
          _ => item,
        },
      )
      .toList();
}

/// Pendências da Home com estados de carregamento/erro preservados.
final homePendingItemsAsyncProvider =
    Provider<AsyncValue<List<HomePendingItem>>>((ref) {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) {
    return const AsyncData([]);
  }

  ref.watch(tenantContextGenerationProvider);

  final encomendas = ref.watch(encomendasMoradorPendentesProvider);
  final chamados = ref.watch(chamadoMoradorPendenciasEfetivasProvider);

  if (encomendas.isLoading && !encomendas.hasValue) {
    return const AsyncLoading();
  }
  if (encomendas.hasError && !encomendas.hasValue) {
    return AsyncError(
      encomendas.error!,
      encomendas.stackTrace ?? StackTrace.empty,
    );
  }

  final enc = encomendas.valueOrNull ?? const [];
  final cham = chamados.valueOrNull ?? const [];
  return AsyncData([
    ...enc.map(encomendaParaPendenciaHome),
    ...cham.map(chamadoParaPendenciaHome),
  ]);
});

final homeScreenDataProvider = Provider<HomeScreenData>((ref) {
  final demo = HomeDemoData.screen;
  final auth = ref.watch(authSessionProvider);
  ref.watch(tenantContextGenerationProvider);
  final unit = ref.watch(selectedUnitProvider);

  final pendingItems =
      ref.watch(homePendingItemsAsyncProvider).valueOrNull ?? <HomePendingItem>[];

  final featuredHighlights = ref.watch(homeFeaturedBannersProvider);

  final pendentesCount = ref.watch(encomendasPendentesCountProvider);
  final ocorrenciasNaoLidas =
      ref.watch(homeNotificationChamadosContributionProvider);
  final mainShortcuts = _atalhosComBadges(
    demo.mainShortcuts,
    encomendasPendentes: pendentesCount,
    ocorrenciasNaoLidas: ocorrenciasNaoLidas,
  );

  if (!auth.isAuthenticated) {
    return HomeScreenData(
      condominium: const HomeCondominiumSelection(id: '', name: '—'),
      resident: const HomeResidentContext(
        displayName: '—',
        roleLabel: '—',
        unitLabel: '—',
      ),
      featuredHighlights: demo.featuredHighlights,
      mainShortcuts: demo.mainShortcuts,
      pendingItems: const [],
      quickAccessItems: demo.quickAccessItems,
      announcements: demo.announcements,
    );
  }

  return HomeScreenData(
    condominium: HomeCondominiumSelection(
      id: auth.idCondominio.toString(),
      name: auth.condominioNome ?? 'Condomínio ${auth.idCondominio}',
    ),
    resident: HomeResidentContext(
      displayName: auth.nome ?? '—',
      roleLabel: auth.perfil ?? '—',
      unitLabel: unit.displayLabel,
      avatarAssetPath: null,
    ),
    featuredHighlights: featuredHighlights,
    mainShortcuts: mainShortcuts,
    pendingItems: pendingItems,
    quickAccessItems: demo.quickAccessItems,
    announcements: demo.announcements,
  );
});

final homeBottomNavItemsProvider = Provider<List<HomeBottomNavItem>>(
  (ref) => HomeDemoData.bottomNavItems,
);

final homeBottomNavIndexProvider = StateProvider<int>((ref) => 0);

final homeDrawerNavGroupsProvider = Provider<List<HomeDrawerNavGroup>>(
  (ref) => HomeDemoData.drawerNavGroupsWithContext,
);
