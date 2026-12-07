const TAMANHO_PAGINA_MIN = 3;
const TAMANHO_PAGINA_MAX = 200;
const ALTURA_LINHA_FALLBACK = 32;
const ALTURA_THEAD_FALLBACK = 34;

/** Chrome fixo do shell + cabeçalho/filtros/rodapé da listagem (antes da medição DOM). */
const CHROME_VIEWPORT_ESTIMADO_PX = 418;
/** Painel de filtros expandido (`.lst-filtros__corpo` visível). */
const FILTROS_EXPANDIDOS_ESTIMADO_PX = 132;

export function estimarEspacoScrollViewport(filtrosRecolhidos = true): number {
  if (typeof window === 'undefined') return 0;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const extraFiltros = filtrosRecolhidos ? 0 : FILTROS_EXPANDIDOS_ESTIMADO_PX;
  return Math.max(0, vh - CHROME_VIEWPORT_ESTIMADO_PX - extraFiltros);
}

export function estimarTamanhoPaginaInicial(): number {
  const espaco = estimarEspacoScrollViewport();
  return calcularCapacidadeLinhas(espaco, ALTURA_THEAD_FALLBACK, ALTURA_LINHA_FALLBACK);
}

export function estimarAlturaScrollMaxInicial(
  linhas: number,
  filtrosRecolhidos = true,
): number | null {
  if (linhas <= 0) return null;
  const espaco = estimarEspacoScrollViewport(filtrosRecolhidos);
  const capacidade = calcularCapacidadeLinhas(espaco, ALTURA_THEAD_FALLBACK, ALTURA_LINHA_FALLBACK);
  return calcularAlturaScrollMax(
    ALTURA_THEAD_FALLBACK,
    ALTURA_LINHA_FALLBACK,
    linhas,
    capacidade,
    espaco,
  );
}

export type MedicaoListaSgeViewport = {
  capacidade: number;
  espacoScroll: number;
  alturaScrollMax: number | null;
  /** Altura representativa (1ª linha) — estável para cálculo de capacidade. */
  alturaLinha: number;
  alturaThead: number;
  /** Alturas reais de cada `<tr>` do corpo, na ordem do DOM. */
  alturasLinhasCorpo: number[];
};

/** Componentes da fórmula estrutural (debug / testes). */
export type DetalheMedicaoEspacoScrollLista = {
  espacoScroll: number;
  mainClientHeight: number;
  chromeWrapper: number;
  chromePage: number;
  chromePainelExcetoScroll: number;
  metodo: 'estrutural' | 'fallback_rect';
};

/** `localStorage.LST_SGE_VIEWPORT_DEBUG=1` — logs de medição no console. */
export function logListaSgeViewportDebug(evento: string, payload: Record<string, unknown>): void {
  if (typeof localStorage === 'undefined') return;
  if (localStorage.getItem('LST_SGE_VIEWPORT_DEBUG') !== '1') return;
  console.info('[lstSgeViewport]', evento, payload);
}

function alturaElemento(el: Element | null | undefined): number {
  if (!el) return 0;
  const html = el as HTMLElement;
  return html.offsetHeight || html.getBoundingClientRect().height;
}

/**
 * Soma alturas no painel exceto `.lst-tabela__scroll` (direto ou dentro de host de componente).
 * Não usar a altura do ancestral que envolve o scroll — isso incluiria a própria área rolável
 * no "chrome" e alimenta loop ResizeObserver ↔ max-height.
 */
function somarChromePainelExcetoScroll(painel: HTMLElement): number {
  const scroll = painel.querySelector('.lst-tabela__scroll');
  if (!scroll) {
    let total = 0;
    for (const filho of Array.from(painel.children)) {
      if (filho.classList.contains('lst-tabela__scroll')) continue;
      total += alturaElemento(filho);
    }
    return total;
  }

  let total = 0;
  const percorrer = (parent: Element): void => {
    for (const filho of Array.from(parent.children)) {
      if (filho === scroll) continue;
      if (filho.contains(scroll)) {
        percorrer(filho);
      } else {
        total += alturaElemento(filho);
      }
    }
  };
  percorrer(painel);
  return total;
}

