import 'package:appcondominium_mobile/features/encomendas/application/encomenda_pendentes_util.dart';
import 'package:appcondominium_mobile/features/encomendas/data/encomenda_models.dart';
import 'package:flutter_test/flutter_test.dart';

GuardaEncomendaResumo _item(
  int id, {
  int situacao = SituacaoEncomendaCodigos.pendente,
  DateTime? entrada,
}) =>
    GuardaEncomendaResumo(
      idGuardaEncomenda: id,
      situacao: situacao,
      dataHoraEntrada: entrada,
    );

void main() {
  test('filtrarOrdenarPendentesMorador remove retiradas e ordena por entrada desc', () {
    final t1 = DateTime(2026, 1, 10, 14);
    final t2 = DateTime(2026, 2, 5, 9);
    final t3 = DateTime(2026, 2, 5, 18);

    final lista = filtrarOrdenarPendentesMorador([
      _item(1, entrada: t1),
      _item(2, situacao: SituacaoEncomendaCodigos.retirado, entrada: t3),
      _item(3, entrada: t2),
      _item(4, entrada: t3),
    ]);

    expect(lista.map((e) => e.idGuardaEncomenda).toList(), [4, 3, 1]);
  });
}