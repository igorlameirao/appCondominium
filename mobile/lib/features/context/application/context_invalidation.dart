import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../chamados/application/chamado_morador_providers.dart';
import '../../encomendas/application/encomenda_morador_providers.dart';
import '../../notifications/application/chamado_notificacao_providers.dart';
import '../../encomendas/application/encomenda_morador_retiradas_notifier.dart';
import '../../encomendas/application/encomenda_portaria_providers.dart';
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
  invalidatePortariaEncomendaCaches(ref);
}