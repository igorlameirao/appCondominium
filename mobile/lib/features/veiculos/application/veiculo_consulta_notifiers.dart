import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../units/application/selected_unit_notifier.dart';
import '../data/veiculo_date_util.dart';
import '../data/veiculo_models.dart';
import '../data/veiculo_repository.dart';

const kVeiculoPageSize = 20;

/// Incrementado após entrada, saída ou cancelamento para sincronizar consultas.
final veiculoConsultaEpochProvider = StateProvider<int>((ref) => 0);

void marcarAlteracaoConsultaVeicular(WidgetRef ref) {
  ref.read(veiculoConsultaEpochProvider.notifier).state++;
}

class PortariaPresentesFiltros {
  const PortariaPresentesFiltros({
    this.placa,
    this.idUnidade,
    this.finalidadeEntrada,
    this.entradaDe,
    this.entradaAte,
  });

  final String? placa;
  final int? idUnidade;
  final int? finalidadeEntrada;
  final DateTime? entradaDe;
  final DateTime? entradaAte;
}

class VeiculoListaConsultaState<T> {
  const VeiculoListaConsultaState({
    this.filtrosPresentes = const PortariaPresentesFiltros(),
    this.filtrosHistorico = const PortariaHistoricoFiltros(),
    this.filtrosMorador = const MoradorHistoricoFiltros(),
    this.page = 1,
    this.pageSize = kVeiculoPageSize,
    this.itens = const [],
    this.totalCount = 0,
    this.carregando = false,
    this.erro,
    this.pronto = false,
  });

  final PortariaPresentesFiltros filtrosPresentes;
  final PortariaHistoricoFiltros filtrosHistorico;
  final MoradorHistoricoFiltros filtrosMorador;
  final int page;
  final int pageSize;
  final List<T> itens;
  final int totalCount;
  final bool carregando;
  final String? erro;
  final bool pronto;

  int get totalPages => pageSize > 0 ? (totalCount / pageSize).ceil() : 0;

  bool get hasPreviousPage => page > 1;

  bool get hasNextPage => page < totalPages;
}

class PortariaHistoricoFiltros {
  const PortariaHistoricoFiltros({
    this.placa,
    this.idUnidade,
    this.saidaDe,
    this.saidaAte,
    this.entradaDe,
    this.entradaAte,
    this.finalidadeEntrada,
    this.tipoMovimentacao,
  });

  final String? placa;
  final int? idUnidade;
  final DateTime? saidaDe;
  final DateTime? saidaAte;
  final DateTime? entradaDe;
  final DateTime? entradaAte;
  final int? finalidadeEntrada;
  final String? tipoMovimentacao;
}

class MoradorHistoricoFiltros {
  const MoradorHistoricoFiltros({
    this.placa,
    this.entradaDe,
    this.entradaAte,
    this.saidaDe,
    this.saidaAte,
  });

  final String? placa;
  final DateTime? entradaDe;
  final DateTime? entradaAte;
  final DateTime? saidaDe;
  final DateTime? saidaAte;
}

