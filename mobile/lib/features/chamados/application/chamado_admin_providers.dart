import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../units/application/selected_unit_notifier.dart';
import '../data/chamado_models.dart';
import '../data/chamado_repository.dart';

final chamadoCategoriasAdminProvider =
    FutureProvider<List<CategoriaChamadoItem>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(chamadoRepositoryProvider).listarCategoriasAdmin();
});

final chamadoOpcoesVisibilidadeAdminProvider =
    FutureProvider.family<ChamadoOpcoesVisibilidade, int>((ref, idVinculo) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(chamadoRepositoryProvider).opcoesVisibilidadeAdmin(idVinculo);
});

final chamadoDetalheAdminProvider =
    FutureProvider.family<ChamadoDetalhe, int>((ref, idChamado) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(chamadoRepositoryProvider).obterAdmin(idChamado);
});

class ChamadoAdminListaFiltros {
  const ChamadoAdminListaFiltros({
    this.situacao,
    this.protocolo,
    this.reaberturaPendente,
  });

  final int? situacao;
  final String? protocolo;
  final bool? reaberturaPendente;

  ChamadoAdminListaFiltros copyWith({
    int? situacao,
    String? protocolo,
    bool? reaberturaPendente,
    bool clearSituacao = false,
    bool clearProtocolo = false,
    bool clearReabertura = false,
  }) {
    return ChamadoAdminListaFiltros(
      situacao: clearSituacao ? null : (situacao ?? this.situacao),
      protocolo: clearProtocolo ? null : (protocolo ?? this.protocolo),
      reaberturaPendente: clearReabertura
          ? null
          : (reaberturaPendente ?? this.reaberturaPendente),
    );
  }
}

class ChamadoAdminListaState {
  const ChamadoAdminListaState({
    this.filtros = const ChamadoAdminListaFiltros(),
    this.page = 1,
    this.pageSize = 20,
    this.itens = const [],
    this.totalCount = 0,
    this.carregando = false,
    this.carregandoMais = false,
    this.erro,
  });

  final ChamadoAdminListaFiltros filtros;
  final int page;
  final int pageSize;
  final List<ChamadoResumo> itens;
  final int totalCount;
  final bool carregando;
  final bool carregandoMais;
  final String? erro;

  bool get temMais => itens.length < totalCount;
}

class ChamadoAdminListaNotifier extends Notifier<ChamadoAdminListaState> {
  @override
  ChamadoAdminListaState build() {
    ref.watch(tenantContextGenerationProvider);
    Future.microtask(recarregar);
    return const ChamadoAdminListaState(carregando: true);
  }

  void aplicarFiltros(ChamadoAdminListaFiltros filtros) {
    state = ChamadoAdminListaState(
      filtros: filtros,
      carregando: true,
    );
    recarregar();
  }

  Future<void> recarregar() async {
    state = ChamadoAdminListaState(
      filtros: state.filtros,
      page: 1,
      pageSize: state.pageSize,
      carregando: true,
    );
    await _carregar(1, append: false);
  }

  Future<void> carregarMais() async {
    if (state.carregando || state.carregandoMais || !state.temMais) return;
    state = ChamadoAdminListaState(
      filtros: state.filtros,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregandoMais: true,
    );
    await _carregar(state.page + 1, append: true);
  }

  Future<void> _carregar(int page, {required bool append}) async {
    try {
      final f = state.filtros;
      final resultado = await ref.read(chamadoRepositoryProvider).listarAdmin(
            ChamadoFiltroAdmin(
              page: page,
              pageSize: state.pageSize,
              situacao: f.situacao,
              protocolo: f.protocolo,
              reaberturaPendente: f.reaberturaPendente,
            ),
          );
      state = ChamadoAdminListaState(
        filtros: state.filtros,
        page: page,
        pageSize: state.pageSize,
        itens: append ? [...state.itens, ...resultado.items] : resultado.items,
        totalCount: resultado.totalCount,
      );
    } catch (_) {
      state = ChamadoAdminListaState(
        filtros: state.filtros,
        page: state.page,
        pageSize: state.pageSize,
        itens: append ? state.itens : const [],
        totalCount: state.totalCount,
        erro: 'Não foi possível carregar os chamados.',
      );
    }
  }
}

final chamadoAdminListaProvider =
    NotifierProvider<ChamadoAdminListaNotifier, ChamadoAdminListaState>(
  ChamadoAdminListaNotifier.new,
);