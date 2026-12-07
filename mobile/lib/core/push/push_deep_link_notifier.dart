import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'push_payload.dart';

final pushDeepLinkProvider =
    NotifierProvider<PushDeepLinkNotifier, AppPushPayload?>(
  PushDeepLinkNotifier.new,
);

class PushDeepLinkNotifier extends Notifier<AppPushPayload?> {
  @override
  AppPushPayload? build() => null;

  void enfileirar(AppPushPayload payload) => state = payload;

  void consumir() => state = null;
}