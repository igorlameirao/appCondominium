import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import {
  CriarAutorizacaoRetiradaRequest,
  EncomendaAutorizacaoRetirada,
  EncomendaEvento,
  GuardaEncomendaDetalhe,
  GuardaEncomendaResumo,
  MoradorUnidadeLookup,
  PessoaAutorizacaoRetiradaLookup,
  PortariaEncomendaContagens,
  ReceberEncomendaRequest,
  RetirarEncomendaManualRequest,
  RetirarEncomendaManualLoteRequest,
  RetirarEncomendaManualLoteResponse,
  ValidarPassaporteRetiradaRequest,
  ValidarPassaporteRetiradaResponse,
  ConfirmarRetiradaPassaporteRequest,
} from './guardaencomenda.model';

@Injectable({ providedIn: 'root' })
export class GuardaEncomendaService {
  private readonly base = `${environment.apiUrl}/encomenda`;

  constructor(private readonly http: HttpClient) {}

  listarPendentes(): Observable<GuardaEncomendaResumo[]> {
    return this.http.get<GuardaEncomendaResumo[]>(`${this.base}/pendentes`);
  }

  obterContagensPortaria(): Observable<PortariaEncomendaContagens> {
    return this.http.get<PortariaEncomendaContagens>(`${this.base}/contagens`);
  }

  listarPaginado(params: {
    page: number;
    pageSize: number;
    situacao?: number | null;
    idUnidade?: number;
    idVinculoDestinatario?: number;
    codigo?: string;
  }): Observable<PagedResult<GuardaEncomendaResumo>> {
    let httpParams = new HttpParams()
      .set('page', params.page)
      .set('pageSize', params.pageSize);
    if (params.situacao != null) {
      httpParams = httpParams.set('situacao', params.situacao);
    }
    if (params.idUnidade != null) {
      httpParams = httpParams.set('idUnidade', params.idUnidade);
    }
    if (params.idVinculoDestinatario != null) {
      httpParams = httpParams.set('idVinculoDestinatario', params.idVinculoDestinatario);
    }
    const cod = params.codigo?.trim();
    if (cod) {
      httpParams = httpParams.set('codigo', cod);
    }
    return this.http.get<PagedResult<GuardaEncomendaResumo>>(`${this.base}/listagem`, { params: httpParams });
  }

  obter(idGuardaEncomenda: number | string): Observable<GuardaEncomendaDetalhe> {
    return this.http.get<GuardaEncomendaDetalhe>(`${this.base}/${idGuardaEncomenda}`);
  }

  listarEventos(idGuardaEncomenda: number | string): Observable<EncomendaEvento[]> {
    return this.http.get<EncomendaEvento[]>(`${this.base}/${idGuardaEncomenda}/eventos`);
  }

  moradoresPorUnidade(idUnidade: number): Observable<MoradorUnidadeLookup[]> {
    return this.http.get<MoradorUnidadeLookup[]>(`${this.base}/moradores-por-unidade/${idUnidade}`);
  }

  receber(request: ReceberEncomendaRequest): Observable<GuardaEncomendaDetalhe> {
    return this.http.post<GuardaEncomendaDetalhe>(`${this.base}/receber`, request);
  }

  retirarManual(idGuardaEncomenda: number | string, request: RetirarEncomendaManualRequest): Observable<unknown> {
    return this.http.post(`${this.base}/${idGuardaEncomenda}/retirar-manual`, request);
  }

  retirarManualLote(request: RetirarEncomendaManualLoteRequest): Observable<RetirarEncomendaManualLoteResponse> {
    return this.http.post<RetirarEncomendaManualLoteResponse>(`${this.base}/retirar-manual-lote`, request);
  }

  listarAutorizacoes(idVinculoConcedente?: number, situacao?: number): Observable<EncomendaAutorizacaoRetirada[]> {
    let params = new HttpParams();
    if (idVinculoConcedente != null) params = params.set('idVinculoConcedente', idVinculoConcedente);
    if (situacao != null) params = params.set('situacao', situacao);
    return this.http.get<EncomendaAutorizacaoRetirada[]>(`${this.base}/autorizacoes`, { params });
  }

  obterAutorizacao(idAutorizacao: number | string): Observable<EncomendaAutorizacaoRetirada> {
    return this.http.get<EncomendaAutorizacaoRetirada>(`${this.base}/autorizacoes/${idAutorizacao}`);
  }

  criarAutorizacao(request: CriarAutorizacaoRetiradaRequest): Observable<EncomendaAutorizacaoRetirada> {
    return this.http.post<EncomendaAutorizacaoRetirada>(`${this.base}/autorizacoes`, request);
  }

  revogarAutorizacao(idAutorizacao: number | string): Observable<EncomendaAutorizacaoRetirada> {
    return this.http.post<EncomendaAutorizacaoRetirada>(`${this.base}/autorizacoes/${idAutorizacao}/revogar`, {});
  }

  buscarPessoasAutorizacao(filter: string): Observable<PessoaAutorizacaoRetiradaLookup[]> {
    const params = new HttpParams().set('filter', filter);
    return this.http.get<PessoaAutorizacaoRetiradaLookup[]>(`${this.base}/autorizacoes/pessoas`, { params });
  }

  validarPassaporte(request: ValidarPassaporteRetiradaRequest): Observable<ValidarPassaporteRetiradaResponse> {
    return this.http.post<ValidarPassaporteRetiradaResponse>(`${this.base}/passaportes/validar`, request);
  }

  confirmarRetiradaPassaporte(request: ConfirmarRetiradaPassaporteRequest): Observable<unknown> {
    return this.http.post(`${this.base}/passaportes/confirmar-retirada`, request);
  }

  private fotoUrl(id: number | string): string {
    return `${this.base}/${id}/foto`;
  }

  temFoto(id: number | string): Observable<void> {
    return this.http.head<void>(this.fotoUrl(id));
  }

  baixarFoto(id: number | string): Observable<Blob> {
    return this.http.get(this.fotoUrl(id), { responseType: 'blob' });
  }

  enviarFoto(id: number | string, arquivo: File): Observable<void> {
    const dados = new FormData();
    dados.append('arquivo', arquivo, arquivo.name);
    return this.http.put<void>(this.fotoUrl(id), dados);
  }

  removerFoto(id: number | string): Observable<void> {
    return this.http.delete<void>(this.fotoUrl(id));
  }
}