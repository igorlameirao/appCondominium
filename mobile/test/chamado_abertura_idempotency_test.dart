import 'package:flutter_test/flutter_test.dart';
import 'package:appcondominium_mobile/features/chamados/data/chamado_abertura_idempotency.dart';

void main() {
  test('reutiliza a mesma chave até concluir com sucesso', () {
    final idem = ChamadoAberturaIdempotency();
    final a = idem.obterOuCriar();
    final b = idem.obterOuCriar();
    expect(b, a);
    idem.concluirComSucesso();
    final c = idem.obterOuCriar();
    expect(c, isNot(a));
  });
}