import { parseIntroMensagemAlertaUnidade, sanitizarTextoMensagemVeiculo } from './veiculo-mensagem.util';

describe('veiculo-mensagem.util', () => {
  it('sanitizarTextoMensagemVeiculo remove vaga(s) e veículo(s)', () => {
    expect(sanitizarTextoMensagemVeiculo('  Limite de 2 vaga(s) e 1 veiculo(s).  ')).toBe(
      'Limite de 2 vagas e 1 veículo.',
    );
  });

  it('parseIntro remove pergunta duplicada em mensagem personalizada', () => {
    const r = parseIntroMensagemAlertaUnidade(
      'Unidade lotada com 2 vagas. Deseja confirmar a entrada deste veículo mesmo assim?',
      true,
    );
    expect(r.exibirPerguntaPadrao).toBeFalse();
    expect(r.textoIntro).toBe('Unidade lotada com 2 vagas.');
  });

  it('parseIntro mantém pergunta padrão do layout quando mensagem não é personalizada', () => {
    const r = parseIntroMensagemAlertaUnidade('Limite atingido.', false);
    expect(r.exibirPerguntaPadrao).toBeTrue();
    expect(r.mensagemPersonalizada).toBeFalse();
  });
});