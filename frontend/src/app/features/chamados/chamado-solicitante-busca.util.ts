import { map, Observable, of } from 'rxjs';
import { ComboboxItem } from '../../shared/combobox-customizada/combobox-customizada.component';
import { ChamadosService } from './chamados.service';
import { ChamadoSolicitanteOpcao } from './chamado.model';

const PAGE_SIZE_BUSCA = 100;

export interface ChamadoSolicitanteBuscaResultado {
  items: ComboboxItem[];
  totalCount: number;
}

export function rotuloComboboxSolicitanteChamado(nome: string, linhaSecundaria?: string | null): string {
  const sec = linhaSecundaria?.trim();
  return sec ? `${nome}\n${sec}` : nome;
}

function mapearItensSolicitante(items: ChamadoSolicitanteOpcao[]): ComboboxItem[] {
  return items.map(i => ({
    id: String(i.idVinculo),
    label: rotuloComboboxSolicitanteChamado(i.nome, i.linhaSecundaria),
  }));
}

/** Uma requisição por termo; `totalCount` alimenta a pesquisa híbrida da combobox. */
export function buscarItensSolicitanteChamado(
  chamados: ChamadosService,
  query: string,
): Observable<ChamadoSolicitanteBuscaResultado> {
  const q = query.trim();
  if (q.length < 3) {
    return of({ items: [], totalCount: 0 });
  }
  return chamados.listarSolicitantesElegiveis(1, PAGE_SIZE_BUSCA, q).pipe(
    map(page => ({
      items: mapearItensSolicitante(page.items ?? []),
      totalCount: page.totalCount ?? page.items?.length ?? 0,
    })),
  );
}
