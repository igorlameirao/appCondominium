import { acaoAposPreChecagemEntrada } from './veiculoacesso-entrada-fluxo.util';
import { VeiculoAcessoPesquisa } from '../veiculo/veiculo.model';
import { VEICULO_ACESSO_CODIGOS } from '../veiculo/veiculo.constants';

describe('acaoAposPreChecagemEntrada', () => {
  it('ok sem pendência executa entrada direto', () => {
    expect(
      acaoAposPreChecagemEntrada({ codigo: VEICULO_ACESSO_CODIGOS.ok, mensagem: 'ok' }),
    ).toEqual({ tipo: 'executar-entrada' });
  });

  it('alerta_unidade abre modal de limite mesmo sem exigeConfirmacao (resposta parcial)', () => {
    expect(
      acaoAposPreChecagemEntrada({
        codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
        mensagem: 'Limite atingido',
      }),
    ).toEqual({ tipo: 'modal-alerta-unidade' });
  });

  it('alerta_unidade com exigeConfirmacao explícito abre modal de limite', () => {
    expect(
      acaoAposPreChecagemEntrada({
        codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
        mensagem: 'Limite',
        exigeConfirmacao: true,
      }),
    ).toEqual({ tipo: 'modal-alerta-unidade' });
  });

  it('ja_presente retorna erro sem executar entrada', () => {
    const r = acaoAposPreChecagemEntrada({
      codigo: VEICULO_ACESSO_CODIGOS.jaPresente,
      mensagem: 'Já presente',
      exigeConfirmacao: true,
    });
    expect(r).toEqual({ tipo: 'erro', mensagem: 'Já presente' });
  });

  it('regressão: alerta_unidade sem exigeConfirmacao não deve ser tratado como ok (lógica antiga)', () => {
    const resposta: VeiculoAcessoPesquisa = {
      codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
      mensagem: 'Limite',
    };
    const legadoChamariaExecutarEntrada = !(
      resposta.exigeConfirmacao && resposta.codigo !== VEICULO_ACESSO_CODIGOS.ok
    );
    expect(legadoChamariaExecutarEntrada).toBeTrue();
    expect(acaoAposPreChecagemEntrada(resposta).tipo).toBe('modal-alerta-unidade');
  });

  it('bloqueio_unidade abre modal de bloqueio com layout informativo', () => {
    expect(
      acaoAposPreChecagemEntrada({
        codigo: VEICULO_ACESSO_CODIGOS.bloqueioUnidade,
        mensagem: 'Entrada bloqueada',
        exigeConfirmacao: true,
      }),
    ).toEqual({ tipo: 'modal-bloqueio-unidade' });
  });

  it('alerta_capacidade abre modal de capacidade geral', () => {
    expect(
      acaoAposPreChecagemEntrada({
        codigo: VEICULO_ACESSO_CODIGOS.alertaCapacidade,
        mensagem: 'Capacidade',
        exigeConfirmacao: true,
      }),
    ).toEqual({ tipo: 'modal-alerta-capacidade' });
  });
});