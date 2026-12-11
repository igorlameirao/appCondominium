import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../chamados/application/chamado_morador_providers.dart';
import '../../encomendas/application/encomenda_morador_providers.dart';
import '../../notifications/application/chamado_notificacao_providers.dart';
import '../../encomendas/application/encomenda_morador_retiradas_notifier.dart';
import '../../encomendas/application/encomenda_portaria_providers.dart';
import '../../home/application/home_financial_visibility_notifier.dart';
import '../../home/application/home_recent_activities_provider.dart';
import '../../home/presentation/providers/conta_foto_perfil_provider.dart';
import '../../units/application/selected_unit_notifier.dart';

void invalidateTenantScopedCaches(WidgetRef ref) {
  ref.read(selectedUnitProvider.notifier).resetForTenantChange();
  ref.invalidate(encomendasMoradorPendentesProvider);
  ref.invalidate(encomendasMoradorContagensProvider);
  ref.invalidate(encomendasMoradorRetiradasProvider);
  ref.invalidate(chamadoMoradorNotificacoesListaProvider);
  ref.invalidate(chamadoMoradorPendenciasEfetivasProvider);
  ref.invalidate(chamadoListaMeusProvider);
  ref.invalidate(chamadoListaPublicosProvider);
  ref.invalidate(chamadoListaAcompanhandoProvider);
  ref.invalidate(chamadoNotificacoesVistasProvider);
  ref.invalidate(homeRecentActivitiesAsyncProvider);
  ref.invalidate(contaFotoPerfilProvider);
  ref.read(homeFinancialRevealedProvider.notifier).hide();
  invalidatePortariaEncomendaCachesWidget(ref);
}

void invalidateTenantScopedCachesFromRef(Ref ref) {
  ref.read(selectedUnitProvider.notifier).resetForTenantChange();
  ref.invalidate(encomendasMoradorPendentesProvider);
  ref.invalidate(encomendasMoradorContagensProvider);
  ref.invalidate(encomendasMoradorRetiradasProvider);
  ref.invalidate(chamadoMoradorNotificacoesListaProvider);
  ref.invalidate(chamadoMoradorPendenciasEfetivasProvider);
  ref.invalidate(chamadoListaMeusProvider);
  ref.invalidate(chamadoListaPublicosProvider);
  ref.invalidate(chamadoListaAcompanhandoProvider);
  ref.invalidate(chamadoNotificacoesVistasProvider);
  ref.invalidate(homeRecentActivitiesAsyncProvider);
  ref.invalidate(contaFotoPerfilProvider);
  ref.read(homeFinancialRevealedProvider.notifier).hide();
  invalidatePortariaEncomendaCaches(ref);
}