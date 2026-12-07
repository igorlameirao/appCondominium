import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/chamado_models.dart';
import 'chamado_admin_providers.dart';
import 'chamado_morador_providers.dart';

/// Recarrega o detalhe do morador e invalida listagens relacionadas (aguarda o GET).
Future<ChamadoDetalhe> refreshChamadoDetalheMorador(WidgetRef ref, int idChamado) {
  ref.invalidate(chamadoListaMeusProvider);
  ref.invalidate(chamadoListaPublicosProvider);
  ref.invalidate(chamadoListaAcompanhandoProvider);
  return ref.refresh(chamadoDetalheMoradorProvider(idChamado).future);
}

/// Recarrega o detalhe administrativo e invalida a listagem (aguarda o GET).
Future<ChamadoDetalhe> refreshChamadoDetalheAdmin(WidgetRef ref, int idChamado) {
  ref.invalidate(chamadoAdminListaProvider);
  return ref.refresh(chamadoDetalheAdminProvider(idChamado).future);
}