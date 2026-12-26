const PLACA_ANTIGA = /^[A-Z]{3}[0-9]{4}$/;
const PLACA_MERCOSUL = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;

/** Converte digitação/cola para maiúsculas (pt-BR), sem alterar validação posterior. */
export function entradaPlacaEmMaiusculas(valor: string | null | undefined): string {
  return (valor ?? '').toLocaleUpperCase('pt-BR');
}

function compactarPlaca(placa: string): string {
  return placa.replace(/[-\s]/g, '').toUpperCase();
}

/** Espelha `VeiculoPlacaUtil.Normalizar` (sem lançar em vazio). */
export function normalizarPlacaVeiculo(placa: string | null | undefined): string | null {
  const trimmed = (placa ?? '').trim();
  if (!trimmed) return null;
  const compact = compactarPlaca(trimmed);
  if (PLACA_ANTIGA.test(compact) || PLACA_MERCOSUL.test(compact)) return compact;
  return trimmed;
}

function ehPlacaPadraoNormalizada(placaNormalizada: string): boolean {
  const compact = compactarPlaca(placaNormalizada);
  return PLACA_ANTIGA.test(compact) || PLACA_MERCOSUL.test(compact);
}

/** Espelha `VeiculoPlacaUtil.ChaveComparacao` / `MesmaPlaca`. */
export function chaveComparacaoPlaca(placa: string | null | undefined): string {
  const norm = normalizarPlacaVeiculo(placa);
  if (norm == null) return '';
  if (ehPlacaPadraoNormalizada(norm)) return compactarPlaca(norm);
  return norm.trim();
}

export function mesmaPlacaVeiculo(a: string | null | undefined, b: string | null | undefined): boolean {
  const ka = chaveComparacaoPlaca(a);
  const kb = chaveComparacaoPlaca(b);
  if (!ka || !kb) return false;
  return ka.toLowerCase() === kb.toLowerCase();
}

/** Indica se vale consultar a placa na API (mesma regra de preenchimento mínimo do backend). */
export function placaPreenchidaParaConsulta(placa: string | null | undefined): boolean {
  const trimmed = (placa ?? '').trim();
  if (!trimmed) return false;
  const compact = compactarPlaca(trimmed);
  if (PLACA_ANTIGA.test(compact) || PLACA_MERCOSUL.test(compact)) return true;
  return trimmed.length >= 2;
}