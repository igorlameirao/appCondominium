import { map, Observable, of } from 'rxjs';
import { ComboboxItem } from '../../shared/combobox-customizada/combobox-customizada.component';
import { ChamadosService } from './chamados.service';
import { ChamadoNotificacaoCandidato } from './chamado.model';
import { rotuloComboboxSolicitanteChamado } from './chamado-solicitante-busca.util';

export interface ChamadoDestinatarioPessoaBuscaResultado {
  items: ComboboxItem[];
}

export function mapearCandidatosDestinatarioCombobox(
  lista: ChamadoNotificacaoCandidato[],
  jaSelecionados: ReadonlySet<number>,
): ComboboxItem[] {
  return lista
    .filter(p => !jaSelecionados.has(p.idPessoa))
    .map(p => ({
      id: String(p.idPessoa),
      label: rotuloComboboxSolicitanteChamado(p.nome, p.linhaSecundaria),
    }));
}

/** Busca remota homologada (rótulo em duas linhas quando a API envia linhaSecundaria). */
export function buscarPessoasDestinatarioChamado(
  chamados: ChamadosService,
  query: string,
  jaSelecionados: ReadonlySet<number>,
): Observable<ChamadoDestinatarioPessoaBuscaResultado> {
  const q = query.trim();
  if (q.length < 2) {
    return of({ items: [] });
  }
  return chamados.buscarCandidatosDestinatario(q).pipe(
    map(lista => ({
      items: mapearCandidatosDestinatarioCombobox(lista, jaSelecionados),
    })),
  );
}