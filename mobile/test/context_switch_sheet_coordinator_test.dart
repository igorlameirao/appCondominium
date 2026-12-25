import 'package:appcondominium_mobile/features/context/presentation/context_switch_sheet_coordinator.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final coord = ContextSwitchSheetCoordinator.instance;

  setUp(coord.reset);

  test('apenas uma abertura por vez', () {
    expect(coord.tryIniciarAbertura(), isTrue);
    expect(coord.tryIniciarAbertura(), isFalse);
    coord.encerrarAbertura();
    expect(coord.tryIniciarAbertura(), isTrue);
  });
}