import { of } from 'rxjs';
import { buscarItensSolicitanteChamado } from './chamado-solicitante-busca.util';
import { ChamadosService } from './chamados.service';

describe('chamado-solicitante-busca.util', () => {
  it('não consulta API com menos de 3 caracteres', (done) => {
    const chamados = {
      listarSolicitantesElegiveis: jasmine.createSpy('listar'),
    } as unknown as ChamadosService;
    buscarItensSolicitanteChamado(chamados, 'ab').subscribe(r => {
      expect(r).toEqual({ items: [], totalCount: 0 });
      expect(chamados.listarSolicitantesElegiveis).not.toHaveBeenCalled();
      done();
    });
  });

  it('consulta apenas a primeira página e propaga totalCount', (done) => {
    const chamados = {
      listarSolicitantesElegiveis: jasmine.createSpy('listar').and.returnValue(
        of({
          totalCount: 150,
          items: [{ idVinculo: 1, idPessoa: 1, nome: 'A', linhaSecundaria: '' }],
        }),
      ),
    } as unknown as ChamadosService;
    buscarItensSolicitanteChamado(chamados, 'abc').subscribe(r => {
      expect(r.items.length).toBe(1);
      expect(r.totalCount).toBe(150);
      expect(chamados.listarSolicitantesElegiveis).toHaveBeenCalledTimes(1);
      expect(chamados.listarSolicitantesElegiveis).toHaveBeenCalledWith(1, 100, 'abc');
      done();
    });
  });
});
