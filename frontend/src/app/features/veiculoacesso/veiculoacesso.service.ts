import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import {
  Presente,
  VeiculoAcessoPesquisa,
  VeiculoCancelamentoRequest,
  VeiculoEntradaRequest,
  VeiculoHistorico,
  VeiculoHistoricoDetalhe,
  VeiculoPainel,
  VeiculoPainelOperacional,
  VeiculoSaidaAvulsaRequest,
  VeiculoSaidaRequest,
} from '../veiculo/veiculo.model';

@Injectable({ providedIn: 'root' })
export class VeiculoAcessoService {
  private readonly base = `${environment.apiUrl}/veiculoacesso`;
  private readonly historicoBase = `${environment.apiUrl}/veiculohistorico`;

  constructor(private readonly http: HttpClient) {}

  painel(): Observable<VeiculoPainel> {
    return this.http.get<VeiculoPainel>(`${this.base}/painel`);
  }

  painelOperacional(): Observable<VeiculoPainelOperacional> {
    return this.http.get<VeiculoPainelOperacional>(`${this.base}/painel-operacional`);
  }

  presentes(): Observable<Presente[]> {
    return this.http.get<Presente[]>(`${this.base}/presentes`);
  }

  pesquisa(placa: string): Observable<VeiculoAcessoPesquisa> {
    const params = new HttpParams().set('placa', placa);
    return this.http.get<VeiculoAcessoPesquisa>(`${this.base}/pesquisa`, { params });
  }

  preChecarEntrada(body: VeiculoEntradaRequest): Observable<VeiculoAcessoPesquisa> {
    return this.http.post<VeiculoAcessoPesquisa>(`${this.base}/entrada/prechecagem`, body);
  }

  confirmarEntrada(body: VeiculoEntradaRequest): Observable<Presente> {
    return this.http.post<Presente>(`${this.base}/entrada`, body);
  }

  confirmarSaida(body: VeiculoSaidaRequest): Observable<void> {
    return this.http.post<void>(`${this.base}/saida`, body);
  }

  saidaAvulsa(body: VeiculoSaidaAvulsaRequest): Observable<VeiculoHistorico> {
    return this.http.post<VeiculoHistorico>(`${this.base}/saida-avulsa`, body);
  }

  cancelarEntrada(idMovimentacao: number, body: VeiculoCancelamentoRequest): Observable<void> {
    return this.http.delete<void>(`${this.base}/presentes/${idMovimentacao}`, { body });
  }

  listarHistorico(
    page: number,
    pageSize: number,
    opts?: { idUnidade?: number | null; idVeiculo?: number | null; placa?: string; saidaDe?: string; saidaAte?: string },
  ): Observable<PagedResult<VeiculoHistorico>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (opts?.idUnidade != null) params = params.set('idUnidade', opts.idUnidade);
    if (opts?.idVeiculo != null) params = params.set('idVeiculo', opts.idVeiculo);
    if (opts?.placa?.trim()) params = params.set('placa', opts.placa.trim());
    if (opts?.saidaDe) params = params.set('saidaDe', opts.saidaDe);
    if (opts?.saidaAte) params = params.set('saidaAte', opts.saidaAte);
    return this.http.get<PagedResult<VeiculoHistorico>>(this.historicoBase, { params });
  }

  cancelarSaida(idMovimentacao: number, body: VeiculoCancelamentoRequest): Observable<Presente> {
    return this.http.delete<Presente>(`${this.historicoBase}/${idMovimentacao}`, { body });
  }

  obterHistoricoDetalhe(idMovimentacao: number): Observable<VeiculoHistoricoDetalhe> {
    return this.http.get<VeiculoHistoricoDetalhe>(`${this.historicoBase}/${idMovimentacao}`);
  }
}