import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/application/encomenda_morador_providers.dart';
import '../../../notifications/application/chamado_notificacao_providers.dart';
import '../../../notifications/application/encomenda_notificacao_providers.dart';

/// Encomendas pendentes ainda não abertas pelo morador (badge do sino).
final homeNotificationEncomendasContributionProvider = Provider<int>((ref) {
  final pendentes =
      ref.watch(encomendasMoradorPendentesProvider).valueOrNull ?? const [];
  final visualizadas = ref.watch(encomendaNotificacoesVisualizadasProvider);
  return pendentes
      .where((e) => !visualizadas.contains(e.idGuardaEncomenda))
      .length;
});

// Futuro: homeNotificationOcorrenciasContributionProvider, comunicados, etc.

/// Total exibido no sino da Home — soma contribuições sem duplicar consultas.
final homeNotificationBadgeCountProvider = Provider<int>((ref) {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) return 0;

  var total = 0;
  total += ref.watch(homeNotificationEncomendasContributionProvider);
  total += ref.watch(homeNotificationChamadosContributionProvider);
  return total;
});