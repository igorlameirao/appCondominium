import {
  processarErroConsultaPaginada,
  processarSucessoConsultaPaginada,
  type HostConsultaPaginadaLista,
} from './lista-sge-consulta-paginada.util';
import { iniciarConsultaLista } from './lista-sge-carregamento.util';
import { SequenciaConsultaListaPaginada } from './lista-sge-pagina.util';

describe('lista-sge-consulta-paginada.util', () => {
  function host(): HostConsultaPaginadaLista<{ id: number }> {
    return {
      loading: false,
      erroCarregamento: null,
      paged: {
        items: [{ id: 1 }],
        totalCount: 5,
        totalPages: 1,
        page: 2,
        pageSize: 10,
        hasPreviousPage: true,
        hasNextPage: false,
      },
      page: 2,
      pageSize: 10,
      sequenciaConsulta: new SequenciaConsultaListaPaginada(),
    };
  }

  it('sucesso atualiza paged, page e pageSize juntos', () => {
    const h = host();
    iniciarConsultaLista(h, 'paginar');
    const pedido = h.sequenciaConsulta.iniciar(3, 10);
    processarSucessoConsultaPaginada(h, pedido, {
      items: [{ id: 9 }],
      totalCount: 25,
      totalPages: 3,
      page: 3,
      pageSize: 10,
      hasPreviousPage: true,
      hasNextPage: false,
    });
    expect(h.page).toBe(3);
    expect(h.pageSize).toBe(10);
    expect(h.paged?.items[0].id).toBe(9);
    expect(h.loading).toBeFalse();
  });

  it('sucesso obsoleto preserva paginação exibida', () => {
    const h = host();
    const pedido1 = h.sequenciaConsulta.iniciar(3, 10);
    h.sequenciaConsulta.iniciar(4, 10);
    processarSucessoConsultaPaginada(h, pedido1, {
      items: [{ id: 99 }],
      totalCount: 40,
      totalPages: 4,
      page: 3,
      pageSize: 10,
      hasPreviousPage: true,
      hasNextPage: true,
    });
    expect(h.page).toBe(2);
    expect(h.paged?.items[0].id).toBe(1);
  });

  it('erro não altera paged nem página', () => {
    const h = host();
    const pedido = h.sequenciaConsulta.iniciar(3, 10);
    iniciarConsultaLista(h, 'paginar');
    processarErroConsultaPaginada(h, pedido, { status: 500 });
    expect(h.page).toBe(2);
    expect(h.paged?.items[0].id).toBe(1);
    expect(h.loading).toBeFalse();
    expect(h.erroCarregamento).toBeTruthy();
  });
});