import 'package:appcondominium_mobile/features/splash/splash_timing.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('splashRemainingMinimumDelay', () {
    test('retorna zero quando mínimo é zero', () {
      final started = DateTime(2024, 1, 1, 12, 0, 0);
      final now = started.add(const Duration(seconds: 1));
      expect(
        splashRemainingMinimumDelay(
          startedAt: started,
          minimum: Duration.zero,
          now: now,
        ),
        Duration.zero,
      );
    });
  });

  group('isSplashReadyToNavigate', () {
    test('pronto quando inicialização completa e mínimo zero', () {
      final started = DateTime(2024, 1, 1, 12, 0, 0);
      expect(
        isSplashReadyToNavigate(
          initializationComplete: true,
          startedAt: started,
          minimum: Duration.zero,
          now: started,
        ),
        isTrue,
      );
    });

    test('não pronto se inicialização pendente', () {
      final started = DateTime(2024, 1, 1, 12, 0, 0);
      expect(
        isSplashReadyToNavigate(
          initializationComplete: false,
          startedAt: started,
          minimum: Duration.zero,
          now: started,
        ),
        isFalse,
      );
    });
  });
}