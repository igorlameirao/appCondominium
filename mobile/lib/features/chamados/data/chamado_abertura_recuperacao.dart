import 'package:dio/dio.dart';

import 'chamado_abertura_idempotency.dart';
import 'chamado_models.dart';

typedef AberturaChamadoFn = Future<ChamadoAberturaResult> Function(String idempotencyKey);

/// Falha de transporte ou servidor onde a publicação pode já ter concluído — reenviar com a mesma chave.
bool deveRecuperarAberturaPorIdempotencia(Object error) {
  if (error is! DioException) return false;
  switch (error.type) {
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
    case DioExceptionType.connectionError:
      return true;
    case DioExceptionType.badResponse:
      final code = error.response?.statusCode;
      return code != null && code >= 500;
    case DioExceptionType.unknown:
      return error.response == null;
    default:
      return false;
  }
}

void validarChamadoAberturaResult(ChamadoAberturaResult resultado) {
  if (resultado.idChamado <= 0) {
    throw StateError('Resposta de abertura sem identificador do chamado.');
  }
}

/// Uma retentativa com a mesma [Idempotency-Key] reaproveita abertura já publicada na API.
Future<ChamadoAberturaResult> abrirChamadoComRecuperacaoIdempotente({
  required ChamadoAberturaIdempotency idempotencia,
  required AberturaChamadoFn abrir,
}) async {
  final chave = idempotencia.obterOuCriar();
  try {
    final resultado = await abrir(chave);
    validarChamadoAberturaResult(resultado);
    idempotencia.concluirComSucesso();
    return resultado;
  } catch (e) {
    if (!deveRecuperarAberturaPorIdempotencia(e)) rethrow;
    final recuperado = await abrir(chave);
    validarChamadoAberturaResult(recuperado);
    idempotencia.concluirComSucesso();
    return recuperado;
  }
}