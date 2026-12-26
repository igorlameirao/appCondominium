import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'splash_session_warmup.dart';

/// Momento em que a splash da sessão atual começou (sobrevive a rebuild do router).
final splashDisplayAnchorProvider = Provider<DateTime>((ref) {
  ref.keepAlive();
  return DateTime.now();
});

/// Evita redirecionamento duplicado após recriação da [SplashPage].
final splashNavigationCompletedProvider = StateProvider<bool>((ref) => false);

/// Reinicia o ciclo da splash pós-login (ex.: após autenticação na [LoginPage]).
void prepareSplashAfterLogin(WidgetRef ref) {
  ref.read(splashNavigationCompletedProvider.notifier).state = false;
  ref.read(splashPresentationCompleteProvider.notifier).state = false;
  ref.read(splashSessionWarmupProvider.notifier).resetForNewAuthenticatedEntry();
}

/// Apresentação cinematográfica (~3,7 s) concluída — não implica fim do processamento.
final splashPresentationCompleteProvider = StateProvider<bool>((ref) => false);