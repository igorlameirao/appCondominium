export const VEICULO_ACESSO_CODIGOS = {
  ok: 'ok',
  alertaUnidade: 'alerta_unidade',
  bloqueioUnidade: 'bloqueio_unidade',
  alertaCapacidade: 'alerta_capacidade',
  bloqueioInativo: 'bloqueio_inativo',
  jaPresente: 'ja_presente',
  confirmarSaidaAvulsa: 'confirmar_saida_avulsa',
  liberacaoExcepcional: 'liberacao_excepcional',
} as const;

export const MODO_CONTROLE_LIMITE_VAGAS_OPCOES = [
  { value: 0, label: 'Não controlar' },
  { value: 1, label: 'Alertar' },
  { value: 2, label: 'Bloquear' },
] as const;

export const VEICULO_COR_OPCOES = [
  { value: 1, label: 'Amarelo' },
  { value: 2, label: 'Azul' },
  { value: 3, label: 'Bege' },
  { value: 4, label: 'Branco' },
  { value: 5, label: 'Cinza' },
  { value: 6, label: 'Dourado' },
  { value: 7, label: 'Fantasia' },
  { value: 8, label: 'Grená' },
  { value: 9, label: 'Laranja' },
  { value: 10, label: 'Marrom' },
  { value: 11, label: 'Prata' },
  { value: 12, label: 'Preto' },
  { value: 13, label: 'Rosa' },
  { value: 14, label: 'Roxo' },
  { value: 15, label: 'Verde' },
  { value: 16, label: 'Vermelho' },
] as const;

export const FINALIDADE_ENTRADA_OPCOES = [
  { value: 1, label: 'Morador' },
  { value: 2, label: 'Proprietário não residente' },
  { value: 3, label: 'Visitante' },
  { value: 4, label: 'Prestador de serviço' },
  { value: 5, label: 'Colaborador do condomínio' },
  { value: 6, label: 'Veículo do condomínio' },
] as const;

export const VAGA_STATUS_OPCOES = [
  { value: 1, label: 'Ativo' },
  { value: 2, label: 'Inativo' },
  { value: 3, label: 'Interditada' },
] as const;

export function rotuloCorVeiculo(cor: number | null | undefined): string {
  return VEICULO_COR_OPCOES.find(c => c.value === cor)?.label ?? '—';
}

export function rotuloFinalidadeEntrada(finalidade: number | null | undefined): string {
  return FINALIDADE_ENTRADA_OPCOES.find(f => f.value === finalidade)?.label ?? '—';
}

export function rotuloModoControle(modo: number | null | undefined): string {
  return MODO_CONTROLE_LIMITE_VAGAS_OPCOES.find(m => m.value === modo)?.label ?? '—';
}

export function rotuloVagaStatus(status: number | null | undefined): string {
  return VAGA_STATUS_OPCOES.find(s => s.value === status)?.label ?? '—';
}

export const MENSAGEM_PLACA_JA_CADASTRADA =
  'A placa informada já está cadastrada neste condomínio.';

export const MENSAGENS_PADRAO_VEICULO = {
  alertaUnidade:
    'A unidade {Unidade} já possui {ContagemVeiculosPresentes} e o limite configurado é {ContagemVagasLimite}. Deseja continuar?',
  bloqueioUnidade:
    'Entrada bloqueada: a unidade {Unidade} já atingiu o limite de {ContagemVagasLimite} com {ContagemVeiculosPresentes}. Placa {Placa}.',
  alertaCapacidade:
    'A capacidade geral do condomínio ({ContagemVagasLimite}) já está em uso ({ContagemPresentesGeral}). Deseja continuar?',
} as const;

export function finalidadeExigeUnidade(finalidade: number | null | undefined): boolean {
  return (finalidade ?? 0) >= 1 && (finalidade ?? 0) <= 4;
}

/** Variáveis substituíveis nas mensagens personalizáveis (configuração do condomínio). */
export const VARIAVEIS_MENSAGEM_VEICULO_CONFIG = {
  alertaUnidade: '{Unidade}, {ContagemVeiculosPresentes}, {ContagemVagasLimite}',
  bloqueioUnidade: '{Unidade}, {QuantidadeVagas}, {Placa}',
  alertaCapacidade: '{QuantidadeVagas}, {VeiculosPresentes}',
} as const;