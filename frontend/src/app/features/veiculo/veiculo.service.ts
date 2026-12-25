import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import {
  VeiculoCreateRequest,
  VeiculoDetalhe,
  VeiculoLista,
  VeiculoUpdateRequest,
} from './veiculo.model';

@Injectable({ providedIn: 'root' })
export class VeiculoService {
  private readonly base = `${environment.apiUrl}/veiculo`;

  constructor(private readonly http: HttpClient) {}

  getPaged(
    page: number,
    pageSize: number,
    opts?: { ativo?: boolean | null; idUnidade?: number | null; placa?: string },
  ): Observable<PagedResult<VeiculoLista>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (opts?.ativo != null) params = params.set('ativo', opts.ativo);
    if (opts?.idUnidade != null) params = params.set('idUnidade', opts.idUnidade);
    if (opts?.placa) params = params.set('placa', opts.placa);
    return this.http.get<PagedResult<VeiculoLista>>(this.base, { params });
  }

  getById(id: number): Observable<VeiculoDetalhe> {
    return this.http.get<VeiculoDetalhe>(`${this.base}/${id}`);
  }

  porPlaca(placa: string): Observable<VeiculoDetalhe | null> {
    return this.http.get<VeiculoDetalhe>(`${this.base}/placa/${encodeURIComponent(placa)}`).pipe(
      catchError(err => {
        if (err?.status === 404 || err?.status === 400) return of(null);
        return throwError(() => err);
      }),
    );
  }

  create(body: VeiculoCreateRequest): Observable<VeiculoDetalhe> {
    return this.http.post<VeiculoDetalhe>(this.base, body);
  }

  update(id: number, body: VeiculoUpdateRequest): Observable<VeiculoDetalhe> {
    return this.http.put<VeiculoDetalhe>(`${this.base}/${id}`, body);
  }
}