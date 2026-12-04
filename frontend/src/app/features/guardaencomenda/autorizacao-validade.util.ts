/** Dia civil YYYY-MM-DD; a API grava fim 23:59:59.999 UTC nesse dia (sem fuso por condomínio). */
export type ModoValidadeAutorizacaoPermanente = 'indefinida' | 'comTermino';

export function autorizacaoExpiradaPorValidade(dataValidade?: string, agoraMs = Date.now()): boolean {
  if (!dataValidade?.trim()) return false;
  return new Date(dataValidade).getTime() < agoraMs;
}

export function dataTerminoNoPassado(dataYmd: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dataYmd.trim());
  if (!match) return true;
  const d = new Date(+match[1], +match[2] - 1, +match[3]);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return d.getTime() < hoje.getTime();
}

export function resolverDataValidadePermanente(
  modo: ModoValidadeAutorizacaoPermanente,
  dataValidade?: string,
): { ok: true; dataValidade?: string } | { ok: false; mensagem: string } {
  if (modo === 'indefinida') {
    return { ok: true, dataValidade: undefined };
  }
  const ymd = dataValidade?.trim();
  if (!ymd) {
    return { ok: false, mensagem: 'Informe a data de término da autorização.' };
  }
  if (dataTerminoNoPassado(ymd)) {
    return { ok: false, mensagem: 'A data de término não pode estar no passado.' };
  }
  return { ok: true, dataValidade: ymd };
}