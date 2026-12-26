import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/push/push_messaging_service.dart';
import '../auth/application/auth_session.dart';
import '../auth/application/auth_session_notifier.dart';
import 'splash_coordinator.dart';
import '../home/application/home_banners_notifier.dart';
import '../units/application/selected_unit_notifier.dart';

/// Mensagens exibidas apenas durante trabalho assíncrono real da sessão.
enum SplashWarmupStage {
  idle,
  loadingCondominium,
  configuringPermissions,
  preparingEnvironment,
  complete,
}

extension SplashWarmupStageMessage on SplashWarmupStage {
  String? get userMessage => switch (this) {
        SplashWarmupStage.loadingCondominium =>
          'Carregando seu condomínio...',
        SplashWarmupStage.configuringPermissions =>
          'Configurando suas notificações...',
        SplashWarmupStage.preparingEnvironment => 'Preparando seu ambiente...',
        _ => null,
      };
}

/// Texto de status na splash (operação real ou conclusão antecipada).
String splashWarmupStatusMessage(SplashWarmupState warmup) {
  if (warmup.isComplete) {
    return 'Tudo pronto!';
  }
  return warmup.stage.userMessage ?? 'Carregando seu condomínio...';
}

class SplashWarmupState {
  const SplashWarmupState({
    required this.stage,
    this.errorMessage,
  });

  final SplashWarmupStage stage;
  final String? errorMessage;

  bool get isComplete => stage == SplashWarmupStage.complete;

  double get stageProgressFraction {
    return switch (stage) {
      SplashWarmupStage.idle => 0,
      SplashWarmupStage.loadingCondominium => 1 / 3,
      SplashWarmupStage.configuringPermissions => 2 / 3,
      SplashWarmupStage.preparingEnvironment => 1,
      SplashWarmupStage.complete => 1,
    };
  }

  SplashWarmupState copyWith({
    SplashWarmupStage? stage,
    String? errorMessage,
    bool clearError = false,
  }) {
    return SplashWarmupState(
      stage: stage ?? this.stage,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

final splashSessionWarmupProvider =
    NotifierProvider<SplashSessionWarmupNotifier, SplashWarmupState>(
  SplashSessionWarmupNotifier.new,
);

/// Executa uma vez por entrada autenticada na splash (cold start ou pós-login).
class SplashSessionWarmupNotifier extends Notifier<SplashWarmupState> {
  var _started = false;

  @override
  SplashWarmupState build() {
    ref.listen<AuthSession>(authSessionProvider, (prev, next) {
      if (prev?.isAuthenticated == true && !next.isAuthenticated) {
        _started = false;
        state = const SplashWarmupState(stage: SplashWarmupStage.idle);
        ref.read(splashPresentationCompleteProvider.notifier).state = false;
      }
    });
    return const SplashWarmupState(stage: SplashWarmupStage.idle);
  }

  Future<void> runIfNeeded() async {
    final auth = ref.read(authSessionProvider);
    if (!auth.isAuthenticated) return;
    if (_started) {
      if (state.isComplete) return;
      return;
    }
    _started = true;

    try {
      state =
          const SplashWarmupState(stage: SplashWarmupStage.loadingCondominium);
      await ref.read(selectedUnitProvider.notifier).refreshAfterLogin();
      await ref.read(minhasUnidadesProvider.future);

      state = const SplashWarmupState(
        stage: SplashWarmupStage.configuringPermissions,
      );
      await ref.read(pushMessagingServiceProvider).sincronizarTokenComApi();

      state =
          const SplashWarmupState(stage: SplashWarmupStage.preparingEnvironment);
      await ref.read(homeBannersNotifierProvider.notifier).syncFromAppStart();

      state = const SplashWarmupState(stage: SplashWarmupStage.complete);
    } catch (_) {
      _started = false;
      state = const SplashWarmupState(
        stage: SplashWarmupStage.complete,
      );
    }
  }

  void resetForNewAuthenticatedEntry() {
    _started = false;
    state = const SplashWarmupState(stage: SplashWarmupStage.idle);
  }
}