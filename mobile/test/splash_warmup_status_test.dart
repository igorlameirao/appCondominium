import 'package:appcondominium_mobile/features/splash/splash_session_warmup.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('exibe Tudo pronto quando warmup concluiu', () {
    const state = SplashWarmupState(stage: SplashWarmupStage.complete);
    expect(splashWarmupStatusMessage(state), 'Tudo pronto!');
  });

  test('mantém mensagem da etapa em andamento', () {
    const state =
        SplashWarmupState(stage: SplashWarmupStage.configuringPermissions);
    expect(
      splashWarmupStatusMessage(state),
      'Configurando suas notificações...',
    );
  });
}