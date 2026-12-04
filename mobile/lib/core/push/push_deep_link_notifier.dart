import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'push_payload.dart';

final pushDeepLinkProvider =
    NotifierProvider<PushDeepLinkNotifier, EncomendaPushPayload?>(
  PushDeepLinkNotifier.new,
);

class PushDeepLinkNotifier extends Notifier<EncomendaPushPayload?> {
  @override
  EncomendaPushPayload? build() => null;

  void enfileirar(EncomendaPushPayload payload) => state = payload;

  void consumir() => state = null;
}