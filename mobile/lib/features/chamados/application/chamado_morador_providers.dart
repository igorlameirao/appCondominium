import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/paged_result.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/chamado_models.dart';
import '../data/chamado_repository.dart';

enum ChamadoListaAba { meus, publicos, acompanhando }

final chamadoIdVinculoAutorProvider = Provider<int?>((ref) {
  return ref.watch(selectedUnitProvider).selected?.idVinculo;
});

final chamadoCategoriasMoradorProvider =
    FutureProvider<List<CategoriaChamadoItem>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(chamadoRepositoryProvider).listarCategoriasMorador();
});

final chamadoDetalheMoradorProvider =
    FutureProvider.family<ChamadoDetalhe, int>((ref, idChamado) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(chamadoRepositoryProvider).obterMorador(idChamado);
});

final chamadoOpcoesVisibilidadeMoradorProvider =
    FutureProvider.family<ChamadoOpcoesVisibilidade, int>((ref, idVinculo) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(chamadoRepositoryProvider).opcoesVisibilidadeMorador(idVinculo);
});

class ChamadoMoradorListaState {
  const ChamadoMoradorListaState({
    required this.aba,
    this.page = 1,
    this.pageSize = 20,
    this.itens = const [],
    this.totalCount = 0,
    this.carregando = false,
    this.carregandoMais = false,
    this.erro,
  });

  final ChamadoListaAba aba;
  final int page;
  final int pageSize;
  final List<ChamadoResumo> itens;
  final int totalCount;
  final bool carregando;
  final bool carregandoMais;
  final String? erro;

  bool get temMais => itens.length < totalCount;
}

class ChamadoMoradorListaNotifier extends Notifier<ChamadoMoradorListaState> {
  ChamadoMoradorListaNotifier(this._abaInicial);

  final ChamadoListaAba _abaInicial;

  @override
  ChamadoMoradorListaState build() {
  ref.watch(tenantContextGenerationProvider);
    Future.microtask(recarregar);
    return ChamadoMoradorListaState(aba: _abaInicial, carregando: true);
  }

  Future<void> recarregar() async {
    state = ChamadoMoradorListaState(
      aba: state.aba,
      page: 1,
      pageSize: state.pageSize,
      itens: const [],
      totalCount: 0,
      carregando: true,
    );
    await _carregarPagina(1, append: false);
  }

  Future<void> carregarMais() async {
    if (state.carregando || state.carregandoMais || !state.temMais) return;
    state = ChamadoMoradorListaState(
      aba: state.aba,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregandoMais: true,
    );
    await _carregarPagina(state.page + 1, append: true);
  }

  Future<void> _carregarPagina(int page, {required bool append}) async {
    try {
      final repo = ref.read(chamadoRepositoryProvider);
      final PagedResult<ChamadoResumo> resultado;
      switch (state.aba) {
        case ChamadoListaAba.meus:
          resultado = await repo.listarMeus(page: page, pageSize: state.pageSize);
        case ChamadoListaAba.publicos:
          final vinculo = ref.read(chamadoIdVinculoAutorProvider);
          if (vinculo == null) {
            state = ChamadoMoradorListaState(
              aba: state.aba,
              erro: 'Selecione uma unidade para ver chamados públicos.',
            );
            return;
          }
          resultado = await repo.listarPublicos(
            idVinculo: vinculo,
            page: page,
            pageSize: state.pageSize,
          );
        case ChamadoListaAba.acompanhando:
          resultado = await repo.listarAcompanhando(
            page: page,
            pageSize: state.pageSize,
          );
      }
      final novos = append
          ? [...state.itens, ...resultado.items]
          : resultado.items;
      state = ChamadoMoradorListaState(
        aba: state.aba,
        page: page,
        pageSize: state.pageSize,
        itens: novos,
        totalCount: resultado.totalCount,
      );
    } catch (e) {
      state = ChamadoMoradorListaState(
        aba: state.aba,
        page: state.page,
        pageSize: state.pageSize,
        itens: append ? state.itens : const [],
        totalCount: state.totalCount,
        erro: 'Não foi possível carregar os chamados.',
      );
    }
  }
}

final chamadoListaMeusProvider =
    NotifierProvider<ChamadoMoradorListaNotifier, ChamadoMoradorListaState>(
  () => ChamadoMoradorListaNotifier(ChamadoListaAba.meus),
);

final chamadoListaPublicosProvider =
    NotifierProvider<ChamadoMoradorListaNotifier, ChamadoMoradorListaState>(
  () => ChamadoMoradorListaNotifier(ChamadoListaAba.publicos),
);

final chamadoListaAcompanhandoProvider =
    NotifierProvider<ChamadoMoradorListaNotifier, ChamadoMoradorListaState>(
  () => ChamadoMoradorListaNotifier(ChamadoListaAba.acompanhando),
);