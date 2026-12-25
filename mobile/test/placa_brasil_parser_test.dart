import 'package:flutter_test/flutter_test.dart';
import 'package:appcondominium_mobile/features/veiculos/ocr/placa_brasil_parser.dart';

void main() {
  test('extrai Mercosul e antiga sem substituir ambiguidades', () {
    final c = PlacaBrasilParser.extrairCandidatos([
      'Veículo ABC1D23 estacionado',
      'OUT antiga XYZ5678',
    ]);
    expect(c, contains('ABC1D23'));
    expect(c, contains('XYZ5678'));
  });

  test('extrai placa Mercosul TTM3F10', () {
    final c = PlacaBrasilParser.extrairCandidatos(['TTM3F10', 'BR TTM3F10 SP']);
    expect(c, contains('TTM3F10'));
  });

  test('sanitizar entrada manual mantem letras ambiguas', () {
    expect(
      PlacaBrasilParser.sanitizarEntradaManual(' ab-c1d23 '),
      'ABC1D23',
    );
  });
}