/**
 * Calcula o espaço útil para a tabela da Central de Cobrança.
 * Não usa o topo do rodapé como limite inferior: com max-height já aplicado ao scroll,
 * o rodapé fica colado ao conteúdo e a medição antiga retornava ~1 linha (loop de capacidade).
 */
export function calcularEspacoScrollCentralCobranca(medidas: {
  scrollTop: number;
  limiteInferior: number;
  rodapeHeight: number;
  paddingPainelBottom: number;
  margemInferior: number;
}): number {
  const {
    scrollTop,
    limiteInferior,
    rodapeHeight,
    paddingPainelBottom,
    margemInferior,
  } = medidas;
  return Math.max(
    0,
    limiteInferior - scrollTop - rodapeHeight - paddingPainelBottom - margemInferior,
  );
}

/** Espaço vertical disponível para o corpo da tabela (inclui thead dentro do scroll). */
function medirEspacoScrollCentralCobranca(wrapper: HTMLElement): number {
  const scroll =
    (wrapper.querySelector(
      '.cc-col-principal .cc-card--pesquisa-resultado .lst-tabela__scroll, .cc-col-principal .cc-area-registros .lst-tabela__scroll',
    ) as HTMLElement | null) ??
    (wrapper.querySelector('.cc-col-principal .lst-tabela__scroll') as HTMLElement | null);
  if (!scroll) return 0;

  const scrollRect = scroll.getBoundingClientRect();
  const wrapperRect = wrapper.getBoundingClientRect();
  const coluna = scroll.closest('.cc-col-principal') as HTMLElement | null;
  const colunaBottom = coluna?.getBoundingClientRect().bottom ?? wrapperRect.bottom;
  const limiteInferior = Math.min(colunaBottom, wrapperRect.bottom);

  const painel = scroll.closest('.cc-card--tabela, .cc-card--pesquisa-resultado') as HTMLElement | null;
  const rodape = painel?.querySelector('.lst-rodape, .cc-rodape-tabela') as HTMLElement | null;
  const rodapeHeight = rodape ? rodape.getBoundingClientRect().height : 0;
  const paddingPainelBottom = painel
    ? parseFloat(getComputedStyle(painel).paddingBottom) || 0
    : 0;

  const ccPage = wrapper.querySelector('.cc-page') as HTMLElement | null;
  const margemInferior = ccPage ? parseFloat(getComputedStyle(ccPage).paddingBottom) || 0 : 0;

  return calcularEspacoScrollCentralCobranca({
    scrollTop: scrollRect.top,
    limiteInferior,
    rodapeHeight,
    paddingPainelBottom,
    margemInferior,
  });
}

/**
 * Espaço para a área rolável: altura de `.app-premium-main` menos chrome fixo
 * (cabeçalho, filtros, rodapé) — **sem** medir retângulos do tbody nem `wrapper.bottom`.
 */
export function medirEspacoScrollListaEstrutural(
  wrapper: HTMLElement,
): DetalheMedicaoEspacoScrollLista {
  const vazio: DetalheMedicaoEspacoScrollLista = {
    espacoScroll: 0,
    mainClientHeight: 0,
    chromeWrapper: 0,
    chromePage: 0,
    chromePainelExcetoScroll: 0,
    metodo: 'estrutural',
  };

  const main = wrapper.closest('.app-premium-main') as HTMLElement | null;
  const page = wrapper.querySelector('.lst-page') as HTMLElement | null;
  const painel = wrapper.querySelector('.lst-painel') as HTMLElement | null;
  if (!main || !page || !painel) return vazio;

  const wStyle = getComputedStyle(wrapper);
  const chromeWrapper = parseFloat(wStyle.paddingTop) + parseFloat(wStyle.paddingBottom);

  let chromePage = 0;
  chromePage += alturaElemento(page.querySelector(':scope > .lst-cabecalho'));
  chromePage += alturaElemento(page.querySelector(':scope > .lst-contexto'));
  const pageStyle = getComputedStyle(page);
  chromePage += parseFloat(pageStyle.paddingTop) + parseFloat(pageStyle.paddingBottom);

  const chromePainelExcetoScroll = somarChromePainelExcetoScroll(painel);
  const mainClientHeight = main.clientHeight;
  const espacoScroll = Math.max(
    0,
    mainClientHeight - chromeWrapper - chromePage - chromePainelExcetoScroll,
  );

  return {
    espacoScroll,
    mainClientHeight,
    chromeWrapper,
    chromePage,
    chromePainelExcetoScroll,
    metodo: 'estrutural',
  };
}

