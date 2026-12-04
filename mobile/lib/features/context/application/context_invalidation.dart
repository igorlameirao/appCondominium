import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../encomendas/application/encomenda_morador_providers.dart';
import '../../encomendas/application/encomenda_morador_retiradas_notifier.dart';
import '../../encomendas/application/encomenda_portaria_providers.dart';
import '../../units/application/selected_unit_notifier.dart';

void invalidateTenantScopedCaches(WidgetRef ref) {
  ref.read(selectedUnitProvider.notifier).resetForTenantChange();
  ref.invalidate(encomendasMoradorPendentesProvider);
  ref.invalidate(encomendasMoradorContagensProvider);
  ref.invalidate(encomendasMoradorRetiradasProvider);
  invalidatePortariaEncomendaCachesWidget(ref);
}

void invalidateTenantScopedCachesFromRef(Ref ref) {
  ref.read(selectedUnitProvider.notifier).resetForTenantChange();
  ref.invalidate(encomendasMoradorPendentesProvider);
  ref.invalidate(encomendasMoradorContagensProvider);
  ref.invalidate(encomendasMoradorRetiradasProvider);
  invalidatePortariaEncomendaCaches(ref);
}