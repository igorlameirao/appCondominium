import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/application/encomenda_morador_providers.dart';
import '../../../encomendas/presentation/encomenda_home_mapper.dart';
import '../../../units/application/selected_unit_notifier.dart';
import '../../data/home_demo_data.dart';
import '../../domain/models/home_models.dart';

List<HomeShortcutItem> _atalhosComBadgeEncomendas(
  List<HomeShortcutItem> base,
  int pendentes,
) {
  return base
      .map(
        (item) => item.id == 'correspondencias'
            ? HomeShortcutItem(
                id: item.id,
                label: item.label,
                icon: item.icon,
                badgeCount: pendentes > 0 ? pendentes : null,
              )
            : item,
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

  return ref.watch(encomendasMoradorPendentesProvider).whenData(
        (lista) =>
            lista.map(encomendaParaPendenciaHome).toList(growable: false),
      );
});

final homeScreenDataProvider = Provider<HomeScreenData>((ref) {
  final demo = HomeDemoData.screen;
  final auth = ref.watch(authSessionProvider);
  ref.watch(tenantContextGenerationProvider);
  final unit = ref.watch(selectedUnitProvider);

  final pendingItems =
      ref.watch(homePendingItemsAsyncProvider).valueOrNull ?? <HomePendingItem>[];

  final pendentesCount = ref.watch(encomendasPendentesCountProvider);
  final mainShortcuts =
      _atalhosComBadgeEncomendas(demo.mainShortcuts, pendentesCount);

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
    featuredHighlights: demo.featuredHighlights,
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