/** Fallback legado (testes sem shell): retângulos — não usar para capacidade em produção. */
function medirEspacoScrollListaFallbackRect(
  wrapper: HTMLElement,
  painel: HTMLElement,
): number {
  const scroll = wrapper.querySelector('.lst-tabela__scroll') as HTMLElement | null;
  if (!scroll) return 0;

  const rodape = painel.querySelector('.lst-rodape') as HTMLElement | null;
  const rodapeHeight = rodape?.getBoundingClientRect().height ?? 0;
  const paddingBottom = parseFloat(getComputedStyle(painel).paddingBottom) || 0;
  const scrollTop = scroll.getBoundingClientRect().top;
  const viewportBottom =
    typeof window !== 'undefined' && window.visualViewport
      ? window.visualViewport.offsetTop + window.visualViewport.height
      : typeof window !== 'undefined'
        ? window.innerHeight
        : 0;
  const main = wrapper.closest('.app-premium-main') as HTMLElement | null;
  const limiteInferior = main
    ? Math.min(main.getBoundingClientRect().bottom, viewportBottom)
    : viewportBottom;

  return Math.max(0, limiteInferior - scrollTop - rodapeHeight - paddingBottom);
}

export function medirEspacoScrollTabela(wrapper: HTMLElement): number {
  if (wrapper.classList.contains('cc-wrapper')) {
    return medirEspacoScrollCentralCobranca(wrapper);
  }

  const estrutural = medirEspacoScrollListaEstrutural(wrapper);
  if (estrutural.espacoScroll > 0) return estrutural.espacoScroll;

  const page = wrapper.querySelector('.lst-page') as HTMLElement | null;
  const painel = wrapper.querySelector('.lst-painel') as HTMLElement | null;
  if (!page || !painel) return 0;

  return medirEspacoScrollListaFallbackRect(wrapper, painel);
}

/** Detalhes completos da medição de espaço (capacidade / debug). */
export function detalharMedicaoEspacoScrollTabela(
  wrapper: HTMLElement,
): DetalheMedicaoEspacoScrollLista {
  if (wrapper.classList.contains('cc-wrapper')) {
    return {
      espacoScroll: medirEspacoScrollCentralCobranca(wrapper),
      mainClientHeight: 0,
      chromeWrapper: 0,
      chromePage: 0,
      chromePainelExcetoScroll: 0,
      metodo: 'fallback_rect',
    };
  }
  const estrutural = medirEspacoScrollListaEstrutural(wrapper);
  if (estrutural.espacoScroll > 0) return estrutural;
  const painel = wrapper.querySelector('.lst-painel') as HTMLElement | null;
  if (!painel) return estrutural;
  return {
    ...estrutural,
    espacoScroll: medirEspacoScrollListaFallbackRect(wrapper, painel),
    metodo: 'fallback_rect',
  };
}

export function medirAlturaThead(scroll: HTMLElement): number {
  const thead = scroll.querySelector('thead');
  if (thead) {
    const h = thead.getBoundingClientRect().height;
    if (h > 0) return h;
  }
  return ALTURA_THEAD_FALLBACK;
}

/** 1ª linha do corpo (ou heurística CSS) — não usar MAX de todas as linhas (badges inflam capacidade). */
export function medirAlturaLinha(scroll: HTMLElement): number {
  const linha = scroll.querySelector('tbody tr') as HTMLElement | null;
  if (linha) {
    const h = linha.getBoundingClientRect().height;
    if (h > 0) return h;
  }
  const grade = scroll.querySelector('.lst-grade, .cc-grade');
  if (grade) {
    const font = parseFloat(getComputedStyle(grade).fontSize) || 13;
    const td = scroll.querySelector('td, th');
    if (td) {
      const style = getComputedStyle(td);
      const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      return Math.max(ALTURA_LINHA_FALLBACK, pad + font * 1.35);
    }
  }
  return ALTURA_LINHA_FALLBACK;
}

