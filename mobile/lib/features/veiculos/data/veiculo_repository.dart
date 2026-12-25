import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_paths.dart';
import '../../../core/network/dio_provider.dart';
import '../../../core/network/paged_result.dart';
import 'veiculo_date_util.dart';
import 'veiculo_models.dart';

final veiculoMoradorRepositoryProvider = Provider<VeiculoMoradorRepository>((ref) {
  return VeiculoMoradorRepository(ref.watch(dioProvider));
});

final veiculoPortariaRepositoryProvider =
    Provider<VeiculoPortariaRepository>((ref) {
  return VeiculoPortariaRepository(ref.watch(dioProvider));
});

class VeiculoMoradorRepository {
  VeiculoMoradorRepository(this._dio);

  final Dio _dio;

  Future<List<VeiculoMoradorResumo>> listarVeiculos(int idUnidade) async {
    final resp = await _dio.get<List<dynamic>>(
      ApiPaths.moradorVeiculos,
      queryParameters: {'idUnidade': idUnidade},
    );
    return (resp.data ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(VeiculoMoradorResumo.fromJson)
        .toList();
  }

  Future<List<VagaMoradorResumo>> listarVagas(int idUnidade) async {
    final resp = await _dio.get<List<dynamic>>(
      ApiPaths.moradorVeiculosVagas,
      queryParameters: {'idUnidade': idUnidade},
    );
    return (resp.data ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(VagaMoradorResumo.fromJson)
        .toList();
  }

  Future<PagedResult<VeiculoHistoricoResumo>> listarMovimentacoes({
    required int idUnidade,
    int page = 1,
    int pageSize = 20,
    String? placa,
    DateTime? entradaDe,
    DateTime? entradaAte,
    DateTime? saidaDe,
    DateTime? saidaAte,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorVeiculosMovimentacoes,
      queryParameters: {
        'idUnidade': idUnidade,
        'page': page,
        'pageSize': pageSize,
        if (placa != null && placa.isNotEmpty) 'placa': placa,
        if (entradaDe != null) 'entradaDe': formatarDataQueryVeiculo(entradaDe),
        if (entradaAte != null) 'entradaAte': formatarDataQueryVeiculo(entradaAte),
        if (saidaDe != null) 'saidaDe': formatarDataQueryVeiculo(saidaDe),
        if (saidaAte != null) 'saidaAte': formatarDataQueryVeiculo(saidaAte),
      },
    );
    return PagedResult.fromJson(
      resp.data ?? const {},
      VeiculoHistoricoResumo.fromJson,
    );
  }
}

class VeiculoPortariaRepository {
  VeiculoPortariaRepository(this._dio);

  final Dio _dio;

  Future<VeiculoPainelPortaria> obterPainel() async {
    final resp = await _dio.get<Map<String, dynamic>>(ApiPaths.veiculoAcessoPainel);
    return VeiculoPainelPortaria.fromJson(resp.data ?? const {});
  }

  Future<List<PresentePortaria>> listarPresentes() async {
    final resp = await _dio.get<List<dynamic>>(ApiPaths.veiculoAcessoPresentes);
    return (resp.data ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(PresentePortaria.fromJson)
        .toList();
  }

  Future<PagedResult<PresentePortaria>> consultarPresentes({
    int page = 1,
    int pageSize = 20,
    String? placa,
    int? idUnidade,
    int? finalidadeEntrada,
    DateTime? entradaDe,
    DateTime? entradaAte,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.veiculoAcessoPresentesConsulta,
      queryParameters: {
        'page': page,
        'pageSize': pageSize,
        if (placa != null && placa.isNotEmpty) 'placa': placa,
        if (idUnidade != null) 'idUnidade': idUnidade,
        if (finalidadeEntrada != null) 'finalidadeEntrada': finalidadeEntrada,
        if (entradaDe != null) 'entradaDe': formatarDataQueryVeiculo(entradaDe),
        if (entradaAte != null) 'entradaAte': formatarDataQueryVeiculo(entradaAte),
      },
    );
    return PagedResult.fromJson(
      resp.data ?? const {},
      PresentePortaria.fromJson,
    );
  }

  Future<void> confirmarSaida(int idVeiculoMovimentacao) async {
    await _dio.post<void>(
      ApiPaths.veiculoAcessoSaida,
      data: {'idVeiculoMovimentacao': idVeiculoMovimentacao},
    );
  }

  Future<VeiculoAcessoPesquisaResult> pesquisarPlaca(String placa) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.veiculoAcessoPesquisa,
      queryParameters: {'placa': placa},
    );
    return VeiculoAcessoPesquisaResult.fromJson(resp.data ?? const {});
  }

  Future<VeiculoAcessoPesquisaResult> preChecarEntrada(
      VeiculoEntradaPayload payload) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.veiculoAcessoEntradaPrecheck,
      data: payload.toJson(),
    );
    return VeiculoAcessoPesquisaResult.fromJson(resp.data ?? const {});
  }

  Future<PresentePortaria> confirmarEntrada(VeiculoEntradaPayload payload) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.veiculoAcessoEntrada,
      data: payload.toJson(),
    );
    return PresentePortaria.fromJson(resp.data ?? const {});
  }

  Future<void> cancelarEntrada(
      int idVeiculoMovimentacao, String justificativa) async {
    await _dio.delete<void>(
      ApiPaths.veiculoAcessoCancelarEntrada(idVeiculoMovimentacao),
      data: {'justificativa': justificativa},
    );
  }

  Future<PagedResult<VeiculoHistoricoResumo>> listarHistorico({
    int page = 1,
    int pageSize = 20,
    String? placa,
    int? idUnidade,
    DateTime? saidaDe,
    DateTime? saidaAte,
    DateTime? entradaDe,
    DateTime? entradaAte,
    int? finalidadeEntrada,
    String? tipoMovimentacao,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.veiculoHistorico,
      queryParameters: {
        'page': page,
        'pageSize': pageSize,
        if (placa != null && placa.isNotEmpty) 'placa': placa,
        if (idUnidade != null) 'idUnidade': idUnidade,
        if (saidaDe != null) 'saidaDe': formatarDataQueryVeiculo(saidaDe),
        if (saidaAte != null) 'saidaAte': formatarDataQueryVeiculo(saidaAte),
        if (entradaDe != null) 'entradaDe': formatarDataQueryVeiculo(entradaDe),
        if (entradaAte != null) 'entradaAte': formatarDataQueryVeiculo(entradaAte),
        if (finalidadeEntrada != null) 'finalidadeEntrada': finalidadeEntrada,
        if (tipoMovimentacao != null && tipoMovimentacao.isNotEmpty)
          'tipoMovimentacao': tipoMovimentacao,
      },
    );
    return PagedResult.fromJson(
      resp.data ?? const {},
      VeiculoHistoricoResumo.fromJson,
    );
  }

  Future<void> cancelarSaida(
      int idVeiculoMovimentacao, String justificativa) async {
    await _dio.delete<void>(
      ApiPaths.veiculoHistoricoCancelarSaida(idVeiculoMovimentacao),
      data: {'justificativa': justificativa},
    );
  }

  Future<VeiculoHistoricoResumo> saidaAvulsa({
    required int idVeiculo,
    required int finalidadeEntrada,
    int? idUnidade,
    bool confirmar = false,
  }) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.veiculoAcessoSaidaAvulsa,
      data: {
        'idVeiculo': idVeiculo,
        'finalidadeEntrada': finalidadeEntrada,
        if (idUnidade != null) 'idUnidade': idUnidade,
        'confirmarSaidaAvulsa': confirmar,
      },
    );
    return VeiculoHistoricoResumo.fromJson(resp.data ?? const {});
  }
}