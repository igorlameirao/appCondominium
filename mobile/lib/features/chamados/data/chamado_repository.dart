import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_paths.dart';
import '../../../core/network/dio_provider.dart';
import '../../../core/network/paged_result.dart';
import 'chamado_models.dart';

final chamadoRepositoryProvider = Provider<ChamadoRepository>((ref) {
  return ChamadoRepository(ref.watch(dioProvider));
});

class ChamadoRepository {
  static const Duration _aberturaMultipartTimeout = Duration(minutes: 2);
  ChamadoRepository(this._dio);

  final Dio _dio;

  Future<PagedResult<ChamadoResumo>> listarMeus({
    required int page,
    int pageSize = 20,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorChamadosMeus,
      queryParameters: {'page': page, 'pageSize': pageSize},
    );
    return PagedResult.fromJson(resp.data ?? const {}, ChamadoResumo.fromJson);
  }

  Future<PagedResult<ChamadoResumo>> listarPublicos({
    required int idVinculo,
    required int page,
    int pageSize = 20,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorChamadosPublicos,
      queryParameters: {
        'idVinculo': idVinculo,
        'page': page,
        'pageSize': pageSize,
      },
    );
    return PagedResult.fromJson(resp.data ?? const {}, ChamadoResumo.fromJson);
  }

  Future<PagedResult<ChamadoResumo>> listarAcompanhando({
    required int page,
    int pageSize = 20,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorChamadosAcompanhando,
      queryParameters: {'page': page, 'pageSize': pageSize},
    );
    return PagedResult.fromJson(resp.data ?? const {}, ChamadoResumo.fromJson);
  }

