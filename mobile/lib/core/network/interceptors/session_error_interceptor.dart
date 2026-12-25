import 'package:dio/dio.dart';

import '../../../features/auth/application/auth_session_notifier.dart';
import '../../security/token_storage.dart';
import '../api_exception.dart';

/// Distingue 401 (sessão inválida) de 403 (acesso negado com sessão válida).
class SessionErrorInterceptor extends Interceptor {
  SessionErrorInterceptor(this._notifier, this._tokenStorage);

  final AuthSessionNotifier _notifier;
  final TokenStorage _tokenStorage;

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final status = err.response?.statusCode;
    if (status == 401 && _isAuthenticatedRoute(err.requestOptions)) {
      final api = err.error;
      final isLogin = _isAuthLoginPath(err.requestOptions.path);
      if (!isLogin) {
        if (_notifier.hasActiveAuthenticatedSession) {
          final current = await _tokenStorage.readAccessToken();
          final sent = err.requestOptions.headers['Authorization'];
          final sentBearer =
              sent is String ? sent : (sent?.toString() ?? '');
          final stillCurrent = current != null &&
              current.isNotEmpty &&
              sentBearer == 'Bearer $current';
          if (stillCurrent) {
            await _notifier.handleUnauthorizedFromApi();
          }
        }
      } else if (api is ApiException) {
        // mantém mapeamento no repositório de login
      }
    }
    handler.next(err);
  }

  bool _isAuthenticatedRoute(RequestOptions options) {
    final path = options.path;
    return !path.contains('/api/auth/login') && !path.contains('/api/auth/vinculos');
  }

  bool _isAuthLoginPath(String path) =>
      path.contains('/api/auth/login') || path.contains('/api/auth/vinculos');
}