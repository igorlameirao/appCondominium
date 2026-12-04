import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_paths.dart';
import '../../../core/network/dio_provider.dart';
import '../../../core/network/paged_result.dart';
import '../../encomendas/data/encomenda_codigos.dart';
import 'cadastro_lookup_models.dart';

final cadastroLookupRepositoryProvider =
    Provider<CadastroLookupRepository>((ref) {
  return CadastroLookupRepository(ref.watch(dioProvider));
});

class CadastroLookupRepository {
  CadastroLookupRepository(this._dio);

  final Dio _dio;

  Future<List<UnidadeLookupItem>> listarUnidades({int pageSize = 500}) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.unidadeListagem,
      queryParameters: {'page': 1, 'pageSize': pageSize},
    );
    final page = PagedResult.fromJson(
      resp.data ?? const {},
      UnidadeLookupItem.fromJson,
    );
    return page.items;
  }

  Future<List<LocalArmazenamentoItem>> listarLocaisArmazenamento({
    int pageSize = 200,
  }) async {
    final resp = await _dio.get<Map<String, dynamic>>(
      ApiPaths.localListagem,
      queryParameters: {'page': 1, 'pageSize': pageSize},
    );
    final page = PagedResult.fromJson(
      resp.data ?? const {},
      LocalArmazenamentoItem.fromJson,
    );
    return page.items
        .where(
          (l) => l.tipoLocal == EncomendaCodigos.localTipoArmazenamento,
        )
        .toList();
  }
}