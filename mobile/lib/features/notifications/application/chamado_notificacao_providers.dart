import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/security/jwt_payload.dart';
import '../../auth/application/auth_session_notifier.dart';
import '../../chamados/data/chamado_models.dart';
import '../../chamados/data/chamado_repository.dart';
import '../../chamados/presentation/chamado_pendencias_util.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/chamado_notificacao_visualizada_store.dart';

final chamadoNotificacoesVistasProvider =
    NotifierProvider<ChamadoNotificacoesVistasNotifier, Map<int, String>>(
  ChamadoNotificacoesVistasNotifier.new,
);

class ChamadoNotificacoesVistasNotifier extends Notifier<Map<int, String>> {
  @override
  Map<int, String> build() {
    ref.watch(authSessionProvider);
    ref.watch(tenantContextGenerationProvider);
    return _carregar();
  }

  Map<int, String> _carregar() {
    final ctx = _contexto();
    if (ctx == null) return const {};
    return ref.read(chamadoNotificacaoVisualizadaStoreProvider).readVistas(
          idPessoa: ctx.$1,
          idCondominio: ctx.$2,
        );
  }

  (int, int)? _contexto() {
    final auth = ref.read(authSessionProvider);
    if (!auth.isAuthenticated) return null;
    final token = auth.token;
    if (token == null || token.isEmpty) return null;
    final claims = JwtPayload.fromToken(token);
    final idPessoa = claims?.idPessoa;
    final idCondominio = auth.idCondominio;
    if (idPessoa == null || idCondominio == null) return null;
    return (idPessoa, idCondominio);
  }

  Future<void> marcarVisto(ChamadoResumo item) async {
    final ctx = _contexto();
    if (ctx == null) return;
    await ref.read(chamadoNotificacaoVisualizadaStoreProvider).marcarVisto(
          idPessoa: ctx.$1,
          idCondominio: ctx.$2,
          idChamado: item.idChamado,
          dataHoraUltimaMovimentacao: item.dataHoraUltimaMovimentacao,
        );
    state = {
      ...state,
      item.idChamado:
          item.dataHoraUltimaMovimentacao.toUtc().toIso8601String(),
    };
  }

  Future<void> marcarTodos(Iterable<ChamadoResumo> itens) async {
    final ctx = _contexto();
    if (ctx == null) return;
    await ref.read(chamadoNotificacaoVisualizadaStoreProvider).marcarTodos(
          idPessoa: ctx.$1,
          idCondominio: ctx.$2,
          itens: itens.map(
            (c) => (
              idChamado: c.idChamado,
              dataHoraUltimaMovimentacao: c.dataHoraUltimaMovimentacao,
            ),
          ),
        );
    state = _carregar();
  }
}

/// Meus + Acompanhando para badge e central (primeira página).
final chamadoMoradorNotificacoesListaProvider =
    FutureProvider<List<ChamadoResumo>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  final repo = ref.read(chamadoRepositoryProvider);
  final meus = await repo.listarMeus(page: 1, pageSize: 50);
  final seguindo = await repo.listarAcompanhando(page: 1, pageSize: 50);
  final porId = <int, ChamadoResumo>{};
  for (final c in meus.items) {
    porId[c.idChamado] = c;
  }
  for (final c in seguindo.items) {
    porId[c.idChamado] = c;
  }
  return porId.values.toList(growable: false);
});

final chamadoMoradorPendenciasEfetivasProvider =
    FutureProvider<List<ChamadoResumo>>((ref) async {
  final lista =
      await ref.watch(chamadoMoradorNotificacoesListaProvider.future);
  return lista.where(chamadoEhPendenciaEfetiva).toList(growable: false);
});

final chamadoMoradorPendenciasCountProvider = Provider<int>((ref) {
  final lista =
      ref.watch(chamadoMoradorPendenciasEfetivasProvider).valueOrNull ??
          const [];
  return lista.length;
});

final homeNotificationChamadosContributionProvider = Provider<int>((ref) {
  final lista =
      ref.watch(chamadoMoradorNotificacoesListaProvider).valueOrNull ?? const [];
  final vistas = ref.watch(chamadoNotificacoesVistasProvider);
  return lista
      .where((c) => chamadoTemAtualizacaoNaoLida(
            dataHoraUltimaMovimentacao: c.dataHoraUltimaMovimentacao,
            vistas: vistas,
            idChamado: c.idChamado,
          ))
      .length;
});