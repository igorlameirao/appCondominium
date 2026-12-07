import 'package:appcondominium_mobile/core/datetime/api_instant_parse.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('sem sufixo Z trata componentes como instante UTC (legado API)', () {
    final utc = parseInstanteApiUtc('2025-12-06T23:03:00');
    expect(utc, isNotNull);
    expect(utc!.isUtc, isTrue);
    expect(utc.hour, 23);
    expect(utc.toLocal().hour, DateTime.utc(2025, 12, 6, 23, 3).toLocal().hour);
  });

  test('com sufixo Z preserva instante', () {
    final utc = parseInstanteApiUtc('2025-12-06T23:03:00.000Z');
    expect(utc, isNotNull);
    expect(utc!.hour, 23);
    expect(utc.toLocal().hour, DateTime.utc(2025, 12, 6, 23, 3).toLocal().hour);
  });

  test('20:03 UTC exibe hora local correta após uma conversão na UI', () {
    final utc = parseInstanteApiUtc('2025-12-06T23:03:00.000Z');
    final local = utc!.toLocal();
    expect(local.hour, DateTime.utc(2025, 12, 6, 23, 3).toLocal().hour);
  });
}