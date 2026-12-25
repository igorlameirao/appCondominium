import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import { Vaga, VagaSaveRequest } from '../veiculo/veiculo.model';

@Injectable({ providedIn: 'root' })
export class VagaService {
  private readonly base = `${environment.apiUrl}/vaga`;

  constructor(private readonly http: HttpClient) {}

  getPaged(
    page: number,
    pageSize: number,
    opts?: { idUnidade?: number | null; status?: number | null; codigo?: string },
  ): Observable<PagedResult<Vaga>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (opts?.idUnidade != null) params = params.set('idUnidade', opts.idUnidade);
    if (opts?.status != null) params = params.set('status', opts.status);
    if (opts?.codigo) params = params.set('codigo', opts.codigo);
    return this.http.get<PagedResult<Vaga>>(this.base, { params });
  }

  getById(id: number): Observable<Vaga> {
    return this.http.get<Vaga>(`${this.base}/${id}`);
  }

  create(body: VagaSaveRequest): Observable<Vaga> {
    return this.http.post<Vaga>(this.base, body);
  }

  update(id: number, body: VagaSaveRequest): Observable<Vaga> {
    return this.http.put<Vaga>(`${this.base}/${id}`, body);
  }
}