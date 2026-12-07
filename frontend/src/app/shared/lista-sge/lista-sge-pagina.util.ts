import { estimarTamanhoPaginaInicial } from './lista-sge-viewport.util';

/** Tamanho inicial alinhado à altura útil da viewport (evita 1ª carga com 10 linhas). */
export const TAMANHO_PAGINA_LISTA_PADRAO = estimarTamanhoPaginaInicial();

/**
 * Agenda a 1ª carga da API após o layout (e o lstSgeViewport em AfterViewInit) estabilizar,
 * reduzindo flicker de pageSize e max-height na abertura da lista.
 */
export function agendarPrimeiraCargaLista(carregar: () => void): void {
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => carregar());
    });
    return;
  }
  setTimeout(carregar, 0);
}

/** Pedido de consulta paginada com sequência para descartar respostas obsoletas. */
export interface PedidoConsultaListaPaginada {
  pagina: number;
  tamanhoPagina: number;
  sequencia: number;
}

/** Incrementa sequência a cada consulta; só a última resposta deve atualizar a UI. */
export class SequenciaConsultaListaPaginada {
  private atual = 0;

  iniciar(pagina: number, tamanhoPagina: number): PedidoConsultaListaPaginada {
    this.atual += 1;
    return { pagina, tamanhoPagina, sequencia: this.atual };
  }

  aindaVigente(sequencia: number): boolean {
    return sequencia === this.atual;
  }
}

/** Resposta alinhada ao pedido (page, pageSize) e sem excesso de itens na página. */
export function respostaListaPaginadaCoerente(
  pedido: Pick<PedidoConsultaListaPaginada, 'pagina' | 'tamanhoPagina'>,
  resposta: { page: number; pageSize: number; items: unknown[] },
): boolean {
  if (resposta.page !== pedido.pagina) return false;
  if (resposta.pageSize !== pedido.tamanhoPagina) return false;
  const n = Array.isArray(resposta.items) ? resposta.items.length : 0;
  return n <= pedido.tamanhoPagina;
}

/** Estado mínimo de uma listagem SGE com paginação por API. */
export interface ListaComPaginaDinamica {
  pagina: number;
  total: number;
  tamanhoPagina: number;
  itens?: unknown[];
  /** Recebe o tamanho de página já gravado em `ctx.tamanhoPagina` (após microtask no reload). */
  carregar?: (tamanhoPagina: number) => void;
}

/**
 * Aplica novo tamanho de página calculado pelo viewport.
 * Ajusta a página atual se ficar fora do intervalo e agenda `carregar` só quando
 * a nova capacidade exige nova consulta. Retorna se a consulta foi agendada
 * (loading homologado apenas nesse caminho, via `carregar` → loadPage).
 */
export function ajustarTamanhoPaginaLista(ctx: ListaComPaginaDinamica, novo: number): boolean {
  if (!Number.isFinite(novo) || novo < 1) return false;
  const tamanho = Math.floor(novo);
  const anterior = ctx.tamanhoPagina;
  if (tamanho === anterior) return false;

  const maxPagina = Math.max(1, Math.ceil(ctx.total / tamanho) || 1);
  if (ctx.pagina > maxPagina) ctx.pagina = maxPagina;

  const itensCarregados = Array.isArray(ctx.itens) ? ctx.itens.length : 0;
  const precisaRecarregar =
    itensCarregados === 0 ||
    tamanho < anterior ||
    (tamanho > anterior && itensCarregados < tamanho);

  ctx.tamanhoPagina = tamanho;
  if (!precisaRecarregar) return false;

  const tamanhoParaCarga = tamanho;
  queueMicrotask(() => ctx.carregar?.(tamanhoParaCarga));
  return true;
}

/** Apenas limita a página atual ao total (listas paginadas no cliente). */
export function ajustarPaginaAoTamanho(ctx: { pagina: number; total: number; tamanhoPagina: number }): void {
  const maxPagina = Math.max(1, Math.ceil(ctx.total / ctx.tamanhoPagina) || 1);
  if (ctx.pagina > maxPagina) ctx.pagina = maxPagina;
}