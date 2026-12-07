import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:appcondominium_mobile/features/notifications/data/chamado_notificacao_visualizada_store.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('marca vista e detecta não lida por movimentação', () async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    final store = ChamadoNotificacaoVisualizadaStore(prefs);
  final mov = DateTime.utc(2026, 6, 1, 12);

    expect(
      chamadoTemAtualizacaoNaoLida(
        dataHoraUltimaMovimentacao: mov,
        vistas: const {},
        idChamado: 7,
      ),
      isTrue,
    );

    await store.marcarVisto(
      idPessoa: 1,
      idCondominio: 2,
      idChamado: 7,
      dataHoraUltimaMovimentacao: mov,
    );

    final vistas = store.readVistas(idPessoa: 1, idCondominio: 2);
    expect(
      chamadoTemAtualizacaoNaoLida(
        dataHoraUltimaMovimentacao: mov,
        vistas: vistas,
        idChamado: 7,
      ),
      isFalse,
    );
    expect(
      chamadoTemAtualizacaoNaoLida(
        dataHoraUltimaMovimentacao: mov.add(const Duration(minutes: 1)),
        vistas: vistas,
        idChamado: 7,
      ),
      isTrue,
    );
  });
}