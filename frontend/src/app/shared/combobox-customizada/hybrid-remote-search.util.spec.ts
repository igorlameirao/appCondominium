import {
  decideHybridRemoteSearch,
  filterHybridRemoteItems,
  hybridSearchTextMatches,
  HybridRemoteSearchSession,
  isHybridRemoteBatchComplete,
  isQueryWithinHybridLoadedScope,
  normalizeHybridSearchText,
} from './hybrid-remote-search.util';

describe('hybrid-remote-search.util', () => {
  it('normaliza acentuação para equivalência local/remota', () => {
    expect(normalizeHybridSearchText('Antônio')).toBe('antonio');
    expect(hybridSearchTextMatches('Santo Antônio', 'antonio')).toBeTrue();
  });

  it('lote completo quando items cobrem totalCount', () => {
    expect(isHybridRemoteBatchComplete(10, 10)).toBeTrue();
    expect(isHybridRemoteBatchComplete(10, 11)).toBeFalse();
    expect(isHybridRemoteBatchComplete(5, -1)).toBeTrue();
  });

  it('escopo cobre digitar e apagar no mesmo prefixo', () => {
    expect(isQueryWithinHybridLoadedScope('mari', 'mar')).toBeTrue();
    expect(isQueryWithinHybridLoadedScope('mar', 'mari')).toBeTrue();
    expect(isQueryWithinHybridLoadedScope('jos', 'mar')).toBeFalse();
  });

  it('decide clear abaixo do mínimo', () => {
    expect(
      decideHybridRemoteSearch({
        query: 'ab',
        minLength: 3,
        loaded: { query: 'abc', items: [{ id: 1 }], totalCount: 1 },
      }),
    ).toBe('clear');
  });

  it('decide local quando lote completo e termo no escopo', () => {
    expect(
      decideHybridRemoteSearch({
        query: 'mari',
        minLength: 3,
        loaded: {
          query: 'mar',
          items: [{ n: 'Maria' }, { n: 'Mario' }],
          totalCount: 2,
        },
      }),
    ).toBe('local');
  });

  it('decide remote quando lote incompleto e termo muda no escopo', () => {
    expect(
      decideHybridRemoteSearch({
        query: 'mari',
        minLength: 3,
        loaded: {
          query: 'mar',
          items: [{ n: 'Maria' }],
          totalCount: 50,
        },
      }),
    ).toBe('remote');
  });

  it('decide local (exibir) quando incompleto e termo idêntico ao carregado', () => {
    expect(
      decideHybridRemoteSearch({
        query: 'mar',
        minLength: 3,
        loaded: {
          query: 'mar',
          items: [{ n: 'Maria' }],
          totalCount: 50,
        },
      }),
    ).toBe('local');
  });

  it('decide remote fora do escopo mesmo com lote completo', () => {
    expect(
      decideHybridRemoteSearch({
        query: 'jos',
        minLength: 3,
        loaded: { query: 'mar', items: [{ n: 'Maria' }], totalCount: 1 },
      }),
    ).toBe('remote');
  });

  it('filtra itens pelo texto de busca', () => {
    const items = filterHybridRemoteItems(
      [{ label: 'Maria Silva' }, { label: 'José' }],
      'mar',
      i => i.label,
    );
    expect(items.map(i => i.label)).toEqual(['Maria Silva']);
  });

  it('filterLoaded no termo idêntico preserva lote remoto integral', () => {
    const session = new HybridRemoteSearchSession<{ label: string }>();
    const seq = session.beginRemote('xyz');
    expect(
      session.acceptRemote(seq, 'xyz', [{ label: 'ResultadoSemXyzNoRotulo' }], 1),
    ).toBeTrue();
    expect(session.filterLoaded('xyz', i => i.label).map(i => i.label)).toEqual([
      'ResultadoSemXyzNoRotulo',
    ]);
    expect(session.filterLoaded('xyzz', i => i.label)).toEqual([]);
  });

  it('sessão descarta aceite obsoleto e isola contexto', () => {
    const session = new HybridRemoteSearchSession<{ id: number }>();
    const seq1 = session.beginRemote('mar');
    expect(session.acceptRemote(seq1, 'mar', [{ id: 1 }], 1)).toBeTrue();
    session.setContext('outro');
    expect(session.getLoaded()).toBeNull();
    const seq2 = session.beginRemote('mar');
    expect(session.acceptRemote(seq1, 'mar', [{ id: 9 }], 1)).toBeFalse();
    expect(session.acceptRemote(seq2, 'mar', [{ id: 2 }], 1)).toBeTrue();
    expect(session.getLoaded()?.items[0].id).toBe(2);
  });

  it('cancelPendingRemote invalida sequência anterior', () => {
    const session = new HybridRemoteSearchSession<string>();
    const seq = session.beginRemote('abc');
    session.cancelPendingRemote();
    expect(session.acceptRemote(seq, 'abc', ['x'], 1)).toBeFalse();
  });
});
