import { precisaRecarregarPaginaAuditoriaAposCapacidadeViewport } from './auditoria-list-pagina.util';

describe('auditoria-list-pagina (viewport)', () => {
  it('não pula reload quando faltam itens para preencher a capacidade', () => {
    expect(
      precisaRecarregarPaginaAuditoriaAposCapacidadeViewport({
        tamanhoAnterior: 10,
        novaCapacidade: 18,
        itensCarregados: 10,
        totalRegistros: 100,
      }),
    ).toBe(true);
  });

  it('pula reload quando a página já carregou itens suficientes para a nova capacidade', () => {
    expect(
      precisaRecarregarPaginaAuditoriaAposCapacidadeViewport({
        tamanhoAnterior: 10,
        novaCapacidade: 18,
        itensCarregados: 20,
        totalRegistros: 100,
      }),
    ).toBe(false);
  });

  it('não pula reload quando o total é menor que a capacidade mas faltam linhas carregadas', () => {
    expect(
      precisaRecarregarPaginaAuditoriaAposCapacidadeViewport({
        tamanhoAnterior: 10,
        novaCapacidade: 18,
        itensCarregados: 12,
        totalRegistros: 15,
      }),
    ).toBe(true);
  });

  it('pula reload quando todos os registros já estão na página', () => {
    expect(
      precisaRecarregarPaginaAuditoriaAposCapacidadeViewport({
        tamanhoAnterior: 10,
        novaCapacidade: 18,
        itensCarregados: 15,
        totalRegistros: 15,
      }),
    ).toBe(false);
  });

  it('não trata redução de capacidade (reload fica a cargo do util SGE)', () => {
    expect(
      precisaRecarregarPaginaAuditoriaAposCapacidadeViewport({
        tamanhoAnterior: 20,
        novaCapacidade: 12,
        itensCarregados: 20,
        totalRegistros: 100,
      }),
    ).toBe(true);
  });
});