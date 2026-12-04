import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_paths.dart';
import '../../../core/network/dio_provider.dart';
import 'encomenda_autorizacao_models.dart';
import 'encomenda_models.dart';
import 'encomenda_passaporte_models.dart';

final encomendaRepositoryProvider = Provider<EncomendaRepository>((ref) {
  return EncomendaRepository(ref.watch(dioProvider));
});

class EncomendaRepository {
  EncomendaRepository(this._dio);

  final Dio _dio;

  Future<List<GuardaEncomendaResumo>> listarMorador({int? situacao}) async {
    final resp = await _dio.get<List<dynamic>>(
      ApiPaths.moradorEncomendas,
      queryParameters: situacao != null ? <String, dynamic>{'situacao': situacao} : null,
    );
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(GuardaEncomendaResumo.fromJson)
        .toList();
  }

  Future<MoradorEncomendaContagens> obterContagensMorador() async {
    final resp = await _dio.get<Map<String, dynamic>>(ApiPaths.moradorEncomendasContagens);
    return MoradorEncomendaContagens.fromJson(resp.data ?? const {});
  }

  Future<MoradorEncomendaListaPaginada> listarMoradorPaginado({
    required int situacao,
    required int page,
    required int pageSize,
    DateTime? retiradaDe,
    DateTime? retiradaAte,
    String? transportadora,
    String? codigoEncomenda,
  }) async {
    final query = <String, dynamic>{
      'situacao': situacao,
      'page': page,
      'pageSize': pageSize,
      if (retiradaDe != null) 'retiradaDe': retiradaDe.toUtc().toIso8601String(),
      if (retiradaAte != null) 'retiradaAte': retiradaAte.toUtc().toIso8601String(),
      if (transportadora != null) 'transportadora': transportadora,
      if (codigoEncomenda != null) 'codigoEncomenda': codigoEncomenda,
    };
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorEncomendas,
      queryParameters: query,
    );
    return MoradorEncomendaListaPaginada.fromJson(resp.data ?? const {});
  }

  Future<GuardaEncomendaDetalhe> obterDetalheMorador(int idGuardaEncomenda) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorEncomendaDetalhe(idGuardaEncomenda),
    );
    return GuardaEncomendaDetalhe.fromJson(resp.data ?? const {});
  }

  Future<List<EncomendaAutorizacaoRetirada>> listarAutorizacoesMorador() async {
    final resp = await _dio.get<List<dynamic>>(ApiPaths.moradorEncomendasAutorizacoes);
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(EncomendaAutorizacaoRetirada.fromJson)
        .toList();
  }

  Future<EncomendaAutorizacaoRetirada> criarAutorizacao(
    CriarAutorizacaoRetiradaRequest request,
  ) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.moradorEncomendasAutorizacoes,
      data: request.toJson(),
    );
    return EncomendaAutorizacaoRetirada.fromJson(resp.data ?? const {});
  }

  Future<List<EncomendaAutorizacaoRetirada>> criarAutorizacoesPontuais(
    CriarAutorizacoesPontuaisRetiradaRequest request,
  ) async {
    final resp = await _dio.post<List<dynamic>>(
      ApiPaths.moradorEncomendasAutorizacoesPontuais,
      data: request.toJson(),
    );
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(EncomendaAutorizacaoRetirada.fromJson)
        .toList();
  }

  Future<EncomendaAutorizacaoRetirada> revogarAutorizacao(int idAutorizacao) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.moradorEncomendaAutorizacaoRevogar(idAutorizacao),
    );
    return EncomendaAutorizacaoRetirada.fromJson(resp.data ?? const {});
  }

  Future<List<PessoaAutorizacaoRetiradaLookup>> buscarPessoasAutorizacao(
    String filter,
  ) async {
    final resp = await _dio.get<List<dynamic>>(
      ApiPaths.moradorEncomendasAutorizacoesPessoas,
      queryParameters: <String, dynamic>{'filter': filter},
    );
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(PessoaAutorizacaoRetiradaLookup.fromJson)
        .toList();
  }

  Future<List<PassaporteRetiradaResumoMorador>> listarPassaportesAtivosMorador() async {
    final resp = await _dio.get<List<dynamic>>(ApiPaths.moradorEncomendasPassaportesAtivos);
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(PassaporteRetiradaResumoMorador.fromJson)
        .toList();
  }

  Future<PassaporteRetiradaEmitido> emitirPassaporte(EmitirPassaporteRetiradaRequest request) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.moradorEncomendasPassaportes,
      data: request.toJson(),
    );
    return PassaporteRetiradaEmitido.fromJson(resp.data ?? const {});
  }

  Future<PassaporteRetiradaEmitido> reemitirPassaporte(int idPassaporte) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.moradorEncomendaPassaporteReemitir(idPassaporte),
    );
    return PassaporteRetiradaEmitido.fromJson(resp.data ?? const {});
  }

  Future<void> cancelarPassaporte(int idPassaporte) async {
    await _dio.post<void>(ApiPaths.moradorEncomendaPassaporteCancelar(idPassaporte));
  }
}