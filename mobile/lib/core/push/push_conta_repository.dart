import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../network/api_paths.dart';
import '../network/dio_provider.dart';

final pushContaRepositoryProvider = Provider<PushContaRepository>((ref) {
  return PushContaRepository(ref.watch(dioProvider));
});

class PushContaRepository {
  PushContaRepository(this._dio);

  final Dio _dio;

  Future<void> registrarDispositivo({
    required String instalacaoId,
    required String fcmToken,
  }) async {
    await _dio.put<void>(
      ApiPaths.contaDispositivoPush,
      data: {
        'instalacaoId': instalacaoId,
        'fcmToken': fcmToken,
        'plataforma': Platform.isIOS ? 'iOS' : 'Android',
      },
    );
  }

  Future<void> removerDispositivo({required String instalacaoId}) async {
    await _dio.delete<void>(
      ApiPaths.contaDispositivoPush,
      queryParameters: {'instalacaoId': instalacaoId},
    );
  }
}