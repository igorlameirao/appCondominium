import { map, Observable, of } from 'rxjs';
import { ComboboxItem } from '../../shared/combobox-customizada/combobox-customizada.component';
import { ChamadosService } from './chamados.service';
import { rotuloComboboxSolicitanteChamado } from './chamado-solicitante-busca.util';

const PAGE_SIZE_BUSCA = 100;

export interface ChamadoSolicitanteFiltroBuscaResultado {
  items: ComboboxItem[];
  totalCount: number;
}

/** Uma requisição por termo; `totalCount` alimenta a pesquisa híbrida da combobox do filtro. */
export function buscarPessoasFiltroSolicitanteChamado(
  chamados: ChamadosService,
  query: string,
): Observable<ChamadoSolicitanteFiltroBuscaResultado> {
  const q = query.trim();
  if (q.length < 3) {
    return of({ items: [], totalCount: 0 });
  }
  return chamados.listarSolicitantesParaFiltro(1, PAGE_SIZE_BUSCA, q).pipe(
    map(page => ({
      items: (page.items ?? []).map(i => ({
        id: String(i.idPessoa),
        label: rotuloComboboxSolicitanteChamado(i.nome?.trim() || String(i.idPessoa), i.linhaSecundaria),
      })),
      totalCount: page.totalCount ?? page.items?.length ?? 0,
    })),
  );
}
