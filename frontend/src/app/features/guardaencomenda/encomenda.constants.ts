/** Alinhado a AppCondominium.Domain.Encomendas (Fase 1). */
export const SITUACAO_ENCOMENDA = {
  pendente: 0,
  retirado: 1,
} as const;

/** Valor interno do filtro «Todas» na listagem da portaria (não enviado à API). */
export const FILTRO_SITUACAO_TODAS = 'todas' as const;

export const TIPO_RETIRANTE = {
  destinatario: 0,
  terceiro: 1,
} as const;

export const METODO_VALIDACAO = {
  presencialSemQr: 0,
  qrCode: 1,
} as const;

export const TIPO_AUTORIZACAO = {
  pontual: 0,
  permanente: 1,
} as const;

/** Listagem morador — alinhado a AutorizacaoVigenteTipoCodigos (API). */
export const TIPO_AUTORIZACAO_VIGENTE = {
  pontual: 1,
  passaporteDigital: 2,
  permanente: 3,
} as const;

export function rotuloTipoAutorizacaoVigente(tipo: number | undefined): string {
  if (tipo === TIPO_AUTORIZACAO_VIGENTE.pontual) return 'Autorização pontual';
  if (tipo === TIPO_AUTORIZACAO_VIGENTE.passaporteDigital) return 'Passaporte Digital';
  if (tipo === TIPO_AUTORIZACAO_VIGENTE.permanente) return 'Autorização permanente';
  return 'Autorização';
}

export const SITUACAO_AUTORIZACAO = {
  ativa: 0,
  revogada: 1,
  usada: 2,
} as const;

export const LOCAL_TIPO_ARMAZENAMENTO = 0;

export const PAPEL_MORADOR = 2;

export const TIPO_VINCULO_PASSAPORTE = {
  pontualLote: 0,
  permanente: 1,
  encomendasMorador: 2,
} as const;

export const SITUACAO_PASSAPORTE = {
  ativo: 0,
  esgotado: 1,
  expirado: 2,
  cancelado: 3,
  substituto: 4,
} as const;

export function rotuloSituacaoEncomenda(situacao?: number | null): string {
  if (situacao === SITUACAO_ENCOMENDA.retirado) return 'Retirado';
  if (situacao === SITUACAO_ENCOMENDA.pendente) return 'Pendente';
  return '—';
}

export function rotuloSituacaoAutorizacao(situacao?: number | null): string {
  if (situacao === SITUACAO_AUTORIZACAO.ativa) return 'Ativa';
  if (situacao === SITUACAO_AUTORIZACAO.revogada) return 'Revogada';
  if (situacao === SITUACAO_AUTORIZACAO.usada) return 'Usada';
  return '—';
}

export function rotuloTipoAutorizacao(tipo?: number | null): string {
  if (tipo === TIPO_AUTORIZACAO.pontual) return 'Pontual';
  if (tipo === TIPO_AUTORIZACAO.permanente) return 'Permanente';
  return '—';
}

/** Permanentes sem pessoa cadastrada não são utilizáveis (regra definitiva). */
export function autorizacaoPermanenteOperacional(
  tipo?: number | null,
  idPessoaTerceiro?: number | null,
): boolean {
  if (tipo !== TIPO_AUTORIZACAO.permanente) return true;
  return idPessoaTerceiro != null && idPessoaTerceiro > 0;
}

export function rotuloTipoRetirante(tipo?: number | null): string {
  if (tipo === TIPO_RETIRANTE.destinatario) return 'Destinatário';
  if (tipo === TIPO_RETIRANTE.terceiro) return 'Terceiro';
  return '—';
}

export function rotuloMetodoValidacao(metodo?: number | null): string {
  if (metodo === METODO_VALIDACAO.presencialSemQr) return 'Presencial sem QR';
  if (metodo === METODO_VALIDACAO.qrCode) return 'QR Code';
  return '—';
}

export function rotuloTipoEvento(tipo?: string | null): string {
  const map: Record<string, string> = {
    RECEBIMENTO: 'Recebimento',
    RETIRADA: 'Retirada',
    AUTORIZACAO_CRIADA: 'Autorização criada',
    AUTORIZACAO_REVOGADA: 'Autorização revogada',
    AUTORIZACAO_CONSUMIDA: 'Autorização utilizada',
    AUTORIZACAO_ALTERADA: 'Autorização alterada',
    PASSAPORTE_EMITIDO: 'Passaporte emitido',
    PASSAPORTE_REEMITIDO: 'Passaporte reemitido',
    PASSAPORTE_CANCELADO: 'Passaporte cancelado',
    PASSAPORTE_VALIDACAO_OK: 'Passaporte validado',
    PASSAPORTE_VALIDACAO_FALHA: 'Falha na validação do passaporte',
    PASSAPORTE_SESSAO_CRIADA: 'Sessão de passaporte criada',
    PASSAPORTE_CONFIRMACAO_RETIRADA: 'Confirmação de retirada (passaporte)',
  };
  return (tipo && map[tipo]) || tipo || '—';
}