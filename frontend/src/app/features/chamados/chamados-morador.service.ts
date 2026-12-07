import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import {
  AbrirChamadoMoradorRequest,
  CategoriaChamadoResumoMorador,
  ChamadoAberturaResult,
  ChamadoDetalhe,
  ChamadoOpcoesVisibilidade,
  ChamadoResumo,
} from './chamado.model';
import { appendAberturaChamadoForm, appendArquivosChamado } from './chamado-form-data.util';

@Injectable({ providedIn: 'root' })
export class ChamadosMoradorService {
  private readonly base = `${environment.apiUrl}/morador/chamados`;

  constructor(private readonly http: HttpClient) {}

  listarMeus(page: number, pageSize: number): Observable<PagedResult<ChamadoResumo>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<ChamadoResumo>>(`${this.base}/meus`, { params });
  }

  listarPublicos(idVinculo: number, page: number, pageSize: number): Observable<PagedResult<ChamadoResumo>> {
    const params = new HttpParams()
      .set('idVinculo', idVinculo)
      .set('page', page)
      .set('pageSize', pageSize);
    return this.http.get<PagedResult<ChamadoResumo>>(`${this.base}/publicos`, { params });
  }

  listarAcompanhando(page: number, pageSize: number): Observable<PagedResult<ChamadoResumo>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<ChamadoResumo>>(`${this.base}/acompanhando`, { params });
  }

  listarCategorias(): Observable<CategoriaChamadoResumoMorador[]> {
    return this.http.get<CategoriaChamadoResumoMorador[]>(`${this.base}/categorias`);
  }

  opcoesVisibilidade(idVinculo: number): Observable<ChamadoOpcoesVisibilidade> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    return this.http.get<ChamadoOpcoesVisibilidade>(`${this.base}/opcoes-visibilidade`, { params });
  }

  obter(idChamado: number | string): Observable<ChamadoDetalhe> {
    return this.http.get<ChamadoDetalhe>(`${this.base}/${idChamado}`);
  }

  abrir(req: AbrirChamadoMoradorRequest, arquivos?: File[], idempotencyKey?: string): Observable<ChamadoAberturaResult> {
    const headers = idempotencyKey?.trim()
      ? new HttpHeaders({ 'Idempotency-Key': idempotencyKey.trim() })
      : undefined;
    if (!arquivos?.length) {
      return this.http.post<ChamadoAberturaResult>(this.base, req, { headers });
    }
    const fd = new FormData();
    appendAberturaChamadoForm(fd, req);
    appendArquivosChamado(fd, arquivos);
    return this.http.post<ChamadoAberturaResult>(this.base, fd, { headers });
  }

  cancelar(idChamado: number | string, idVinculo: number): Observable<void> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    return this.http.post<void>(`${this.base}/${idChamado}/cancelar`, {}, { params });
  }

  complementar(
    idChamado: number | string,
    mensagem: string,
    idVinculo: number,
    arquivos?: File[],
    idempotencyKey?: string,
  ): Observable<unknown> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    const headers = idempotencyKey?.trim()
      ? new HttpHeaders({ 'Idempotency-Key': idempotencyKey.trim() })
      : undefined;
    if (!arquivos?.length) {
      return this.http.post(`${this.base}/${idChamado}/complementos`, { mensagem }, { params, headers });
    }
    const fd = new FormData();
    fd.append('mensagem', mensagem);
    appendArquivosChamado(fd, arquivos);
    return this.http.post(`${this.base}/${idChamado}/complementos`, fd, { params, headers });
  }

  seguir(idChamado: number | string, idVinculo: number): Observable<void> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    return this.http.post<void>(`${this.base}/${idChamado}/seguir`, {}, { params });
  }

  deixarDeSeguir(idChamado: number | string, idVinculo: number): Observable<void> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    return this.http.post<void>(`${this.base}/${idChamado}/deixar-de-seguir`, {}, { params });
  }

  solicitarReabertura(
    idChamado: number | string,
    mensagem: string,
    idVinculo: number,
    arquivos?: File[],
    idempotencyKey?: string,
  ): Observable<{ idChamadoHistorico: number }> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    const headers = idempotencyKey?.trim()
      ? new HttpHeaders({ 'Idempotency-Key': idempotencyKey.trim() })
      : undefined;
    if (!arquivos?.length) {
      return this.http.post<{ idChamadoHistorico: number }>(
        `${this.base}/${idChamado}/solicitar-reabertura`,
        { mensagem },
        { params, headers },
      );
    }
    const fd = new FormData();
    fd.append('mensagem', mensagem);
    appendArquivosChamado(fd, arquivos);
    return this.http.post<{ idChamadoHistorico: number }>(
      `${this.base}/${idChamado}/solicitar-reabertura`,
      fd,
      { params, headers },
    );
  }
}