import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import { CadastroSituacaoDto } from '../veiculos/veiculo-catalogo.model';
import {
  VeiculoFabricante,
  VeiculoFabricanteCreateRequest,
  VeiculoFabricanteUpdateRequest,
} from './veiculofabricante.model';

@Injectable({ providedIn: 'root' })
export class VeiculoFabricanteService {
  private readonly base = `${environment.apiUrl}/veiculofabricante`;

  constructor(private readonly http: HttpClient) {}

  getPaged(
    page: number,
    pageSize: number,
    filter?: string,
    ativo?: boolean | null,
  ): Observable<PagedResult<VeiculoFabricante>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter) params = params.set('filter', filter);
    if (ativo != null) params = params.set('ativo', ativo);
    return this.http.get<PagedResult<VeiculoFabricante>>(this.base, { params });
  }

  listarAtivos(): Observable<VeiculoFabricante[]> {
    return this.http.get<VeiculoFabricante[]>(`${this.base}/ativos`);
  }

  getSituacao(nome: string): Observable<CadastroSituacaoDto> {
    const params = new HttpParams().set('nome', nome);
    return this.http.get<CadastroSituacaoDto>(`${this.base}/situacao`, { params });
  }

  getById(id: number | string): Observable<VeiculoFabricante> {
    return this.http.get<VeiculoFabricante>(`${this.base}/${id}`);
  }

  create(req: VeiculoFabricanteCreateRequest): Observable<VeiculoFabricante> {
    return this.http.post<VeiculoFabricante>(this.base, req);
  }

  update(id: number | string, req: VeiculoFabricanteUpdateRequest): Observable<VeiculoFabricante> {
    return this.http.put<VeiculoFabricante>(`${this.base}/${id}`, req);
  }

  delete(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}