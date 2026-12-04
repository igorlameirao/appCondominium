import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/auth_session_notifier.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/encomenda_models.dart';
import '../data/encomenda_repository.dart';
import 'encomenda_periodo_retirada.dart';

class EncomendasMoradorRetiradasFiltro {
  const EncomendasMoradorRetiradasFiltro({
    this.preset = PeriodoRetiradaPreset.ultimos30Dias,
    this.personalizadoInicio,
    this.personalizadoFim,
    this.transportadora,
    this.codigoEncomenda,
    this.page = 1,
    this.pageSize = 20,
  });

  final PeriodoRetiradaPreset preset;
  final DateTime? personalizadoInicio;
  final DateTime? personalizadoFim;
  final String? transportadora;
  final String? codigoEncomenda;
  final int page;
  final int pageSize;

  IntervaloPeriodoRetirada get intervalo => calcularIntervaloRetirada(
        preset: preset,
        personalizadoInicioLocal: personalizadoInicio,
        personalizadoFimLocal: personalizadoFim,
      );

  EncomendasMoradorRetiradasFiltro copyWith({
    PeriodoRetiradaPreset? preset,
    DateTime? personalizadoInicio,
    DateTime? personalizadoFim,
    String? transportadora,
    bool limparTransportadora = false,
    String? codigoEncomenda,
    bool limparCodigo = false,
    int? page,
    int? pageSize,
  }) {
    return EncomendasMoradorRetiradasFiltro(
      preset: preset ?? this.preset,
      personalizadoInicio: personalizadoInicio ?? this.personalizadoInicio,
      personalizadoFim: personalizadoFim ?? this.personalizadoFim,
      transportadora: limparTransportadora ? null : (transportadora ?? this.transportadora),
      codigoEncomenda: limparCodigo ? null : (codigoEncomenda ?? this.codigoEncomenda),
      page: page ?? this.page,
      pageSize: pageSize ?? this.pageSize,
    );
  }
}

class EncomendasMoradorRetiradasState {
  const EncomendasMoradorRetiradasState({
    this.iniciado = false,
    this.filtro = const EncomendasMoradorRetiradasFiltro(),
    this.listagem = const AsyncData(MoradorEncomendaListaPaginada.vazio),
  });

  final bool iniciado;
  final EncomendasMoradorRetiradasFiltro filtro;
  final AsyncValue<MoradorEncomendaListaPaginada> listagem;

  EncomendasMoradorRetiradasState copyWith({
    bool? iniciado,
    EncomendasMoradorRetiradasFiltro? filtro,
    AsyncValue<MoradorEncomendaListaPaginada>? listagem,
  }) {
    return EncomendasMoradorRetiradasState(
      iniciado: iniciado ?? this.iniciado,
      filtro: filtro ?? this.filtro,
      listagem: listagem ?? this.listagem,
    );
  }
}

class EncomendasMoradorRetiradasNotifier extends Notifier<EncomendasMoradorRetiradasState> {
  Future<void>? _emVoo;

  @override
  EncomendasMoradorRetiradasState build() {
    ref.watch(tenantContextGenerationProvider);
    return const EncomendasMoradorRetiradasState();
  }

  Future<void> carregarInicial() async {
    if (state.iniciado) return;
    state = state.copyWith(iniciado: true);
    await _recarregar();
  }

  Future<void> _recarregar() async {
    final auth = ref.read(authSessionProvider);
    if (!auth.isAuthenticated) return;

    if (_emVoo != null) {
      await _emVoo;
      return;
    }

    final filtro = state.filtro;
    state = state.copyWith(listagem: const AsyncLoading());

    await _buscar(filtro);
  }

  Future<void> _buscar(EncomendasMoradorRetiradasFiltro filtro) async {
    _emVoo = () async {
      try {
        final intervalo = filtro.intervalo;
        final repo = ref.read(encomendaRepositoryProvider);
        final resultado = await repo.listarMoradorPaginado(
          situacao: SituacaoEncomendaCodigos.retirado,
          page: filtro.page,
          pageSize: filtro.pageSize,
          retiradaDe: intervalo.inicioUtc,
          retiradaAte: intervalo.fimUtc,
          transportadora: _vazioParaNull(filtro.transportadora),
          codigoEncomenda: _vazioParaNull(filtro.codigoEncomenda),
        );
        state = state.copyWith(listagem: AsyncData(resultado));
      } catch (e, st) {
        state = state.copyWith(listagem: AsyncError(e, st));
      }
    }();
    await _emVoo;
  }

  String? _vazioParaNull(String? valor) {
    final t = valor?.trim();
    if (t == null || t.isEmpty) return null;
    return t;
  }

  Future<void> definirPreset(PeriodoRetiradaPreset preset) async {
    state = state.copyWith(
      filtro: state.filtro.copyWith(preset: preset, page: 1),
      iniciado: true,
    );
    await _recarregar();
  }

  Future<void> definirPeriodoPersonalizado(DateTime inicio, DateTime fim) async {
    state = state.copyWith(
      filtro: state.filtro.copyWith(
        preset: PeriodoRetiradaPreset.personalizado,
        personalizadoInicio: inicio,
        personalizadoFim: fim,
        page: 1,
      ),
      iniciado: true,
    );
    await _recarregar();
  }

  Future<void> aplicarFiltrosAvancados({
    String? transportadora,
    String? codigoEncomenda,
  }) async {
    final t = _vazioParaNull(transportadora);
    final c = _vazioParaNull(codigoEncomenda);
    state = state.copyWith(
      filtro: state.filtro.copyWith(
        transportadora: t,
        limparTransportadora: t == null,
        codigoEncomenda: c,
        limparCodigo: c == null,
        page: 1,
      ),
      iniciado: true,
    );
    await _recarregar();
  }

  Future<void> definirPagina(int page) async {
    if (page < 1 || page == state.filtro.page) return;
    state = state.copyWith(filtro: state.filtro.copyWith(page: page));
    await _recarregar();
  }

  Future<void> definirItensPorPagina(int pageSize) async {
    if (![10, 20, 50].contains(pageSize) || pageSize == state.filtro.pageSize) return;
    state = state.copyWith(
      filtro: state.filtro.copyWith(pageSize: pageSize, page: 1),
    );
    await _recarregar();
  }

  Future<void> abrirPeriodoParaRetirada(DateTime dataHoraRetirada) async {
    final intervalo = intervaloDiaLocalDaRetirada(dataHoraRetirada);
    state = state.copyWith(
      filtro: EncomendasMoradorRetiradasFiltro(
        preset: PeriodoRetiradaPreset.personalizado,
        personalizadoInicio: intervalo.rotuloInicioLocal,
        personalizadoFim: intervalo.rotuloFimLocal,
        page: 1,
        pageSize: state.filtro.pageSize,
      ),
      iniciado: true,
    );
    await _recarregar();
  }
}

final encomendasMoradorRetiradasProvider =
    NotifierProvider<EncomendasMoradorRetiradasNotifier, EncomendasMoradorRetiradasState>(
  EncomendasMoradorRetiradasNotifier.new,
);