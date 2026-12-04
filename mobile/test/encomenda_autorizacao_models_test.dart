import 'package:flutter_test/flutter_test.dart';
import 'package:appcondominium_mobile/features/encomendas/data/encomenda_autorizacao_models.dart';

void main() {
  test('EncomendaAutorizacaoRetirada.fromJson interpreta campos da API', () {
    final auth = EncomendaAutorizacaoRetirada.fromJson({
      'idAutorizacaoRetirada': 42,
      'tipoAutorizacao': 0,
      'idGuardaEncomenda': 9,
      'idVinculoConcedente': 100,
      'nomeTerceiro': 'Maria Silva',
      'situacao': 0,
      'dataCriacao': '2026-01-10T15:00:00Z',
      'idPessoaCriador': 7,
    });

    expect(auth.idAutorizacaoRetirada, 42);
    expect(auth.isPontual, isTrue);
    expect(auth.nomeTerceiro, 'Maria Silva');
    expect(auth.estaVigenteAgora(DateTime.utc(2026, 1, 11)), isTrue);
  });

  test('CriarAutorizacaoRetiradaRequest.toJson inclui idPessoaTerceiro quando definido', () {
    final json = const CriarAutorizacaoRetiradaRequest(
      tipoAutorizacao: TipoAutorizacaoRetiradaCodigos.permanente,
      idVinculoConcedente: 100,
      idPessoaTerceiro: 60,
    ).toJson();

    expect(json['idPessoaTerceiro'], 60);
    expect(json.containsKey('idGuardaEncomenda'), isFalse);
  });

  test('CriarAutorizacoesPontuaisRetiradaRequest.toJson envia lista de ids', () {
    final json = const CriarAutorizacoesPontuaisRetiradaRequest(
      idVinculoConcedente: 100,
      nomeTerceiro: 'Maria',
      idsGuardaEncomenda: [1, 2],
    ).toJson();

    expect(json['idsGuardaEncomenda'], [1, 2]);
    expect(json['nomeTerceiro'], 'Maria');
  });
}