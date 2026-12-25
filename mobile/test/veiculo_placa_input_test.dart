import 'package:appcondominium_mobile/features/veiculos/presentation/veiculo_placa_input.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('converte digitação e colagem de placa para maiúsculas', () {
    const formatter = PlacaMaiusculaFormatter();
    final digitado = formatter.formatEditUpdate(
      TextEditingValue.empty,
      const TextEditingValue(text: 'kza5j98'),
    );
    expect(digitado.text, 'KZA5J98');

    final parcial = formatter.formatEditUpdate(
      TextEditingValue.empty,
      const TextEditingValue(text: 'kza'),
    );
    expect(parcial.text, 'KZA');
  });
}
