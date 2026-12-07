import {
  calcularAlturaScrollMax,
  calcularCapacidadeLinhas,
  medirEspacoScrollListaEstrutural,
} from './lista-sge-viewport.util';

describe('lista-sge-viewport.util', () => {
  const thead = 34;
  const linhaPadrao = 32;
  const espacoAmplo = 500;

  it('mantém capacidade estável quando linhas altas existem no lote', () => {
    const capacidadeLinhaPadrao = calcularCapacidadeLinhas(espacoAmplo, thead, linhaPadrao);
    const capacidadeSeMax48 = calcularCapacidadeLinhas(espacoAmplo, thead, 48);
    expect(capacidadeLinhaPadrao).toBeGreaterThan(capacidadeSeMax48);
    expect(calcularCapacidadeLinhas(400, thead, linhaPadrao)).toBe(11);
  });

  it('calcula scroll max com soma das alturas reais renderizadas', () => {
    const alturas = Array(10).fill(32);
    alturas[3] = 44;
    alturas[7] = 44;
    const altura = calcularAlturaScrollMax(thead, linhaPadrao, 10, 7, espacoAmplo, alturas);
    expect(altura).toBe(thead + 32 * 8 + 44 * 2);
  });

  it('acomoda todos os itensNaPagina mesmo com capacidade menor (desync transitório)', () => {
    const alturas = Array(10).fill(linhaPadrao);
    const comDesync = calcularAlturaScrollMax(thead, linhaPadrao, 10, 7, espacoAmplo, alturas);
    const alturaFormulaAntigaMinCapacidade = Math.ceil(thead + Math.min(10, 7) * linhaPadrao);
    expect(comDesync).toBeGreaterThan(alturaFormulaAntigaMinCapacidade);
    expect(comDesync).toBe(thead + 10 * linhaPadrao);
  });

  it('limita ao teto útil quando há mais linhas que cabem na viewport', () => {
    const cheio = calcularAlturaScrollMax(thead, linhaPadrao, 18, 14, espacoAmplo);
    expect(cheio).toBe(espacoAmplo);
  });

  it('compacta altura com poucos registros (sem folga arbitrária)', () => {
    const compacto = calcularAlturaScrollMax(thead, linhaPadrao, 5, 18, espacoAmplo);
    expect(compacto).toBe(thead + 5 * linhaPadrao);
  });

  describe('medirEspacoScrollListaEstrutural', () => {
    it('não altera espacoScroll ao aumentar linhas no tbody', () => {
      const main = document.createElement('main');
      main.className = 'app-premium-main';
      Object.defineProperty(main, 'clientHeight', { configurable: true, value: 700 });

      const wrapper = document.createElement('div');
      wrapper.className = 'content-wrapper lst-wrapper';

      const page = document.createElement('div');
      page.className = 'lst-page';
      const cabecalho = document.createElement('header');
      cabecalho.className = 'lst-cabecalho';
      Object.defineProperty(cabecalho, 'offsetHeight', { value: 80 });
      page.appendChild(cabecalho);

      const painel = document.createElement('section');
      painel.className = 'lst-painel';
      const filtros = document.createElement('div');
      filtros.className = 'lst-filtros';
      Object.defineProperty(filtros, 'offsetHeight', { value: 52 });
      painel.appendChild(filtros);

      const scroll = document.createElement('div');
      scroll.className = 'lst-tabela__scroll';
      const tbody = document.createElement('tbody');
      for (let i = 0; i < 3; i++) {
        const tr = document.createElement('tr');
        Object.defineProperty(tr, 'offsetHeight', { value: 32 });
        tbody.appendChild(tr);
      }
      scroll.appendChild(tbody);
      painel.appendChild(scroll);

      const rodape = document.createElement('div');
      rodape.className = 'lst-rodape';
      Object.defineProperty(rodape, 'offsetHeight', { value: 44 });
      painel.appendChild(rodape);

      page.appendChild(painel);
      wrapper.appendChild(page);
      main.appendChild(wrapper);
      document.body.appendChild(main);

      const com3 = medirEspacoScrollListaEstrutural(wrapper).espacoScroll;
      for (let i = 0; i < 7; i++) {
        const tr = document.createElement('tr');
        Object.defineProperty(tr, 'offsetHeight', { value: 32 });
        tbody.appendChild(tr);
      }
      const com10 = medirEspacoScrollListaEstrutural(wrapper).espacoScroll;

      expect(com10).toBe(com3);
      main.remove();
    });
  });
});