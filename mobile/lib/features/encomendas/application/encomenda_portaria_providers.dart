import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../lookup/data/cadastro_lookup_models.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../../lookup/data/cadastro_lookup_repository.dart';
import '../data/encomenda_models.dart';
import '../data/encomenda_portaria_models.dart';
import '../data/encomenda_portaria_repository.dart';

final portariaEncomendaContagensProvider =
    FutureProvider<PortariaEncomendaContagens>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(encomendaPortariaRepositoryProvider).obterContagens();
});

final portariaUnidadesLookupProvider =
    FutureProvider<List<UnidadeLookupItem>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  try {
    return await ref.read(cadastroLookupRepositoryProvider).listarUnidades();
  } catch (_) {
    return const [];
  }
});

final portariaLocaisArmazenamentoProvider =
    FutureProvider<List<LocalArmazenamentoItem>>((ref) async {
  ref.watch(tenantContextGenerationProvider);
  try {
    return await ref
        .read(cadastroLookupRepositoryProvider)
        .listarLocaisArmazenamento();
  } catch (_) {
    return const [];
  }
});

final portariaEncomendaDetalheProvider =
    FutureProvider.family<GuardaEncomendaDetalhe, int>((ref, id) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(encomendaPortariaRepositoryProvider).obterDetalhe(id);
});

final portariaEncomendaEventosProvider =
    FutureProvider.family<List<EncomendaEvento>, int>((ref, id) async {
  ref.watch(tenantContextGenerationProvider);
  return ref.read(encomendaPortariaRepositoryProvider).listarEventos(id);
});

final portariaMoradoresUnidadeProvider = FutureProvider.family<
    List<MoradorUnidadeLookup>, int>((ref, idUnidade) async {
  return ref
      .read(encomendaPortariaRepositoryProvider)
      .moradoresPorUnidade(idUnidade);
});

class PortariaListaFiltros {
  const PortariaListaFiltros({
    this.situacao,
    this.idUnidade,
    this.idVinculoDestinatario,
    this.codigo,
  });

  final int? situacao;
  final int? idUnidade;
  final int? idVinculoDestinatario;
  final String? codigo;

  PortariaListaFiltros copyWith({
    int? situacao,
    int? idUnidade,
    int? idVinculoDestinatario,
    String? codigo,
    bool clearSituacao = false,
    bool clearUnidade = false,
    bool clearDestinatario = false,
    bool clearCodigo = false,
  }) {
    return PortariaListaFiltros(
      situacao: clearSituacao ? null : (situacao ?? this.situacao),
      idUnidade: clearUnidade ? null : (idUnidade ?? this.idUnidade),
      idVinculoDestinatario: clearDestinatario
          ? null
          : (idVinculoDestinatario ?? this.idVinculoDestinatario),
      codigo: clearCodigo ? null : (codigo ?? this.codigo),
    );
  }
}

class PortariaListaState {
  const PortariaListaState({
    this.filtros = const PortariaListaFiltros(),
    this.page = 1,
    this.pageSize = 20,
    this.itens = const [],
    this.totalCount = 0,
    this.carregando = false,
    this.carregandoMais = false,
    this.erro,
  });

  final PortariaListaFiltros filtros;
  final int page;
  final int pageSize;
  final List<GuardaEncomendaResumo> itens;
  final int totalCount;
  final bool carregando;
  final bool carregandoMais;
  final String? erro;

  bool get temMais => itens.length < totalCount;
}

class PortariaListaNotifier extends Notifier<PortariaListaState> {
  @override
  PortariaListaState build() {
    ref.watch(tenantContextGenerationProvider);
    Future.microtask(recarregar);
    return const PortariaListaState(carregando: true);
  }

  Future<void> recarregar() async {
    state = PortariaListaState(
      filtros: state.filtros,
      pageSize: state.pageSize,
      carregando: true,
    );
    await _carregarPagina(1, append: false);
  }

  Future<void> carregarMais() async {
    if (state.carregando || state.carregandoMais || !state.temMais) return;
    state = PortariaListaState(
      filtros: state.filtros,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregandoMais: true,
    );
    await _carregarPagina(state.page + 1, append: true);
  }

  Future<void> aplicarFiltros(PortariaListaFiltros filtros) async {
    state = PortariaListaState(filtros: filtros, carregando: true);
    await _carregarPagina(1, append: false);
  }

  Future<void> _carregarPagina(int page, {required bool append}) async {
    try {
      final repo = ref.read(encomendaPortariaRepositoryProvider);
      final r = await repo.listarPaginado(
        page: page,
        pageSize: state.pageSize,
        situacao: state.filtros.situacao,
        idUnidade: state.filtros.idUnidade,
        idVinculoDestinatario: state.filtros.idVinculoDestinatario,
        codigo: state.filtros.codigo,
      );
      final itens = append ? [...state.itens, ...r.items] : r.items;
      state = PortariaListaState(
        filtros: state.filtros,
        page: page,
        pageSize: state.pageSize,
        itens: itens,
        totalCount: r.totalCount,
      );
    } catch (e) {
      state = PortariaListaState(
        filtros: state.filtros,
        page: state.page,
        pageSize: state.pageSize,
        itens: append ? state.itens : const [],
        totalCount: state.totalCount,
        erro: 'Não foi possível carregar as encomendas.',
      );
    }
  }
}

final portariaListaNotifierProvider =
    NotifierProvider<PortariaListaNotifier, PortariaListaState>(
  PortariaListaNotifier.new,
);

void invalidatePortariaEncomendaCachesWidget(WidgetRef ref) {
  ref.invalidate(portariaEncomendaContagensProvider);
  ref.invalidate(portariaUnidadesLookupProvider);
  ref.invalidate(portariaLocaisArmazenamentoProvider);
  ref.invalidate(portariaListaNotifierProvider);
}

void invalidatePortariaEncomendaCaches(Ref ref) {
  ref.invalidate(portariaEncomendaContagensProvider);
  ref.invalidate(portariaUnidadesLookupProvider);
  ref.invalidate(portariaLocaisArmazenamentoProvider);
  ref.invalidate(portariaListaNotifierProvider);
}