import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CriarAutorizacaoRetiradaRequest,
  CriarAutorizacoesPontuaisRetiradaRequest,
  EditarAutorizacaoPermanenteRequest,
  EditarAutorizacaoPontualRequest,
  EmitirPassaporteRetiradaRequest,
  EncomendaAutorizacaoRetirada,
  GuardaEncomendaDetalhe,
  GuardaEncomendaResumo,
  MoradorEncomendaContagens,
  MoradorAutorizacaoDetalhe,
  PassaporteRetiradaConsultaMorador,
  PassaporteRetiradaEmitido,
  PassaporteRetiradaResumoMorador,
  PessoaAutorizacaoRetiradaLookup,
} from '../guardaencomenda/guardaencomenda.model';

/** API morador — [EncomendaMoradorController] (sem GUARDAENCOMENDA). */
@Injectable({ providedIn: 'root' })
export class MoradorEncomendaService {
  private readonly base = `${environment.apiUrl}/morador/encomendas`;

  constructor(private readonly http: HttpClient) {}

  obterContagens(): Observable<MoradorEncomendaContagens> {
    return this.http.get<MoradorEncomendaContagens>(`${this.base}/contagens`);
  }

  listar(situacao?: number): Observable<GuardaEncomendaResumo[]> {
    let params = new HttpParams();
    if (situacao != null) params = params.set('situacao', situacao);
    return this.http.get<GuardaEncomendaResumo[]>(this.base, { params });
  }

  obter(idGuardaEncomenda: number): Observable<GuardaEncomendaDetalhe> {
    return this.http.get<GuardaEncomendaDetalhe>(`${this.base}/${idGuardaEncomenda}`);
  }

  listarAutorizacoes(): Observable<EncomendaAutorizacaoRetirada[]> {
    return this.http.get<EncomendaAutorizacaoRetirada[]>(`${this.base}/autorizacoes`);
  }

  criarAutorizacao(body: CriarAutorizacaoRetiradaRequest): Observable<EncomendaAutorizacaoRetirada> {
    return this.http.post<EncomendaAutorizacaoRetirada>(`${this.base}/autorizacoes`, body);
  }

  criarAutorizacoesPontuais(
    body: CriarAutorizacoesPontuaisRetiradaRequest,
  ): Observable<EncomendaAutorizacaoRetirada[]> {
    return this.http.post<EncomendaAutorizacaoRetirada[]>(`${this.base}/autorizacoes/pontuais`, body);
  }

  revogarAutorizacao(idAutorizacao: number): Observable<EncomendaAutorizacaoRetirada> {
    return this.http.post<EncomendaAutorizacaoRetirada>(`${this.base}/autorizacoes/${idAutorizacao}/revogar`, {});
  }

  buscarPessoasAutorizacao(filter: string): Observable<PessoaAutorizacaoRetiradaLookup[]> {
    const params = new HttpParams().set('filter', filter);
    return this.http.get<PessoaAutorizacaoRetiradaLookup[]>(`${this.base}/autorizacoes/pessoas`, { params });
  }

  obterAutorizacao(idAutorizacao: number): Observable<MoradorAutorizacaoDetalhe> {
    return this.http.get<MoradorAutorizacaoDetalhe>(`${this.base}/autorizacoes/${idAutorizacao}`);
  }

  editarAutorizacaoPontual(body: EditarAutorizacaoPontualRequest): Observable<MoradorAutorizacaoDetalhe> {
    return this.http.put<MoradorAutorizacaoDetalhe>(`${this.base}/autorizacoes/pontuais`, body);
  }

  editarAutorizacaoPermanente(id: number, body: EditarAutorizacaoPermanenteRequest): Observable<MoradorAutorizacaoDetalhe> {
    return this.http.put<MoradorAutorizacaoDetalhe>(`${this.base}/autorizacoes/${id}/permanente`, body);
  }

  listarPassaportesAtivos(): Observable<PassaporteRetiradaResumoMorador[]> {
    return this.http.get<PassaporteRetiradaResumoMorador[]>(`${this.base}/passaportes/ativos`);
  }

  emitirPassaporte(body: EmitirPassaporteRetiradaRequest): Observable<PassaporteRetiradaEmitido> {
    return this.http.post<PassaporteRetiradaEmitido>(`${this.base}/passaportes`, body);
  }

  reemitirPassaporte(idPassaporte: number): Observable<PassaporteRetiradaEmitido> {
    return this.http.post<PassaporteRetiradaEmitido>(`${this.base}/passaportes/${idPassaporte}/reemitir`, {});
  }

  cancelarPassaporte(idPassaporte: number): Observable<void> {
    return this.http.post<void>(`${this.base}/passaportes/${idPassaporte}/cancelar`, {});
  }

  consultarPassaporte(idPassaporte: number): Observable<PassaporteRetiradaConsultaMorador> {
    return this.http.get<PassaporteRetiradaConsultaMorador>(`${this.base}/passaportes/${idPassaporte}`);
  }

  consultarPassaportePorEncomenda(idGuardaEncomenda: number): Observable<PassaporteRetiradaConsultaMorador> {
    return this.http.get<PassaporteRetiradaConsultaMorador>(`${this.base}/passaportes/por-encomenda/${idGuardaEncomenda}`);
  }
}