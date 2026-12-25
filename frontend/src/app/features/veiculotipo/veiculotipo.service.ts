import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import { VeiculoTipo } from './veiculotipo.model';

@Injectable({ providedIn: 'root' })
export class VeiculoTipoService {
  private readonly base = `${environment.apiUrl}/veiculotipo`;

  constructor(private readonly http: HttpClient) {}

  getPaged(page: number, pageSize: number, filter?: string, ativo?: boolean | null): Observable<PagedResult<VeiculoTipo>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter) params = params.set('filter', filter);
    if (ativo != null) params = params.set('ativo', ativo);
    return this.http.get<PagedResult<VeiculoTipo>>(this.base, { params });
  }

  listarAtivos(): Observable<VeiculoTipo[]> {
    return this.http.get<VeiculoTipo[]>(`${this.base}/ativos`);
  }

  getById(id: number | string): Observable<VeiculoTipo> {
    return this.http.get<VeiculoTipo>(`${this.base}/${id}`);
  }

  create(item: VeiculoTipo): Observable<VeiculoTipo> {
    return this.http.post<VeiculoTipo>(this.base, item);
  }

  update(item: VeiculoTipo): Observable<void> {
    return this.http.put<void>(`${this.base}/${item.idVeiculoTipo}`, item);
  }

  delete(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}