class PortariaPresentesListaNotifier
    extends Notifier<VeiculoListaConsultaState<PresentePortaria>> {
  int _epochAplicado = 0;
  Future<void>? _consultaEmCurso;

  @override
  VeiculoListaConsultaState<PresentePortaria> build() {
    ref.watch(tenantContextGenerationProvider);
    _epochAplicado = ref.read(veiculoConsultaEpochProvider);
    Future.microtask(recarregar);
    return const VeiculoListaConsultaState(carregando: true);
  }

  Future<void> sincronizarSeNecessario(int epoch) async {
    if (epoch == _epochAplicado) return;
    await recarregar();
  }

  Future<void> recarregar() {
    final emCurso = _consultaEmCurso;
    if (emCurso != null) return emCurso;
    final futuro = _recarregarInterno();
    _consultaEmCurso = futuro;
    return futuro.whenComplete(() {
      if (identical(_consultaEmCurso, futuro)) _consultaEmCurso = null;
    });
  }

  Future<void> _recarregarInterno() async {
    state = VeiculoListaConsultaState(
      filtrosPresentes: state.filtrosPresentes,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregando: true,
      pronto: state.pronto,
    );
    await _carregar(state.pronto && state.page > 0 ? state.page : 1);
  }

  Future<void> aplicarFiltros(PortariaPresentesFiltros filtros) async {
    state = VeiculoListaConsultaState(
      filtrosPresentes: filtros,
      pageSize: state.pageSize,
      carregando: true,
    );
    await _carregar(1);
  }

  Future<void> irPagina(int page) async {
    if (state.carregando) return;
    state = VeiculoListaConsultaState(
      filtrosPresentes: state.filtrosPresentes,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregando: true,
      pronto: state.pronto,
    );
    await _carregar(page);
  }

  Future<void> _carregar(int page) async {
    try {
      final f = state.filtrosPresentes;
      final repo = ref.read(veiculoPortariaRepositoryProvider);
      final r = await repo.consultarPresentes(
        page: page,
        pageSize: state.pageSize,
        placa: f.placa,
        idUnidade: f.idUnidade,
        finalidadeEntrada: f.finalidadeEntrada,
        entradaDe: f.entradaDe,
        entradaAte: f.entradaAte,
      );
      state = VeiculoListaConsultaState(
        filtrosPresentes: f,
        page: page,
        pageSize: state.pageSize,
        itens: r.items,
        totalCount: r.totalCount,
        pronto: true,
      );
      _epochAplicado = ref.read(veiculoConsultaEpochProvider);
    } catch (_) {
      state = VeiculoListaConsultaState(
        filtrosPresentes: state.filtrosPresentes,
        page: state.page,
        pageSize: state.pageSize,
        itens: const [],
        totalCount: 0,
        erro: 'Não foi possível carregar os veículos presentes.',
        pronto: true,
      );
    }
  }
}

final portariaPresentesListaNotifierProvider = NotifierProvider<
    PortariaPresentesListaNotifier,
    VeiculoListaConsultaState<PresentePortaria>>(PortariaPresentesListaNotifier.new);

class PortariaHistoricoListaNotifier
    extends Notifier<VeiculoListaConsultaState<VeiculoHistoricoResumo>> {
  int _epochAplicado = 0;
  Future<void>? _consultaEmCurso;

  @override
  VeiculoListaConsultaState<VeiculoHistoricoResumo> build() {
    ref.watch(tenantContextGenerationProvider);
    _epochAplicado = ref.read(veiculoConsultaEpochProvider);
    final hoje = hojeDiaLocal();
    final filtros = PortariaHistoricoFiltros(saidaDe: hoje, saidaAte: hoje);
    Future.microtask(() => aplicarFiltros(filtros));
    return VeiculoListaConsultaState(
      filtrosHistorico: filtros,
      carregando: true,
    );
  }

  Future<void> sincronizarSeNecessario(int epoch) async {
    if (epoch == _epochAplicado) return;
    await recarregar();
  }

  Future<void> recarregar() {
    final emCurso = _consultaEmCurso;
    if (emCurso != null) return emCurso;
    final futuro = _recarregarInterno();
    _consultaEmCurso = futuro;
    return futuro.whenComplete(() {
      if (identical(_consultaEmCurso, futuro)) _consultaEmCurso = null;
    });
  }

  Future<void> _recarregarInterno() async {
    state = VeiculoListaConsultaState(
      filtrosHistorico: state.filtrosHistorico,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregando: true,
      pronto: state.pronto,
    );
    await _carregar(state.page > 0 ? state.page : 1);
  }

  Future<void> aplicarFiltros(PortariaHistoricoFiltros filtros) async {
    state = VeiculoListaConsultaState(
      filtrosHistorico: filtros,
      pageSize: state.pageSize,
      carregando: true,
    );
    await _carregar(1);
  }

  Future<void> limparPeriodoSaida() async {
    final f = state.filtrosHistorico;
    await aplicarFiltros(
      PortariaHistoricoFiltros(
        placa: f.placa,
        idUnidade: f.idUnidade,
        entradaDe: f.entradaDe,
        entradaAte: f.entradaAte,
        finalidadeEntrada: f.finalidadeEntrada,
        tipoMovimentacao: f.tipoMovimentacao,
      ),
    );
  }

  Future<void> irPagina(int page) async {
    if (state.carregando) return;
    state = VeiculoListaConsultaState(
      filtrosHistorico: state.filtrosHistorico,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregando: true,
      pronto: state.pronto,
    );
    await _carregar(page);
  }

  Future<void> _carregar(int page) async {
    try {
      final f = state.filtrosHistorico;
      final repo = ref.read(veiculoPortariaRepositoryProvider);
      final r = await repo.listarHistorico(
        page: page,
        pageSize: state.pageSize,
        placa: f.placa,
        idUnidade: f.idUnidade,
        saidaDe: f.saidaDe,
        saidaAte: f.saidaAte,
        entradaDe: f.entradaDe,
        entradaAte: f.entradaAte,
        finalidadeEntrada: f.finalidadeEntrada,
        tipoMovimentacao: f.tipoMovimentacao,
      );
      state = VeiculoListaConsultaState(
        filtrosHistorico: f,
        page: page,
        pageSize: state.pageSize,
        itens: r.items,
        totalCount: r.totalCount,
        pronto: true,
      );
      _epochAplicado = ref.read(veiculoConsultaEpochProvider);
    } catch (_) {
      state = VeiculoListaConsultaState(
        filtrosHistorico: state.filtrosHistorico,
        page: state.page,
        pageSize: state.pageSize,
        itens: const [],
        totalCount: 0,
        erro: 'Não foi possível carregar as movimentações.',
        pronto: true,
      );
    }
  }
}

