import 'package:appcondominium_mobile/features/splash/splash_greeting.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('splashMensagemBoasVindas', () {
    test('usa primeiro nome capitalizado', () {
      expect(
        splashMensagemBoasVindas('MARIA CLARA'),
        'Bem-vindo, Maria!',
      );
    });

    test('sem nome usa mensagem genérica', () {
      expect(splashMensagemBoasVindas(null), 'Bem-vindo!');
      expect(splashMensagemBoasVindas('  '), 'Bem-vindo!');
    });
  });
}