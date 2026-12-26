import 'package:appcondominium_mobile/features/splash/presentation/splash_cinematic_timeline.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('jsonToElapsed segue fórmula homologada', () {
    expect(SplashCinematicTimeline.jsonToElapsed(0), closeTo(0.25, 0.001));
    expect(SplashCinematicTimeline.jsonToElapsed(2.44), closeTo(2.763, 0.01));
  });

  test('apresentação encerra em 3,7 s', () {
    expect(
      SplashCinematicTimeline.presentationDuration.inMilliseconds,
      3700,
    );
  });

  test('zoom final aproxima 1', () {
    expect(SplashCinematicTimeline.logoZoom(3.7), closeTo(1, 0.02));
  });

  test('entrada de chrome em 300 ms', () {
    expect(SplashCinematicTimeline.chromeEntranceOpacity(0), 0);
    expect(
      SplashCinematicTimeline.chromeEntranceOpacity(0.3),
      closeTo(1, 0.02),
    );
  });

  test('logo 10% menor que referência', () {
    final side = SplashCinematicTimeline.logoSideForWidth(576);
    expect(side, closeTo(399 * 0.9, 0.5));
  });

  test('logotipo 3L7 com 25% da largura', () {
    expect(
      SplashCinematicTimeline.partnerLogoWidth(400),
      closeTo(100, 0.01),
    );
  });
}