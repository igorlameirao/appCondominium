/**
 * Pesquisa híbrida remota + local (reutilizável, sem domínio de negócio).
 *
 * - Remoto a partir de `minLength` caracteres.
 * - Lote completo (`items.length >= totalCount`): refina localmente no escopo carregado.
 * - Lote incompleto ou termo fora do escopo: nova consulta remota.
 * - Apagar caracteres reutiliza o lote enquanto o termo permanecer no escopo.
 */

export type HybridRemoteSearchDecision = 'clear' | 'local' | 'remote';

export interface HybridRemoteSearchLoadedBatch<T> {
  /** Termo que originou o lote remoto. */
  query: string;
  items: readonly T[];
  totalCount: number;
}

export function normalizeHybridSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
}

export function hybridSearchTextMatches(candidate: string, query: string): boolean {
  const q = normalizeHybridSearchText(query);
  if (!q) return true;
  return normalizeHybridSearchText(candidate).includes(q);
}

export function isHybridRemoteBatchComplete(itemCount: number, totalCount: number): boolean {
  if (!Number.isFinite(totalCount) || totalCount < 0) {
    return true;
  }
  return itemCount >= totalCount;
}

/** Escopo: o termo atual e o carregado compartilham o mesmo prefixo (digitação/apagar). */
export function isQueryWithinHybridLoadedScope(currentQuery: string, loadedQuery: string): boolean {
  const cur = normalizeHybridSearchText(currentQuery);
  const loaded = normalizeHybridSearchText(loadedQuery);
  if (!cur || !loaded) return false;
  return cur.startsWith(loaded) || loaded.startsWith(cur);
}

export function decideHybridRemoteSearch(params: {
  query: string;
  minLength: number;
  loaded: HybridRemoteSearchLoadedBatch<unknown> | null;
}): HybridRemoteSearchDecision {
  const q = params.query.trim();
  if (q.length < Math.max(0, params.minLength)) {
    return 'clear';
  }
  const loaded = params.loaded;
  if (!loaded) {
    return 'remote';
  }
  if (!isQueryWithinHybridLoadedScope(q, loaded.query)) {
    return 'remote';
  }
  const complete = isHybridRemoteBatchComplete(loaded.items.length, loaded.totalCount);
  if (!complete) {
    if (normalizeHybridSearchText(q) === normalizeHybridSearchText(loaded.query)) {
      return 'local';
    }
    return 'remote';
  }
  return 'local';
}

export function filterHybridRemoteItems<T>(
  items: readonly T[],
  query: string,
  getSearchText: (item: T) => string,
): T[] {
  const q = query.trim();
  if (!q) return [...items];
  return items.filter(item => hybridSearchTextMatches(getSearchText(item), q));
}

/**
 * Sessão com isolamento de contexto e sequência para descartar respostas obsoletas.
 */
export class HybridRemoteSearchSession<T> {
  private loaded: HybridRemoteSearchLoadedBatch<T> | null = null;
  private contextKey: string | number | null = null;
  private pendingRemoteQuery: string | null = null;
  private seq = 0;

  get remoteSeq(): number {
    return this.seq;
  }

  getLoaded(): HybridRemoteSearchLoadedBatch<T> | null {
    return this.loaded;
  }

  setContext(key: string | number | null): void {
    if (key === this.contextKey) return;
    this.contextKey = key;
    this.reset();
  }

  reset(): void {
    this.loaded = null;
    this.pendingRemoteQuery = null;
    this.seq++;
  }

  decide(query: string, minLength: number): HybridRemoteSearchDecision {
    return decideHybridRemoteSearch({ query, minLength, loaded: this.loaded });
  }

  /** Cancela remoto pendente (ex.: passou a refinar localmente). */
  cancelPendingRemote(): void {
    this.pendingRemoteQuery = null;
    this.seq++;
  }

  beginRemote(query: string): number {
    this.pendingRemoteQuery = query.trim();
    this.seq++;
    return this.seq;
  }

  /**
   * Aceita lote remoto se a sequência ainda for a vigente.
   * @returns false se obsoleto
   */
  acceptRemote(seq: number, query: string, items: readonly T[], totalCount: number): boolean {
    if (seq !== this.seq) return false;
    const q = query.trim();
    if (
      this.pendingRemoteQuery != null &&
      normalizeHybridSearchText(this.pendingRemoteQuery) !== normalizeHybridSearchText(q)
    ) {
      return false;
    }
    this.loaded = {
      query: q,
      items: [...items],
      totalCount: Number.isFinite(totalCount) ? totalCount : items.length,
    };
    this.pendingRemoteQuery = null;
    return true;
  }

  /**
   * Termo idêntico ao da consulta remota: devolve o lote integral (critério do servidor).
   * Termo diferente no escopo: refina localmente com o mesmo critério de texto.
   */
  filterLoaded(query: string, getSearchText: (item: T) => string): T[] {
    const loaded = this.loaded;
    if (!loaded) return [];
    if (normalizeHybridSearchText(query) === normalizeHybridSearchText(loaded.query)) {
      return [...loaded.items];
    }
    return filterHybridRemoteItems(loaded.items, query, getSearchText);
  }
}