  Future<List<CategoriaChamadoItem>> listarCategoriasAdmin() async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.categoriaChamadoListagem,
      queryParameters: {'page': 1, 'pageSize': 100, 'ativo': true},
    );
    final items = resp.data?['items'] as List<dynamic>? ?? const [];
    return items
        .whereType<Map<String, dynamic>>()
        .map((json) => CategoriaChamadoItem(
              idCategoriaChamado: (json['idCategoriaChamado'] as num).toInt(),
              nome: json['nome'] as String? ?? '',
              ordem: (json['ordem'] as num?)?.toInt() ?? 0,
            ))
        .toList();
  }

  Future<({List<ChamadoVinculoOpcao> items, int totalCount})> buscarVinculosAutor(
    String filtro,
  ) async {
    final termo = filtro.trim();
    if (termo.length < 3) {
      return (items: const <ChamadoVinculoOpcao>[], totalCount: 0);
    }
    const pageSize = 100;
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.chamadoSolicitantesElegiveis,
      queryParameters: {'page': 1, 'pageSize': pageSize, 'filter': termo},
    );
    final items = resp.data?['items'] as List<dynamic>? ?? const [];
    final mapped = items
        .whereType<Map<String, dynamic>>()
        .where((json) => json['idVinculo'] != null)
        .map(ChamadoVinculoOpcao.fromJson)
        .toList();
    final total = (resp.data?['totalCount'] as num?)?.toInt() ?? mapped.length;
    return (items: mapped, totalCount: total);
  }

  Future<ChamadoOpcoesVisibilidade> opcoesVisibilidadeAdmin(int idVinculo) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.chamadoOpcoesVisibilidadeAdmin,
      queryParameters: {'idVinculo': idVinculo},
    );
    return ChamadoOpcoesVisibilidade.fromJson(resp.data ?? const {});
  }

  Future<ChamadoAberturaResult> abrirAdmin(
    AbrirChamadoMoradorRequest request, {
    List<({Uint8List bytes, String filename, String contentType})>? imagens,
    String? idempotencyKey,
  }) async {
    final headers = <String, dynamic>{};
    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    if (imagens != null && imagens.isNotEmpty) {
      final form = FormData.fromMap({
        'IdCategoriaChamado': request.idCategoriaChamado,
        'Assunto': request.assunto,
        'Descricao': request.descricao,
        'LocalProblema': request.localProblema,
        'Visibilidade': request.visibilidade,
        'IdVinculoAutor': request.idVinculoAutor,
        'arquivos': [
          for (final img in imagens)
            MultipartFile.fromBytes(
              img.bytes,
              filename: img.filename,
              contentType: DioMediaType.parse(img.contentType),
            ),
        ],
      });
      final resp = await _dio.post<Map<String, dynamic>>(
        ApiPaths.chamadoAbrirAdmin,
        data: form,
        options: _opcoesAbertura(headers: headers, multipart: true),
      );
      return ChamadoAberturaResult.fromJson(resp.data ?? const {});
    }
    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.chamadoAbrirAdmin,
      data: request.toJson(),
      options: Options(headers: headers),
    );
    return ChamadoAberturaResult.fromJson(resp.data ?? const {});
  }

  Future<List<CategoriaChamadoItem>> listarCategoriasMorador() async {
    final resp = await _dio.get<List<dynamic>>(ApiPaths.moradorChamadosCategorias);
    return (resp.data ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(CategoriaChamadoItem.fromJson)
        .toList();
  }

  Future<ChamadoOpcoesVisibilidade> opcoesVisibilidadeMorador(int idVinculo) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorChamadosOpcoesVisibilidade,
      queryParameters: {'idVinculo': idVinculo},
    );
    return ChamadoOpcoesVisibilidade.fromJson(resp.data ?? const {});
  }

  Future<ChamadoDetalhe> obterMorador(int idChamado) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.moradorChamadoDetalhe(idChamado),
    );
    return ChamadoDetalhe.fromJson(resp.data ?? const {});
  }

  Future<ChamadoAberturaResult> abrirMorador(
    AbrirChamadoMoradorRequest request, {
    List<({Uint8List bytes, String filename, String contentType})>? imagens,
    String? idempotencyKey,
  }) async {
    final headers = <String, dynamic>{};
    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    if (imagens != null && imagens.isNotEmpty) {
      final form = FormData.fromMap({
        'IdCategoriaChamado': request.idCategoriaChamado,
        'Assunto': request.assunto,
        'Descricao': request.descricao,
        'LocalProblema': request.localProblema,
        'Visibilidade': request.visibilidade,
        'IdVinculoAutor': request.idVinculoAutor,
        'arquivos': [
          for (final img in imagens)
            MultipartFile.fromBytes(
              img.bytes,
              filename: img.filename,
              contentType: DioMediaType.parse(img.contentType),
            ),
        ],
      });
      final resp = await _dio.post<Map<String, dynamic>>(
        ApiPaths.moradorChamados,
        data: form,
        options: _opcoesAbertura(headers: headers, multipart: true),
      );
      return ChamadoAberturaResult.fromJson(resp.data ?? const {});
    }

    final resp = await _dio.post<Map<String, dynamic>>(
      ApiPaths.moradorChamados,
      data: request.toJson(),
      options: Options(headers: headers),
    );
    return ChamadoAberturaResult.fromJson(resp.data ?? const {});
  }

  Future<void> cancelarMorador({
    required int idChamado,
    required int idVinculo,
  }) async {
    await _dio.post<void>(
      ApiPaths.moradorChamadoCancelar(idChamado),
      queryParameters: {'idVinculo': idVinculo},
    );
  }

  Future<void> complementarMorador({
    required int idChamado,
    required int idVinculo,
    required String mensagem,
    List<({Uint8List bytes, String filename, String contentType})>? imagens,
    String? idempotencyKey,
  }) async {
    final headers = <String, dynamic>{};
    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    if (imagens != null && imagens.isNotEmpty) {
      final form = FormData.fromMap({
        'mensagem': mensagem,
        'arquivos': [
          for (final img in imagens)
            MultipartFile.fromBytes(
              img.bytes,
              filename: img.filename,
              contentType: DioMediaType.parse(img.contentType),
            ),
        ],
      });
      await _dio.post<void>(
        ApiPaths.moradorChamadoComplementos(idChamado),
        queryParameters: {'idVinculo': idVinculo},
        data: form,
        options: Options(headers: headers, contentType: 'multipart/form-data'),
      );
      return;
    }
    await _dio.post<void>(
      ApiPaths.moradorChamadoComplementos(idChamado),
      queryParameters: {'idVinculo': idVinculo},
      data: {'mensagem': mensagem},
      options: Options(headers: headers),
    );
  }

  Future<void> seguir({
    required int idChamado,
    required int idVinculo,
  }) async {
    await _dio.post<void>(
      ApiPaths.moradorChamadoSeguir(idChamado),
      queryParameters: {'idVinculo': idVinculo},
    );
  }

  Future<void> deixarDeSeguir({
    required int idChamado,
    required int idVinculo,
  }) async {
    await _dio.post<void>(
      ApiPaths.moradorChamadoDeixarDeSeguir(idChamado),
      queryParameters: {'idVinculo': idVinculo},
    );
  }

  Future<void> solicitarReabertura({
    required int idChamado,
    required int idVinculo,
    required String mensagem,
    List<({Uint8List bytes, String filename, String contentType})>? imagens,
    String? idempotencyKey,
  }) async {
    final headers = <String, dynamic>{};
    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    if (imagens != null && imagens.isNotEmpty) {
      final form = FormData.fromMap({
        'mensagem': mensagem,
        'arquivos': [
          for (final img in imagens)
            MultipartFile.fromBytes(
              img.bytes,
              filename: img.filename,
              contentType: DioMediaType.parse(img.contentType),
            ),
        ],
      });
      await _dio.post<void>(
        ApiPaths.moradorChamadoSolicitarReabertura(idChamado),
        queryParameters: {'idVinculo': idVinculo},
        data: form,
        options: Options(headers: headers, contentType: 'multipart/form-data'),
      );
      return;
    }
    await _dio.post<void>(
      ApiPaths.moradorChamadoSolicitarReabertura(idChamado),
      queryParameters: {'idVinculo': idVinculo},
      data: {'mensagem': mensagem},
      options: Options(headers: headers),
    );
  }

  Future<PagedResult<ChamadoResumo>> listarAdmin(ChamadoFiltroAdmin filtro) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.chamadoListagem,
      queryParameters: filtro.toQuery(),
    );
    return PagedResult.fromJson(resp.data ?? const {}, ChamadoResumo.fromJson);
  }

  Future<ChamadoDetalhe> obterAdmin(int idChamado) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.chamadoDetalhe(idChamado),
    );
    return ChamadoDetalhe.fromJson(resp.data ?? const {});
  }

  Future<void> confirmarRecebimento(int idChamado, {int? idVinculo}) async {
    await _dio.post<void>(
      ApiPaths.chamadoConfirmarRecebimento(idChamado),
      queryParameters: idVinculo != null ? {'idVinculo': idVinculo} : null,
    );
  }

  Future<void> atualizarAdmin({
    required int idChamado,
    required String mensagem,
    int? idVinculo,
    List<({Uint8List bytes, String filename, String contentType})>? imagens,
    String? idempotencyKey,
  }) async {
    final headers = <String, dynamic>{};
    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    final params = idVinculo != null ? {'idVinculo': idVinculo} : null;
    if (imagens != null && imagens.isNotEmpty) {
      final form = FormData.fromMap({
        'mensagem': mensagem,
        'arquivos': [
          for (final img in imagens)
            MultipartFile.fromBytes(
              img.bytes,
              filename: img.filename,
              contentType: DioMediaType.parse(img.contentType),
            ),
        ],
      });
      await _dio.post<void>(
        ApiPaths.chamadoAtualizacoes(idChamado),
        queryParameters: params,
        data: form,
        options: Options(headers: headers, contentType: 'multipart/form-data'),
      );
      return;
    }
    await _dio.post<void>(
      ApiPaths.chamadoAtualizacoes(idChamado),
      queryParameters: params,
      data: {'mensagem': mensagem},
      options: Options(headers: headers),
    );
  }

  Future<void> alterarVisibilidade({
    required int idChamado,
    required int visibilidade,
    int? idVinculo,
  }) async {
    await _dio.patch<void>(
      ApiPaths.chamadoVisibilidade(idChamado),
      queryParameters: idVinculo != null ? {'idVinculo': idVinculo} : null,
      data: {'visibilidade': visibilidade},
    );
  }

  Future<void> finalizar({
    required int idChamado,
    required String mensagem,
    int? idVinculo,
    List<({Uint8List bytes, String filename, String contentType})>? imagens,
    String? idempotencyKey,
  }) async {
    final headers = <String, dynamic>{};
    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    final params = idVinculo != null ? {'idVinculo': idVinculo} : null;
    if (imagens != null && imagens.isNotEmpty) {
      final form = FormData.fromMap({
        'mensagem': mensagem,
        'arquivos': [
          for (final img in imagens)
            MultipartFile.fromBytes(
              img.bytes,
              filename: img.filename,
              contentType: DioMediaType.parse(img.contentType),
            ),
        ],
      });
      await _dio.post<void>(
        ApiPaths.chamadoFinalizar(idChamado),
        queryParameters: params,
        data: form,
        options: Options(headers: headers, contentType: 'multipart/form-data'),
      );
      return;
    }
    await _dio.post<void>(
      ApiPaths.chamadoFinalizar(idChamado),
      queryParameters: params,
      data: {'mensagem': mensagem},
      options: Options(headers: headers),
    );
  }

  Future<Uint8List?> baixarAnexo(int idAnexo) async {
    try {
      final resp = await _dio.get<Uint8List>(
        ApiPaths.chamadoAnexoConteudo(idAnexo),
        options: Options(responseType: ResponseType.bytes),
      );
      return resp.data;
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return null;
      rethrow;
    }
  }

  Future<void> cancelarAdmin({
    required int idChamado,
    required String justificativa,
    int? idVinculo,
  }) async {
    await _dio.post<void>(
      ApiPaths.chamadoCancelarAdmin(idChamado),
      queryParameters: idVinculo != null ? {'idVinculo': idVinculo} : null,
      data: {'justificativa': justificativa},
    );
  }

  Future<void> aprovarReabertura(int idSolicitacao) async {
    await _dio.post<void>(ApiPaths.chamadoReaberturaAprovar(idSolicitacao));
  }

  Future<void> rejeitarReabertura({
    required int idSolicitacao,
    String? justificativa,
  }) async {
    await _dio.post<void>(
      ApiPaths.chamadoReaberturaRejeitar(idSolicitacao),
      data: {'justificativa': justificativa},
    );
  }

  String urlAnexoConteudo(int idAnexo) => ApiPaths.chamadoAnexoConteudo(idAnexo);

  Options _opcoesAbertura({
    required Map<String, dynamic> headers,
    bool multipart = false,
  }) {
    return Options(
      headers: headers,
      contentType: multipart ? 'multipart/form-data' : null,
      sendTimeout: multipart ? _aberturaMultipartTimeout : null,
      receiveTimeout: multipart ? _aberturaMultipartTimeout : null,
    );
  }
}