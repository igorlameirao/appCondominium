import { VeiculoAcessoPesquisa } from '../veiculo/veiculo.model';
import { VEICULO_ACESSO_CODIGOS } from '../veiculo/veiculo.constants';

export type AcaoAposPreChecagemEntrada =
  | { tipo: 'executar-entrada' }
  | { tipo: 'modal-alerta-unidade' }
  | { tipo: 'modal-bloqueio-unidade' }
  | { tipo: 'modal-alerta-capacidade' }
  | { tipo: 'modal-confirmar-entrada' }
  | { tipo: 'erro'; mensagem: string };

function normalizarCodigo(codigo: string | null | undefined): string {
  return (codigo ?? '').trim().toLowerCase();
}

/**
 * Decide o próximo passo após POST entrada/prechecagem.
 * Não depende só de exigeConfirmacao — APIs antigas ou proxies podem omitir o campo
 * mesmo com codigo de pendência (causa: executar entrada direto e UI travada).
 */
export function acaoAposPreChecagemEntrada(resposta: VeiculoAcessoPesquisa): AcaoAposPreChecagemEntrada {
  const codigo = normalizarCodigo(resposta.codigo);
  const mensagem = (resposta.mensagem ?? '').trim() || 'Não foi possível concluir a verificação de entrada.';

  if (!codigo || codigo === VEICULO_ACESSO_CODIGOS.ok) {
    return resposta.exigeConfirmacao ? { tipo: 'modal-confirmar-entrada' } : { tipo: 'executar-entrada' };
  }

  if (codigo === VEICULO_ACESSO_CODIGOS.jaPresente || codigo === VEICULO_ACESSO_CODIGOS.bloqueioInativo) {
    return { tipo: 'erro', mensagem };
  }

  if (codigo === VEICULO_ACESSO_CODIGOS.alertaUnidade) {
    return { tipo: 'modal-alerta-unidade' };
  }

  if (codigo === VEICULO_ACESSO_CODIGOS.bloqueioUnidade) {
    return { tipo: 'modal-bloqueio-unidade' };
  }

  if (codigo === VEICULO_ACESSO_CODIGOS.alertaCapacidade) {
    return { tipo: 'modal-alerta-capacidade' };
  }

  if (codigo === VEICULO_ACESSO_CODIGOS.liberacaoExcepcional) {
    return { tipo: 'modal-confirmar-entrada' };
  }

  return { tipo: 'modal-confirmar-entrada' };
}