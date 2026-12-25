import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import { AuditoriaDetalhe, AuditoriaFiltros, AuditoriaListaItem } from './auditoria.model';

@Injectable({ providedIn: 'root' })
export class AuditoriaService {
  private readonly baseUrl = `${environment.apiUrl}/auditoria`;

  constructor(private http: HttpClient) {}

  getPaged(page = 1, pageSize = 20, filtros?: AuditoriaFiltros): Observable<PagedResult<AuditoriaListaItem>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filtros?.dataInicio) params = params.set('dataInicio', filtros.dataInicio);
    if (filtros?.dataFim) params = params.set('dataFim', filtros.dataFim);
    if (filtros?.entidade?.trim()) params = params.set('entidade', filtros.entidade.trim());
    if (filtros?.entidadeId?.trim()) params = params.set('entidadeId', filtros.entidadeId.trim());
    if (filtros?.tipoOperacao) params = params.set('tipoOperacao', filtros.tipoOperacao);
    if (filtros?.acao?.trim()) params = params.set('acao', filtros.acao.trim());
    if (filtros?.idPessoaAtor) params = params.set('idPessoaAtor', filtros.idPessoaAtor);
    if (filtros?.origem) params = params.set('origem', filtros.origem);
    if (filtros?.modulo?.trim()) params = params.set('modulo', filtros.modulo.trim());
    return this.http.get<PagedResult<AuditoriaListaItem>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<AuditoriaDetalhe> {
    return this.http.get<AuditoriaDetalhe>(`${this.baseUrl}/${id}`);
  }

  listarResponsaveisParaFiltro(page: number, pageSize: number, filter: string): Observable<PagedResult<{ idPessoa: number; nome: string }>> {
    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize)
      .set('filter', filter);
    return this.http.get<PagedResult<{ idPessoa: number; nome: string }>>(`${this.baseUrl}/responsaveis`, { params });
  }
}