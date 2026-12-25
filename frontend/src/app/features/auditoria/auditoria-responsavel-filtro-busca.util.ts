import { map, Observable, of } from 'rxjs';
import { ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { AuditoriaService } from './auditoria.service';

const PAGE_SIZE_BUSCA = 100;

export interface AuditoriaResponsavelFiltroBuscaResultado {
  items: ComboboxOption[];
  totalCount: number;
}

/** Uma requisição por termo; isolamento multi-tenant no backend (vínculo ativo no condomínio). */
export function buscarResponsaveisFiltroAuditoria(
  service: AuditoriaService,
  query: string,
): Observable<AuditoriaResponsavelFiltroBuscaResultado> {
  const q = query.trim();
  if (q.length < 3) {
    return of({ items: [], totalCount: 0 });
  }
  return service.listarResponsaveisParaFiltro(1, PAGE_SIZE_BUSCA, q).pipe(
    map(page => ({
      items: (page.items ?? []).map(i => ({
        value: i.idPessoa,
        label: (i.nome?.trim() || String(i.idPessoa)),
      })),
      totalCount: page.totalCount ?? page.items?.length ?? 0,
    })),
  );
}