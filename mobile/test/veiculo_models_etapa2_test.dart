import 'package:flutter_test/flutter_test.dart';

import 'package:appcondominium_mobile/features/veiculos/data/veiculo_date_util.dart';
import 'package:appcondominium_mobile/features/veiculos/data/veiculo_models.dart';

void main() {
  test('VeiculoDetalheOperacional mapeia campos da pesquisa', () {
    final v = VeiculoDetalheOperacional.fromJson({
      'idVeiculo': 1,
      'placa': 'ABC1D23',
      'presente': false,
      'ativo': true,
      'fabricanteNome': 'Marca',
      'modeloNome': 'Modelo',
      'tipoNome': 'Automóvel',
      'cor': 12,
      'dataHoraEntrada': null,
    });
    expect(v.rotuloModelo, 'Marca Modelo');
    expect(v.tipoNome, 'Automóvel');
  });

  test('formatarDataQueryVeiculo usa yyyy-MM-dd', () {
    expect(
      formatarDataQueryVeiculo(DateTime(2026, 3, 5)),
      '2026-03-05',
    );
  });

  test('VeiculoHistoricoResumo lê podeCancelarSaida', () {
    final h = VeiculoHistoricoResumo.fromJson({
      'idVeiculoMovimentacao': 10,
      'placa': 'X',
      'dataHoraSaida': '2026-01-01T12:00:00',
      'finalidadeEntrada': 1,
      'saidaAvulsa': false,
      'podeCancelarSaida': true,
    });
    expect(h.podeCancelarSaida, isTrue);
  });
}