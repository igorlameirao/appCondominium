/** Accept alinhado à API (`StorageMedia.ImagensChamado`): JPG, JPEG, PNG e WebP. */
export const CHAMADO_IMAGEM_ACCEPT = 'image/png,image/jpeg,image/webp';
export const CHAMADO_IMAGEM_META_FORMATOS = 'Formatos: JPG, JPEG, PNG ou WebP';
export const CHAMADO_IMAGEM_MAX_MB = 5;
export const CHAMADO_IMAGEM_MAX_POR_ENVIO = 5;

export const CHAMADO_SITUACAO = {
  aberto: 0,
  recebido: 1,
  emAtendimento: 2,
  finalizado: 3,
  cancelado: 4,
} as const;

export const CHAMADO_VISIBILIDADE = {
  privado: 0,
  publicoBloco: 1,
  publicoCondominio: 2,
} as const;

export const FILTRO_SITUACAO_TODAS = '__todas__';

const ROTULOS_SITUACAO: Record<number, string> = {
  [CHAMADO_SITUACAO.aberto]: 'Aberto',
  [CHAMADO_SITUACAO.recebido]: 'Recebido',
  [CHAMADO_SITUACAO.emAtendimento]: 'Em atendimento',
  [CHAMADO_SITUACAO.finalizado]: 'Finalizado',
  [CHAMADO_SITUACAO.cancelado]: 'Cancelado',
};

const ROTULOS_VISIBILIDADE: Record<number, string> = {
  [CHAMADO_VISIBILIDADE.privado]: 'Privado',
  [CHAMADO_VISIBILIDADE.publicoBloco]: 'Público no bloco',
  [CHAMADO_VISIBILIDADE.publicoCondominio]: 'Público no condomínio',
};

export function rotuloSituacaoChamado(situacao: number | null | undefined): string {
  if (situacao == null) return '—';
  return ROTULOS_SITUACAO[situacao] ?? String(situacao);
}

export function rotuloVisibilidadeChamado(visibilidade: number | null | undefined): string {
  if (visibilidade == null) return '—';
  return ROTULOS_VISIBILIDADE[visibilidade] ?? String(visibilidade);
}

/** Classes homologadas da listagem administrativa — usar em admin e morador. */
export function classeBadgeSituacaoChamado(situacao: number): string {
  switch (situacao) {
    case CHAMADO_SITUACAO.finalizado:
      return 'lst-badge--sucesso';
    case CHAMADO_SITUACAO.cancelado:
      return 'lst-badge--perigo';
    case CHAMADO_SITUACAO.emAtendimento:
      return 'lst-badge--aviso';
    case CHAMADO_SITUACAO.recebido:
      return 'chamados-sit--recebido';
    case CHAMADO_SITUACAO.aberto:
      return 'chamados-sit--aberto';
    default:
      return 'lst-badge--neutro';
  }
}

const ROTULOS_HISTORICO: Record<string, string> = {
  ABERTURA: 'Abertura',
  RECEBIMENTO_CONFIRMADO: 'Recebimento confirmado',
  ATUALIZACAO_ADMIN: 'Atualização da administração',
  COMPLEMENTO_AUTOR: 'Complemento do autor',
  SITUACAO_ALTERADA: 'Situação alterada',
  VISIBILIDADE_ALTERADA: 'Visibilidade alterada',
  FINALIZACAO: 'Finalização',
  CANCELAMENTO: 'Cancelamento',
  REABERTURA_SOLICITADA: 'Reabertura solicitada',
  REABERTURA_APROVADA: 'Reabertura aprovada',
  REABERTURA_REJEITADA: 'Reabertura rejeitada',
};

export function rotuloTipoHistoricoChamado(tipo: string | null | undefined): string {
  if (!tipo) return '—';
  return ROTULOS_HISTORICO[tipo] ?? tipo;
}

/** Ícone homologado (app-icone) por tipo de histórico. */
export function iconeTipoHistoricoChamado(tipo: string | null | undefined): string {
  switch (tipo) {
    case 'ABERTURA':
      return 'message-square';
    case 'RECEBIMENTO_CONFIRMADO':
      return 'package-check';
    case 'ATUALIZACAO_ADMIN':
      return 'briefcase';
    case 'COMPLEMENTO_AUTOR':
      return 'message-square';
    case 'SITUACAO_ALTERADA':
      return 'repeat';
    case 'VISIBILIDADE_ALTERADA':
      return 'eye';
    case 'FINALIZACAO':
      return 'check-circle';
    case 'CANCELAMENTO':
      return 'x';
    case 'REABERTURA_SOLICITADA':
    case 'REABERTURA_APROVADA':
    case 'REABERTURA_REJEITADA':
      return 'rotate-ccw';
    default:
      return 'clock';
  }
}

export function avisoPrivacidadeNovaVisibilidade(visibilidade: number): string {
  switch (visibilidade) {
    case CHAMADO_VISIBILIDADE.privado:
      return 'Ao tornar o chamado privado, moradores que acompanham ou o veem por visibilidade pública deixarão de ter acesso. Notificações pendentes para quem perder o acesso serão canceladas.';
    case CHAMADO_VISIBILIDADE.publicoBloco:
      return 'Moradores com vínculo ativo no mesmo bloco poderão ver este chamado, sem identificação do autor, da unidade ou de justificativas restritas.';
    case CHAMADO_VISIBILIDADE.publicoCondominio:
      return 'Moradores com vínculo ativo no condomínio poderão ver este chamado, sem identificação do autor, da unidade ou de justificativas restritas.';
    default:
      return '';
  }
}

/** Feedback de sucesso após ação efetiva (toast/SnackBar homologado — não confundir com push in-app). */
export const CHAMADO_FEEDBACK_SUCESSO = {
  cancelado: 'Chamado cancelado com sucesso.',
  reaberturaSolicitada: 'Solicitação de reabertura enviada com sucesso.',
  reaberturaAprovada: 'Reabertura aprovada com sucesso.',
  reaberturaRejeitada: 'Solicitação de reabertura rejeitada com sucesso.',
} as const;

export const OPCOES_SITUACAO_FILTRO = [
  { value: FILTRO_SITUACAO_TODAS, label: 'Todas' },
  { value: CHAMADO_SITUACAO.aberto, label: 'Aberto' },
  { value: CHAMADO_SITUACAO.recebido, label: 'Recebido' },
  { value: CHAMADO_SITUACAO.emAtendimento, label: 'Em atendimento' },
  { value: CHAMADO_SITUACAO.finalizado, label: 'Finalizado' },
  { value: CHAMADO_SITUACAO.cancelado, label: 'Cancelado' },
];