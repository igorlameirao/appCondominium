import { rotuloComboboxSolicitanteChamado } from './chamado-solicitante-busca.util';
import { buscarPessoasFiltroSolicitanteChamado } from './chamado-solicitante-filtro-busca.util';
import { of } from 'rxjs';

describe('buscarPessoasFiltroSolicitanteChamado', () => {
  it('monta label com linha secundária homologada', done => {
    const chamados = {
      listarSolicitantesParaFiltro: jasmine.createSpy('listar').and.returnValue(
        of({
          items: [
            {
              idPessoa: 1,
              nome: 'Maria',
              linhaSecundaria: 'Morador · Bloco A · 101',
            },
          ],
          totalCount: 1,
        }),
      ),
    } as unknown as import('./chamados.service').ChamadosService;

    buscarPessoasFiltroSolicitanteChamado(chamados, 'mar').subscribe(r => {
      expect(r.items[0].label).toBe(rotuloComboboxSolicitanteChamado('Maria', 'Morador · Bloco A · 101'));
      done();
    });
  });
});