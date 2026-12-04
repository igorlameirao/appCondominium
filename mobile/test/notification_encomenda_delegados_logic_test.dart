import 'package:appcondominium_mobile/features/conta/data/notificacao_encomenda_delegados_models.dart';
import 'package:appcondominium_mobile/features/conta/presentation/notification_encomenda_delegados_logic.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('candidatosDisponiveis', () {
    test('exclui moradores já selecionados', () {
      final moradores = [
        NotificacaoEncomendaDelegadoCandidato(
          idPessoa: 1,
          nome: 'Ana',
          unidadeExibicao: 'Bloco A · 101',
        ),
        NotificacaoEncomendaDelegadoCandidato(
          idPessoa: 2,
          nome: 'Bruno',
          unidadeExibicao: 'Bloco A · 101',
        ),
      ];
      final selecionados = [
        NotificacaoEncomendaDelegadoItem(
          idPessoa: 1,
          nome: 'Ana',
          unidadeExibicao: 'Bloco A · 101',
          ativoNaUnidade: true,
        ),
      ];

      final disponiveis = candidatosDisponiveis(moradores, selecionados);

      expect(disponiveis, hasLength(1));
      expect(disponiveis.first.idPessoa, 2);
    });
  });

  group('garantirMoradorNaLista', () {
    test('devolve morador removido às opções quando ausente da lista base', () {
      final moradores = <NotificacaoEncomendaDelegadoCandidato>[];
      final removido = NotificacaoEncomendaDelegadoItem(
        idPessoa: 9,
        nome: 'Carla',
        unidadeExibicao: 'Bloco B · 202',
        ativoNaUnidade: true,
      );

      final atualizado = garantirMoradorNaLista(moradores, removido);

      expect(atualizado, hasLength(1));
      expect(atualizado.first.nome, 'Carla');
    });

    test('não duplica morador já presente', () {
      final moradores = [
        NotificacaoEncomendaDelegadoCandidato(
          idPessoa: 9,
          nome: 'Carla',
          unidadeExibicao: 'Bloco B · 202',
        ),
      ];
      final removido = NotificacaoEncomendaDelegadoItem(
        idPessoa: 9,
        nome: 'Carla',
        unidadeExibicao: 'Bloco B · 202',
        ativoNaUnidade: true,
      );

      final atualizado = garantirMoradorNaLista(moradores, removido);

      expect(atualizado, hasLength(1));
    });
  });
}