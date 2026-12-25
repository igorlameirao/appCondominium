import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import { CadastroSituacaoDto } from '../veiculos/veiculo-catalogo.model';
import {
  VeiculoModelo,
  VeiculoModeloCreateRequest,
  VeiculoModeloUpdateRequest,
} from './veiculomodelo.model';

@Injectable({ providedIn: 'root' })
export class VeiculoModeloService {
  private readonly base = `${environment.apiUrl}/veiculomodelo`;

  constructor(private readonly http: HttpClient) {}

  getPaged(
    page: number,
    pageSize: number,
    filter?: string,
    idVeiculoFabricante?: number | null,
    idVeiculoTipo?: number | null,
    ativo?: boolean | null,
  ): Observable<PagedResult<VeiculoModelo>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter) params = params.set('filter', filter);
    if (idVeiculoFabricante != null && idVeiculoFabricante > 0) {
      params = params.set('idVeiculoFabricante', idVeiculoFabricante);
    }
    if (idVeiculoTipo != null && idVeiculoTipo > 0) {
      params = params.set('idVeiculoTipo', idVeiculoTipo);
    }
    if (ativo != null) params = params.set('ativo', ativo);
    return this.http.get<PagedResult<VeiculoModelo>>(this.base, { params });
  }

  getSituacao(nome: string, idVeiculoFabricante: number): Observable<CadastroSituacaoDto> {
    let params = new HttpParams().set('nome', nome).set('idVeiculoFabricante', idVeiculoFabricante);
    return this.http.get<CadastroSituacaoDto>(`${this.base}/situacao`, { params });
  }

  getById(id: number | string): Observable<VeiculoModelo> {
    return this.http.get<VeiculoModelo>(`${this.base}/${id}`);
  }

  create(req: VeiculoModeloCreateRequest): Observable<VeiculoModelo> {
    return this.http.post<VeiculoModelo>(this.base, req);
  }

  update(id: number | string, req: VeiculoModeloUpdateRequest): Observable<VeiculoModelo> {
    return this.http.put<VeiculoModelo>(`${this.base}/${id}`, req);
  }

  delete(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}