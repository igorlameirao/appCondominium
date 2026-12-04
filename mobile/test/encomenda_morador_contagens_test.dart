import 'package:appcondominium_mobile/features/encomendas/application/encomenda_morador_providers.dart';
import 'package:appcondominium_mobile/features/encomendas/data/encomenda_models.dart';
import 'package:flutter_test/flutter_test.dart';

GuardaEncomendaResumo _resumo(int id, int? situacao) => GuardaEncomendaResumo(
      idGuardaEncomenda: id,
      situacao: situacao,
    );

void main() {
  test('contagensResumoMoradorDe mapeia apenas pendente e retirado', () {
    final c = contagensResumoMoradorDe([
      _resumo(1, SituacaoEncomendaCodigos.pendente),
      _resumo(2, SituacaoEncomendaCodigos.retirado),
      _resumo(3, 99),
      _resumo(4, null),
    ]);
    expect(c.pendentes, 1);
    expect(c.retiradas, 1);
    expect(c.canceladas, 0);
  });
}