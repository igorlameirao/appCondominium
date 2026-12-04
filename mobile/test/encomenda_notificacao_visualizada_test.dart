import 'package:appcondominium_mobile/features/notifications/data/encomenda_notificacao_visualizada_store.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
  });

  test('store persiste visualizações por pessoa e condomínio', () async {
    final prefs = await SharedPreferences.getInstance();
    final store = EncomendaNotificacaoVisualizadaStore(prefs);

    expect(
      store.readVisualizadas(idPessoa: 10, idCondominio: 20),
      isEmpty,
    );

    await store.marcarVisualizada(
      idPessoa: 10,
      idCondominio: 20,
      idGuardaEncomenda: 100,
    );

    expect(
      store.readVisualizadas(idPessoa: 10, idCondominio: 20),
      {100},
    );

    expect(
      store.readVisualizadas(idPessoa: 11, idCondominio: 20),
      isEmpty,
    );
  });
}