import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_paths.dart';
import '../../../core/network/dio_provider.dart';
import '../../../core/network/paged_result.dart';
import 'encomenda_autorizacao_models.dart';
import 'encomenda_models.dart';
import 'encomenda_portaria_models.dart';

final encomendaPortariaRepositoryProvider =
    Provider<EncomendaPortariaRepository>((ref) {
  return EncomendaPortariaRepository(ref.watch(dioProvider));
});

class EncomendaPortariaRepository {
  EncomendaPortariaRepository(this._dio);

  final Dio _dio;

  Future<PortariaEncomendaContagens> obterContagens() async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.portariaEncomendasContagens,
    );
    return PortariaEncomendaContagens.fromJson(resp.data ?? const {});
  }

  Future<PagedResult<GuardaEncomendaResumo>> listarPaginado({
    required int page,
    int pageSize = 20,
    int? situacao,
    int? idUnidade,
    int? idVinculoDestinatario,
    String? codigo,
  }) async {
    final query = <String, dynamic>{
      'page': page,
      'pageSize': pageSize,
      if (situacao != null) 'situacao': situacao,
      if (idUnidade != null) 'idUnidade': idUnidade,
      if (idVinculoDestinatario != null)
        'idVinculoDestinatario': idVinculoDestinatario,
      if (codigo != null && codigo.trim().isNotEmpty) 'codigo': codigo.trim(),
    };
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.portariaEncomendasListagem,
      queryParameters: query,
    );
    return PagedResult.fromJson(
      resp.data ?? const {},
      GuardaEncomendaResumo.fromJson,
    );
  }

  Future<List<GuardaEncomendaResumo>> listarPendentes() async {
    final resp = await _dio.get<List<dynamic>>(ApiPaths.portariaEncomendasPendentes);
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(GuardaEncomendaResumo.fromJson)
        .toList();
  }

  Future<GuardaEncomendaDetalhe> obterDetalhe(int idGuardaEncomenda) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.portariaEncomendaDetalhe(idGuardaEncomenda),
    );
    return GuardaEncomendaDetalhe.fromJson(resp.data ?? const {});
  }

  Future<List<EncomendaEvento>> listarEventos(int idGuardaEncomenda) async {
    final resp = await _dio.get<List<dynamic>>(
      ApiPaths.portariaEncomendaEventos(idGuardaEncomenda),
    );
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(EncomendaEvento.fromJson)
        .toList();
  }

  Future<List<MoradorUnidadeLookup>> moradoresPorUnidade(int idUnidade) async {
    final resp = await _dio.get<List<dynamic>>(
      ApiPaths.portariaMoradoresPorUnidade(idUnidade),
    );
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(MoradorUnidadeLookup.fromJson)
        .toList();
  }

  Future<ReceberEncomendaResponse> receber(ReceberEncomendaRequest request) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.portariaEncomendasReceber,
      data: request.toJson(),
    );
    return ReceberEncomendaResponse.fromJson(resp.data ?? const {});
  }

  Future<void> enviarFoto(int idGuardaEncomenda, Uint8List bytes, String filename) async {
    final form = FormData.fromMap({
      'arquivo': MultipartFile.fromBytes(bytes, filename: filename),
    });
    await _dio.put<void>(
      ApiPaths.portariaEncomendaFoto(idGuardaEncomenda),
      data: form,
    );
  }

  Future<Uint8List?> baixarFoto(int idGuardaEncomenda) async {
    try {
      final resp = await _dio.get<Uint8List>(
        ApiPaths.portariaEncomendaFoto(idGuardaEncomenda),
        queryParameters: {'v': DateTime.now().millisecondsSinceEpoch},
        options: Options(responseType: ResponseType.bytes),
      );
      final data = resp.data;
      if (data == null || data.isEmpty) return null;
      return data;
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return null;
      rethrow;
    }
  }

  Future<bool> temFoto(int idGuardaEncomenda) async {
    try {
      await _dio.head<void>(ApiPaths.portariaEncomendaFoto(idGuardaEncomenda));
      return true;
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return false;
      rethrow;
    }
  }

  Future<RetirarEncomendaManualLoteResponse> retirarManualLote(
    RetirarEncomendaManualLoteRequest request,
  ) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.portariaEncomendasRetirarLote,
      data: request.toJson(),
    );
    return RetirarEncomendaManualLoteResponse.fromJson(resp.data ?? const {});
  }

  Future<ValidarPassaporteRetiradaResponse> validarPassaporte(
    String credencial,
  ) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.portariaPassaportesValidar,
      data: ValidarPassaporteRetiradaRequest(credencial: credencial).toJson(),
    );
    return ValidarPassaporteRetiradaResponse.fromJson(resp.data ?? const {});
  }

  Future<ConfirmarRetiradaPassaporteResponse> confirmarRetiradaPassaporte(
    ConfirmarRetiradaPassaporteRequest request,
  ) async {
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.portariaPassaportesConfirmar,
      data: request.toJson(),
    );
    return ConfirmarRetiradaPassaporteResponse.fromJson(resp.data ?? const {});
  }

  Future<List<EncomendaAutorizacaoRetirada>> listarAutorizacoes({
    int? idVinculoConcedente,
    int? situacao,
  }) async {
    final query = <String, dynamic>{
      if (idVinculoConcedente != null) 'idVinculoConcedente': idVinculoConcedente,
      if (situacao != null) 'situacao': situacao,
    };
    final resp = await _dio.get<List<dynamic>>(
      '${ApiPaths.portariaEncomendas}/autorizacoes',
      queryParameters: query.isEmpty ? null : query,
    );
    final raw = resp.data ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(EncomendaAutorizacaoRetirada.fromJson)
        .toList();
  }
}