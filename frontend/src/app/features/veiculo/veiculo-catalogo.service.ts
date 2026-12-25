import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  VeiculoFabricanteLookup,
  VeiculoModeloLookup,
  VeiculoTipoLookup,
} from './veiculo.model';

@Injectable({ providedIn: 'root' })
export class VeiculoCatalogoService {
  private readonly base = `${environment.apiUrl}/veiculo/catalogo`;

  constructor(private readonly http: HttpClient) {}

  tipos(operacional = false): Observable<VeiculoTipoLookup[]> {
    const path = operacional ? `${this.base}/tipos/operacional` : `${this.base}/tipos`;
    return this.http.get<VeiculoTipoLookup[]>(path);
  }

  fabricantes(operacional = false): Observable<VeiculoFabricanteLookup[]> {
    const path = operacional ? `${this.base}/fabricantes/operacional` : `${this.base}/fabricantes`;
    return this.http.get<VeiculoFabricanteLookup[]>(path);
  }

  modelos(
    idFabricante?: number | null,
    idTipo?: number | null,
    operacional = false,
  ): Observable<VeiculoModeloLookup[]> {
    let params = new HttpParams();
    if (idFabricante != null) params = params.set('idFabricante', idFabricante);
    if (idTipo != null) params = params.set('idTipo', idTipo);
    const path = operacional ? `${this.base}/modelos/operacional` : `${this.base}/modelos`;
    return this.http.get<VeiculoModeloLookup[]>(path, { params });
  }
}