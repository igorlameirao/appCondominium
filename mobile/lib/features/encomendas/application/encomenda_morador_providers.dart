import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/auth_session_notifier.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/encomenda_models.dart';
import '../data/encomenda_repository.dart';
import 'encomenda_pendentes_util.dart';

final encomendaDetalheProvider = FutureProvider.family<GuardaEncomendaDetalhe, int>(
  (ref, id) {
    ref.watch(tenantContextGenerationProvider);
    return ref.watch(encomendaRepositoryProvider).obterDetalheMorador(id);
  },
);

final encomendasMoradorContagensProvider =
    FutureProvider<MoradorEncomendaContagens>((ref) async {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) {
    return const MoradorEncomendaContagens(pendentes: 0, retiradas: 0);
  }

  ref.watch(tenantContextGenerationProvider);

  return ref.read(encomendaRepositoryProvider).obterContagensMorador();
});

EncomendaResumoContagens contagensResumoMoradorDe(List<GuardaEncomendaResumo> lista) {
  var pendentes = 0;
  var retiradas = 0;
  var canceladas = 0;
  for (final item in lista) {
    final s = item.situacao;
    if (SituacaoEncomendaCodigos.ehPendente(s)) {
      pendentes++;
    } else if (SituacaoEncomendaCodigos.ehRetirado(s)) {
      retiradas++;
    } else if (SituacaoEncomendaCodigos.ehCancelada(s)) {
      canceladas++;
    }
  }
  return EncomendaResumoContagens(
    pendentes: pendentes,
    retiradas: retiradas,
    canceladas: canceladas,
  );
}

/// Lista de encomendas aguardando retirada (carregada ao abrir a aba Pendentes).
final encomendasMoradorPendentesProvider =
    FutureProvider<List<GuardaEncomendaResumo>>((ref) async {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated) return const [];

  ref.watch(tenantContextGenerationProvider);

  final lista = await ref.read(encomendaRepositoryProvider).listarMorador(
        situacao: SituacaoEncomendaCodigos.pendente,
      );
  return filtrarOrdenarPendentesMorador(lista);
});

final encomendasPendentesCountProvider = Provider<int>((ref) {
  final async = ref.watch(encomendasMoradorContagensProvider);
  return async.maybeWhen(
    data: (c) => c.pendentes,
    orElse: () => ref.watch(encomendasMoradorPendentesProvider).maybeWhen(
          data: (lista) => lista.length,
          orElse: () => 0,
        ),
  );
});