final portariaHistoricoListaNotifierProvider = NotifierProvider<
    PortariaHistoricoListaNotifier,
    VeiculoListaConsultaState<VeiculoHistoricoResumo>>(
  PortariaHistoricoListaNotifier.new,
);

class MoradorHistoricoListaNotifier
    extends Notifier<VeiculoListaConsultaState<VeiculoHistoricoResumo>> {
  @override
  VeiculoListaConsultaState<VeiculoHistoricoResumo> build() {
    ref.watch(tenantContextGenerationProvider);
    ref.watch(selectedUnitProvider);
    Future.microtask(recarregar);
    return const VeiculoListaConsultaState(carregando: true);
  }

  Future<void> recarregar() async {
    final unit = ref.read(selectedUnitProvider).selected;
    if (unit?.idUnidade == null) {
      state = const VeiculoListaConsultaState(
        erro: 'Selecione uma unidade vinculada.',
        pronto: true,
      );
      return;
    }
    state = VeiculoListaConsultaState(
      filtrosMorador: state.filtrosMorador,
      pageSize: state.pageSize,
      carregando: true,
      pronto: state.pronto,
    );
    await _carregar(state.page > 0 ? state.page : 1);
  }

  Future<void> aplicarFiltros(MoradorHistoricoFiltros filtros) async {
    state = VeiculoListaConsultaState(
      filtrosMorador: filtros,
      pageSize: state.pageSize,
      carregando: true,
    );
    await _carregar(1);
  }

  Future<void> irPagina(int page) async {
    if (state.carregando) return;
    state = VeiculoListaConsultaState(
      filtrosMorador: state.filtrosMorador,
      page: state.page,
      pageSize: state.pageSize,
      itens: state.itens,
      totalCount: state.totalCount,
      carregando: true,
      pronto: state.pronto,
    );
    await _carregar(page);
  }

  Future<void> _carregar(int page) async {
    final unit = ref.read(selectedUnitProvider).selected;
    final idUnidade = unit?.idUnidade;
    if (idUnidade == null) {
      state = const VeiculoListaConsultaState(
        erro: 'Selecione uma unidade vinculada.',
        pronto: true,
      );
      return;
    }
    try {
      final f = state.filtrosMorador;
      final repo = ref.read(veiculoMoradorRepositoryProvider);
      final r = await repo.listarMovimentacoes(
        idUnidade: idUnidade,
        page: page,
        pageSize: state.pageSize,
        placa: f.placa,
        entradaDe: f.entradaDe,
        entradaAte: f.entradaAte,
        saidaDe: f.saidaDe,
        saidaAte: f.saidaAte,
      );
      state = VeiculoListaConsultaState(
        filtrosMorador: f,
        page: page,
        pageSize: state.pageSize,
        itens: r.items,
        totalCount: r.totalCount,
        pronto: true,
      );
    } catch (_) {
      state = VeiculoListaConsultaState(
        filtrosMorador: state.filtrosMorador,
        page: state.page,
        pageSize: state.pageSize,
        itens: const [],
        totalCount: 0,
        erro: 'Não foi possível carregar o histórico.',
        pronto: true,
      );
    }
  }
}

final moradorHistoricoListaNotifierProvider = NotifierProvider<
    MoradorHistoricoListaNotifier,
    VeiculoListaConsultaState<VeiculoHistoricoResumo>>(
  MoradorHistoricoListaNotifier.new,
);