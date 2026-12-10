import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/auth/application/auth_session_notifier.dart';
import 'instalacao_id_store.dart';
import 'push_conta_repository.dart';
import 'push_deep_link_notifier.dart';
import '../../features/chamados/application/chamado_admin_providers.dart';
import '../../features/chamados/application/chamado_morador_providers.dart';
import 'chamado_foreground_push_suppression.dart';
import 'push_foreground_banner.dart';
import 'push_payload.dart';
import '../../features/home/application/home_banners_notifier.dart';

final pushMessagingServiceProvider = Provider<PushMessagingService>((ref) {
  return PushMessagingService(ref);
});

final pushForegroundBannerProvider =
    StateProvider<PushForegroundBanner?>((ref) => null);

final chamadoForegroundPushSuppressionProvider =
    Provider<ChamadoForegroundPushSuppression>(
  (ref) => ChamadoForegroundPushSuppression(),
);

class PushMessagingService {
  PushMessagingService(this._ref);

  final Ref _ref;
  bool _handlersRegistrados = false;

  Future<void> inicializar() async {
    if (_handlersRegistrados) return;
    _handlersRegistrados = true;

  final messaging = FirebaseMessaging.instance;
  await messaging.setAutoInitEnabled(true);

    final settings = await messaging.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );
    if (settings.authorizationStatus == AuthorizationStatus.denied) {
      return;
    }

    if (Platform.isIOS) {
      await messaging.setForegroundNotificationPresentationOptions(
        alert: false,
        badge: false,
        sound: false,
      );
    }

    FirebaseMessaging.onMessage.listen(_onForegroundMessage);
    FirebaseMessaging.onMessageOpenedApp.listen(_onNotificationAberta);
    messaging.onTokenRefresh.listen((_) => sincronizarTokenComApi());

    final inicial = await messaging.getInitialMessage();
    if (inicial != null) {
      _onNotificationAberta(inicial);
    }

    final auth = _ref.read(authSessionProvider);
    if (auth.isAuthenticated) {
      await sincronizarTokenComApi();
    }
  }

  Future<void> sincronizarTokenComApi() async {
    final auth = _ref.read(authSessionProvider);
    if (!auth.isAuthenticated) return;

    try {
      final instalacao = await _ref.read(instalacaoIdProvider.future);
      final token = await FirebaseMessaging.instance.getToken();
      if (token == null || token.isEmpty) return;
      await _ref.read(pushContaRepositoryProvider).registrarDispositivo(
            instalacaoId: instalacao,
            fcmToken: token,
          );
    } catch (_) {
      // Falha de rede ou permissão não deve bloquear o app.
    }
  }

  Future<void> desvincularNoLogout() async {
    try {
      final instalacao = await _ref.read(instalacaoIdProvider.future);
      await _ref.read(pushContaRepositoryProvider).removerDispositivo(
            instalacaoId: instalacao,
          );
      await FirebaseMessaging.instance.deleteToken();
    } catch (_) {
      // Best-effort no logout.
    }
  }

  void _onForegroundMessage(RemoteMessage message) {
    if (isBannerSyncSilentPayload(message.data)) {
      final sync = BannerSyncPushPayload.fromData(message.data);
      if (sync != null) {
        _ref.read(homeBannersNotifierProvider.notifier).onRemoteRevision(
              idCondominio: sync.idCondominio,
              revision: sync.revision,
            );
      }
      return;
    }

    final payload = parseAppPushPayload(message.data);
    if (payload is BannerSyncPushPayload) return;
    if (payload is ChamadoPushPayload) {
      if (_ref
          .read(chamadoForegroundPushSuppressionProvider)
          .deveSuprimir(payload.idChamado)) {
        return;
      }
      _ref.invalidate(chamadoDetalheMoradorProvider(payload.idChamado));
      _ref.invalidate(chamadoDetalheAdminProvider(payload.idChamado));
    }
    final titulo = message.notification?.title ??
        (payload is ChamadoPushPayload ? 'Chamado' : 'Encomenda');
    final corpo =
        message.notification?.body ?? 'Toque para abrir.';
    _ref.read(pushForegroundBannerProvider.notifier).state =
        PushForegroundBanner(
      texto: '$titulo — $corpo',
      payload: payload,
    );
  }

  void _onNotificationAberta(RemoteMessage message) {
    if (isBannerSyncSilentPayload(message.data)) {
      final sync = BannerSyncPushPayload.fromData(message.data);
      if (sync != null) {
        _ref.read(homeBannersNotifierProvider.notifier).onRemoteRevision(
              idCondominio: sync.idCondominio,
              revision: sync.revision,
            );
      }
      return;
    }
    final payload = parseAppPushPayload(message.data);
    if (payload == null || payload is BannerSyncPushPayload) return;
    _ref.read(pushDeepLinkProvider.notifier).enfileirar(payload);
  }
}