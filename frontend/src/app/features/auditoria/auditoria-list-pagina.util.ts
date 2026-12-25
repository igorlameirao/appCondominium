import {
  calcularCapacidadeLinhas,
  estimarEspacoScrollViewport,
} from '../../shared/lista-sge/lista-sge-viewport.util';

/** Mesmos fallbacks de `lista-sge-pagina.util` / medição viewport. */
const ALTURA_LINHA_FALLBACK = 32;
const ALTURA_THEAD_FALLBACK = 34;

/**
 * Estimativa de pageSize alinhada ao estado inicial da lista de auditoria (filtros expandidos),
 * reduzindo 2ª requisição HTTP quando o viewport remede a capacidade após a 1ª carga.
 */
export function tamanhoPaginaInicialAuditoria(filtrosRecolhidos: boolean): number {
  const espaco = estimarEspacoScrollViewport(filtrosRecolhidos);
  return calcularCapacidadeLinhas(espaco, ALTURA_THEAD_FALLBACK, ALTURA_LINHA_FALLBACK);
}

/** Evita 2.º GET quando a 1.ª resposta já cobre a capacidade real do viewport (sem omitir página). */
export function precisaRecarregarPaginaAuditoriaAposCapacidadeViewport(ctx: {
  tamanhoAnterior: number;
  novaCapacidade: number;
  itensCarregados: number;
  totalRegistros: number;
}): boolean {
  if (ctx.novaCapacidade <= ctx.tamanhoAnterior) return true;
  return !podeApenasAtualizarPageSizeSemRecarga(ctx);
}

function podeApenasAtualizarPageSizeSemRecarga(ctx: {
  tamanhoAnterior: number;
  novaCapacidade: number;
  itensCarregados: number;
  totalRegistros: number;
}): boolean {
  if (ctx.itensCarregados <= 0) return false;
  if (ctx.novaCapacidade <= ctx.tamanhoAnterior) return false;
  if (ctx.itensCarregados >= ctx.totalRegistros) return true;
  if (ctx.itensCarregados < ctx.novaCapacidade) return false;
  const linhasNecessarias = Math.min(ctx.totalRegistros, ctx.novaCapacidade);
  return ctx.itensCarregados >= linhasNecessarias;
}