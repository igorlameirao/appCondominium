import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/security/jwt_payload.dart';
import '../../auth/application/auth_session_notifier.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/encomenda_notificacao_visualizada_store.dart';

final encomendaNotificacoesVisualizadasProvider =
    NotifierProvider<EncomendaNotificacoesVisualizadasNotifier, Set<int>>(
  EncomendaNotificacoesVisualizadasNotifier.new,
);

class EncomendaNotificacoesVisualizadasNotifier extends Notifier<Set<int>> {
  @override
  Set<int> build() {
    ref.watch(authSessionProvider);
    ref.watch(tenantContextGenerationProvider);
    return _carregarDoStorage();
  }

  Set<int> _carregarDoStorage() {
    final ctx = _contextoAtual();
    if (ctx == null) return const {};
    final store = ref.read(encomendaNotificacaoVisualizadaStoreProvider);
    return store.readVisualizadas(
      idPessoa: ctx.$1,
      idCondominio: ctx.$2,
    );
  }

  (int, int)? _contextoAtual() {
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

  Future<void> marcarVisualizada(int idGuardaEncomenda) async {
    final ctx = _contextoAtual();
    if (ctx == null) return;
    if (state.contains(idGuardaEncomenda)) return;
    final store = ref.read(encomendaNotificacaoVisualizadaStoreProvider);
    await store.marcarVisualizada(
      idPessoa: ctx.$1,
      idCondominio: ctx.$2,
      idGuardaEncomenda: idGuardaEncomenda,
    );
    state = {...state, idGuardaEncomenda};
  }

  Future<void> marcarTodas(Iterable<int> idsGuardaEncomenda) async {
    final ctx = _contextoAtual();
    if (ctx == null) return;
    final store = ref.read(encomendaNotificacaoVisualizadaStoreProvider);
    await store.marcarTodas(
      idPessoa: ctx.$1,
      idCondominio: ctx.$2,
      idsGuardaEncomenda: idsGuardaEncomenda,
    );
    state = store.readVisualizadas(
      idPessoa: ctx.$1,
      idCondominio: ctx.$2,
    );
  }
}