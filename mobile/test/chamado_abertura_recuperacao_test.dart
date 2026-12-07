import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:appcondominium_mobile/features/chamados/data/chamado_abertura_recuperacao.dart';

void main() {
  group('deveRecuperarAberturaPorIdempotencia', () {
    test('aceita timeout de recebimento', () {
      expect(
        deveRecuperarAberturaPorIdempotencia(
          DioException(requestOptions: RequestOptions(path: '/'), type: DioExceptionType.receiveTimeout),
        ),
        isTrue,
      );
    });

    test('rejeita 400 do servidor', () {
      expect(
        deveRecuperarAberturaPorIdempotencia(
          DioException(
            requestOptions: RequestOptions(path: '/'),
            type: DioExceptionType.badResponse,
            response: Response(requestOptions: RequestOptions(path: '/'), statusCode: 400),
          ),
        ),
        isFalse,
      );
    });

    test('aceita 502', () {
      expect(
        deveRecuperarAberturaPorIdempotencia(
          DioException(
            requestOptions: RequestOptions(path: '/'),
            type: DioExceptionType.badResponse,
            response: Response(requestOptions: RequestOptions(path: '/'), statusCode: 502),
          ),
        ),
        isTrue,
      );
    });
  });
}