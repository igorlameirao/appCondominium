/** Valores internos dos modos (não são índices). Ordem = layout visual dos cartões. */
export type ModoRetiradaValor = 'destinatario' | 'terceiro' | 'passaporte';

export const SEQUENCIA_MODOS_RETIRADA_VISUAL: readonly ModoRetiradaValor[] = [
  'destinatario',
  'terceiro',
  'passaporte',
];

export function modoRetiradaAdjacenteCircular(
  modoAtual: ModoRetiradaValor,
  passo: 1 | -1,
): ModoRetiradaValor {
  const idx = SEQUENCIA_MODOS_RETIRADA_VISUAL.indexOf(modoAtual);
  const len = SEQUENCIA_MODOS_RETIRADA_VISUAL.length;
  if (idx < 0 || len === 0) return SEQUENCIA_MODOS_RETIRADA_VISUAL[0];
  return SEQUENCIA_MODOS_RETIRADA_VISUAL[(idx + passo + len) % len];
}