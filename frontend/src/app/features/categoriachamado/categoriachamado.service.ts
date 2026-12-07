import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import { CategoriaChamado } from './categoriachamado.model';

@Injectable({ providedIn: 'root' })
export class CategoriaChamadoService {
  private readonly base = `${environment.apiUrl}/categoriachamado`;

  constructor(private readonly http: HttpClient) {}

  getPaged(page: number, pageSize: number, filter?: string, ativo?: boolean | null): Observable<PagedResult<CategoriaChamado>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter) params = params.set('filter', filter);
    if (ativo != null) params = params.set('ativo', ativo);
    return this.http.get<PagedResult<CategoriaChamado>>(this.base, { params });
  }

  getById(id: number | string): Observable<CategoriaChamado> {
    return this.http.get<CategoriaChamado>(`${this.base}/${id}`);
  }

  create(item: CategoriaChamado): Observable<CategoriaChamado> {
    return this.http.post<CategoriaChamado>(this.base, item);
  }

  update(item: CategoriaChamado): Observable<void> {
    return this.http.put<void>(`${this.base}/${item.idCategoriaChamado}`, item);
  }

  delete(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}