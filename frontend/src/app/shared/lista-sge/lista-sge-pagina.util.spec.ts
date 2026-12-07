import {
  SequenciaConsultaListaPaginada,
  ajustarTamanhoPaginaLista,
  respostaListaPaginadaCoerente,
} from './lista-sge-pagina.util';

describe('lista-sge-pagina.util', () => {
  describe('respostaListaPaginadaCoerente', () => {
    const pedido = { pagina: 1, tamanhoPagina: 10 };

    it('rejeita mais itens que o pageSize do pedido (cenário 12×10)', () => {
      const resposta = {
        page: 1,
        pageSize: 12,
        items: Array(12).fill({ id: 1 }),
      };
      expect(respostaListaPaginadaCoerente(pedido, resposta)).toBe(false);
    });

    it('rejeita pageSize da resposta diferente do pedido', () => {
      const resposta = {
        page: 1,
        pageSize: 12,
        items: Array(10).fill({}),
      };
      expect(respostaListaPaginadaCoerente(pedido, resposta)).toBe(false);
    });

    it('aceita resposta alinhada ao pedido', () => {
      const resposta = {
        page: 1,
        pageSize: 10,
        items: Array(10).fill({}),
      };
      expect(respostaListaPaginadaCoerente(pedido, resposta)).toBe(true);
    });
  });

  describe('SequenciaConsultaListaPaginada', () => {
    it('descarta resposta de consulta substituída', () => {
      const seq = new SequenciaConsultaListaPaginada();
      const primeiro = seq.iniciar(1, 12);
      const segundo = seq.iniciar(1, 10);
      expect(seq.aindaVigente(primeiro.sequencia)).toBe(false);
      expect(seq.aindaVigente(segundo.sequencia)).toBe(true);
    });
  });

  describe('ajustarTamanhoPaginaLista', () => {
    it('invoca carregar no microtask com o novo tamanho quando a capacidade exige consulta', async () => {
      const cargas: number[] = [];
      const ctx = {
        pagina: 1,
        total: 18,
        tamanhoPagina: 12,
        itens: Array(12).fill({}),
        carregar: (tamanho: number) => cargas.push(tamanho),
      };
      expect(ajustarTamanhoPaginaLista(ctx, 10)).toBe(true);
      expect(ctx.tamanhoPagina).toBe(10);
      expect(cargas).toEqual([]);
      await Promise.resolve();
      expect(cargas).toEqual([10]);
    });

    it('não agenda consulta (nem loading) quando já há itens suficientes para a nova capacidade', async () => {
      const cargas: number[] = [];
      const ctx = {
        pagina: 1,
        total: 40,
        tamanhoPagina: 10,
        itens: Array(12).fill({}),
        carregar: (tamanho: number) => cargas.push(tamanho),
      };
      expect(ajustarTamanhoPaginaLista(ctx, 12)).toBe(false);
      expect(ctx.tamanhoPagina).toBe(12);
      await Promise.resolve();
      expect(cargas).toEqual([]);
    });

    it('agenda consulta ao aumentar capacidade além dos itens já carregados', async () => {
      const cargas: number[] = [];
      const ctx = {
        pagina: 1,
        total: 40,
        tamanhoPagina: 8,
        itens: Array(8).fill({}),
        carregar: (tamanho: number) => cargas.push(tamanho),
      };
      expect(ajustarTamanhoPaginaLista(ctx, 14)).toBe(true);
      await Promise.resolve();
      expect(cargas).toEqual([14]);
    });
  });
});