export function medirAlturasLinhasCorpo(scroll: HTMLElement): number[] {
  const alturas: number[] = [];
  scroll.querySelectorAll('tbody tr').forEach(linha => {
    const h = (linha as HTMLElement).getBoundingClientRect().height;
    if (h > 0) alturas.push(h);
  });
  return alturas;
}

function somarAlturaCorpoTabela(
  itensNaPagina: number,
  alturaLinhaRepresentativa: number,
  alturasLinhasCorpo: number[],
): number {
  if (itensNaPagina <= 0) return 0;
  if (alturasLinhasCorpo.length === 0) {
    return itensNaPagina * alturaLinhaRepresentativa;
  }

  const linhasContadas = Math.min(itensNaPagina, alturasLinhasCorpo.length);
  let total = 0;
  for (let i = 0; i < linhasContadas; i++) {
    total += alturasLinhasCorpo[i];
  }
  if (linhasContadas < itensNaPagina) {
    total += (itensNaPagina - linhasContadas) * alturaLinhaRepresentativa;
  }
  return total;
}

export function calcularCapacidadeLinhas(
  espacoScroll: number,
  alturaThead: number,
  alturaLinha: number,
): number {
  if (espacoScroll <= 0 || alturaLinha <= 0) return TAMANHO_PAGINA_MIN;
  const corpo = Math.max(0, espacoScroll - alturaThead);
  const linhas = Math.floor(corpo / alturaLinha);
  return Math.min(TAMANHO_PAGINA_MAX, Math.max(TAMANHO_PAGINA_MIN, linhas));
}

/**
 * Altura máxima do `.lst-tabela__scroll`.
 * O corpo usa alturas reais das linhas renderizadas (ou estimativa × itensNaPagina);
 * o teto útil (`espacoScroll`) limita quando há mais registros que cabem na viewport.
 * `capacidade` permanece na assinatura para estimativas sem DOM (ver `estimarAlturaScrollMaxInicial`).
 */
export function calcularAlturaScrollMax(
  alturaThead: number,
  alturaLinhaRepresentativa: number,
  itensNaPagina: number,
  capacidade: number,
  espacoScroll: number,
  alturasLinhasCorpo: number[] = [],
): number | null {
  if (itensNaPagina <= 0) return null;
  void capacidade;

  const alturaCorpo = somarAlturaCorpoTabela(
    itensNaPagina,
    alturaLinhaRepresentativa,
    alturasLinhasCorpo,
  );
  const alturaConteudo = Math.ceil(alturaThead + alturaCorpo);
  const teto = espacoScroll > 0 ? Math.ceil(espacoScroll) : alturaConteudo;
  return Math.min(alturaConteudo, teto);
}

export function medirListaSgeViewport(
  wrapper: HTMLElement,
  itensNaPagina: number,
): MedicaoListaSgeViewport {
  const scroll =
    (wrapper.querySelector(
      '.cc-card--pesquisa-resultado .lst-tabela__scroll, .cc-area-registros .lst-tabela__scroll',
    ) as HTMLElement | null) ??
    (wrapper.querySelector('.lst-tabela__scroll, .cc-tabela__scroll') as HTMLElement | null);
  const espacoScroll = medirEspacoScrollTabela(wrapper);
  const alturaThead = scroll ? medirAlturaThead(scroll) : ALTURA_THEAD_FALLBACK;
  const alturaLinha = scroll ? medirAlturaLinha(scroll) : ALTURA_LINHA_FALLBACK;
  const alturasLinhasCorpo = scroll ? medirAlturasLinhasCorpo(scroll) : [];
  const capacidade = calcularCapacidadeLinhas(espacoScroll, alturaThead, alturaLinha);
  const alturaScrollMax = calcularAlturaScrollMax(
    alturaThead,
    alturaLinha,
    itensNaPagina,
    capacidade,
    espacoScroll,
    alturasLinhasCorpo,
  );

  return {
    capacidade,
    espacoScroll,
    alturaScrollMax,
    alturaLinha,
    alturaThead,
    alturasLinhasCorpo,
  };
}
