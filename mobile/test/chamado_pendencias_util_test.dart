import 'package:appcondominium_mobile/features/chamados/data/chamado_codigos.dart';
import 'package:appcondominium_mobile/features/chamados/data/chamado_models.dart';
import 'package:appcondominium_mobile/features/chamados/presentation/chamado_pendencias_util.dart';
import 'package:flutter_test/flutter_test.dart';

ChamadoResumo _resumo({
  int situacao = ChamadoCodigos.situacaoEmAtendimento,
  bool ehAutor = true,
  bool seguindo = false,
  bool reaberturaPendente = false,
}) {
  return ChamadoResumo(
    idChamado: 1,
    protocolo: 'CHAM-1',
    assunto: 'Teste',
    categoriaNome: 'Geral',
    situacao: situacao,
    visibilidade: ChamadoCodigos.visibilidadePrivado,
    dataHoraAbertura: DateTime.now(),
    dataHoraUltimaMovimentacao: DateTime.now(),
    ehAutor: ehAutor,
    seguindo: seguindo,
    reaberturaPendente: reaberturaPendente,
  );
}

void main() {
  test('pendência efetiva inclui autor ativo e reabertura', () {
    expect(chamadoEhPendenciaEfetiva(_resumo()), isTrue);
    expect(
      chamadoEhPendenciaEfetiva(_resumo(reaberturaPendente: true)),
      isTrue,
    );
    expect(
      chamadoEhPendenciaEfetiva(
        _resumo(situacao: ChamadoCodigos.situacaoFinalizado),
      ),
      isFalse,
    );
    expect(
      chamadoEhPendenciaEfetiva(
        _resumo(ehAutor: false, seguindo: true),
      ),
      isTrue,
    );
  });
}