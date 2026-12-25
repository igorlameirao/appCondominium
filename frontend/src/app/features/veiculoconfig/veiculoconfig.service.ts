import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { VeiculoConfig } from '../veiculo/veiculo.model';

@Injectable({ providedIn: 'root' })
export class VeiculoConfigService {
  private readonly base = `${environment.apiUrl}/veiculoconfig`;

  constructor(private readonly http: HttpClient) {}

  obter(): Observable<VeiculoConfig> {
    return this.http.get<VeiculoConfig>(this.base);
  }

  atualizar(body: VeiculoConfig): Observable<VeiculoConfig> {
    return this.http.put<VeiculoConfig>(this.base, body);
  }
}