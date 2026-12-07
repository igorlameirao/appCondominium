import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../../core/models/paged-result';
import {
  AbrirChamadoAdminRequest,
  ChamadoAberturaResult,
  ChamadoDetalhe,
  ChamadoFiltroAdmin,
  ChamadoNotificacaoCandidato,
  ChamadoNotificacaoDestinatarios,
  ChamadoOpcoesVisibilidade,
  ChamadoResumo,
  ChamadoSolicitanteOpcao,
} from './chamado.model';
import { appendAberturaChamadoForm, appendArquivosChamado } from './chamado-form-data.util';

@Injectable({ providedIn: 'root' })
export class ChamadosService {
  private readonly base = `${environment.apiUrl}/chamado`;

  constructor(private readonly http: HttpClient) {}

  listarAdmin(filtro: ChamadoFiltroAdmin): Observable<PagedResult<ChamadoResumo>> {
    let params = new HttpParams()
      .set('page', filtro.page ?? 1)
      .set('pageSize', filtro.pageSize ?? 20);
    if (filtro.protocolo?.trim()) params = params.set('protocolo', filtro.protocolo.trim());
    if (filtro.idPessoaAutor != null) params = params.set('idPessoaAutor', filtro.idPessoaAutor);
    if (filtro.idCategoriaChamado != null) params = params.set('idCategoriaChamado', filtro.idCategoriaChamado);
    if (filtro.situacao != null) params = params.set('situacao', filtro.situacao);
    if (filtro.periodoDe) params = params.set('periodoDe', filtro.periodoDe);
    if (filtro.periodoAte) params = params.set('periodoAte', filtro.periodoAte);
    if (filtro.idBloco != null) params = params.set('idBloco', filtro.idBloco);
    if (filtro.idUnidade != null) params = params.set('idUnidade', filtro.idUnidade);
    if (filtro.reaberturaPendente != null) params = params.set('reaberturaPendente', filtro.reaberturaPendente);
    return this.http.get<PagedResult<ChamadoResumo>>(`${this.base}/listagem`, { params });
  }

  obterAdmin(idChamado: number | string): Observable<ChamadoDetalhe> {
    return this.http.get<ChamadoDetalhe>(`${this.base}/${idChamado}`);
  }

  opcoesVisibilidadeAdmin(idVinculo: number): Observable<ChamadoOpcoesVisibilidade> {
    const params = new HttpParams().set('idVinculo', idVinculo);
    return this.http.get<ChamadoOpcoesVisibilidade>(`${this.base}/opcoes-visibilidade`, { params });
  }

  listarSolicitantesElegiveis(
    page: number,
    pageSize: number,
    filter?: string,
  ): Observable<PagedResult<ChamadoSolicitanteOpcao>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter?.trim()) params = params.set('filter', filter.trim());
    return this.http.get<PagedResult<ChamadoSolicitanteOpcao>>(`${this.base}/solicitantes-elegiveis`, { params });
  }

  listarSolicitantesParaFiltro(
    page: number,
    pageSize: number,
    filter?: string,
  ): Observable<PagedResult<ChamadoNotificacaoCandidato>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter?.trim()) params = params.set('filter', filter.trim());
    return this.http.get<PagedResult<ChamadoNotificacaoCandidato>>(`${this.base}/filtro-solicitantes`, { params });
  }

  abrirAdmin(
    req: AbrirChamadoAdminRequest,
    arquivos?: File[],
    idempotencyKey?: string,
  ): Observable<ChamadoAberturaResult> {
    if (!arquivos?.length) {
      return this.http.post<ChamadoAberturaResult>(this.base, req, {
        headers: this.headersIdempotencia(idempotencyKey),
      });
    }
    const fd = new FormData();
    appendAberturaChamadoForm(fd, req);
    appendArquivosChamado(fd, arquivos);
    return this.http.post<ChamadoAberturaResult>(this.base, fd, {
      headers: this.headersIdempotencia(idempotencyKey),
    });
  }

  confirmarRecebimento(idChamado: number | string, idVinculo?: number | null): Observable<void> {
    let params = new HttpParams();
    if (idVinculo != null) params = params.set('idVinculo', idVinculo);
    return this.http.post<void>(`${this.base}/${idChamado}/confirmar-recebimento`, {}, { params });
  }

  publicarAtualizacao(
    idChamado: number | string,
    mensagem: string,
    arquivos?: File[],
    idVinculo?: number | null,
    idempotencyKey?: string,
  ): Observable<unknown> {
    let params = new HttpParams();
    if (idVinculo != null) params = params.set('idVinculo', idVinculo);
    const headers = this.headersIdempotencia(idempotencyKey);
    if (!arquivos?.length) {
      return this.http.post(`${this.base}/${idChamado}/atualizacoes`, { mensagem }, { params, headers });
    }
    const fd = new FormData();
    fd.append('mensagem', mensagem);
    appendArquivosChamado(fd, arquivos);
    return this.http.post(`${this.base}/${idChamado}/atualizacoes`, fd, { params, headers });
  }

  alterarVisibilidade(idChamado: number | string, visibilidade: number, idVinculo?: number | null): Observable<void> {
    let params = new HttpParams();
    if (idVinculo != null) params = params.set('idVinculo', idVinculo);
    return this.http.patch<void>(`${this.base}/${idChamado}/visibilidade`, { visibilidade }, { params });
  }

  finalizar(
    idChamado: number | string,
    mensagem: string,
    arquivos?: File[],
    idVinculo?: number | null,
    idempotencyKey?: string,
  ): Observable<void> {
    let params = new HttpParams();
    if (idVinculo != null) params = params.set('idVinculo', idVinculo);
    const headers = this.headersIdempotencia(idempotencyKey);
    if (!arquivos?.length) {
      return this.http.post<void>(`${this.base}/${idChamado}/finalizar`, { mensagem }, { params, headers });
    }
    const fd = new FormData();
    fd.append('mensagem', mensagem);
    appendArquivosChamado(fd, arquivos);
    return this.http.post<void>(`${this.base}/${idChamado}/finalizar`, fd, { params, headers });
  }

  cancelarAdmin(idChamado: number | string, justificativa: string, idVinculo?: number | null): Observable<void> {
    let params = new HttpParams();
    if (idVinculo != null) params = params.set('idVinculo', idVinculo);
    return this.http.post<void>(`${this.base}/${idChamado}/cancelar`, { justificativa }, { params });
  }

  aprovarReabertura(idSolicitacao: number | string): Observable<void> {
    return this.http.post<void>(`${this.base}/reabertura/${idSolicitacao}/aprovar`, {});
  }

  rejeitarReabertura(idSolicitacao: number | string, justificativa: string): Observable<void> {
    return this.http.post<void>(`${this.base}/reabertura/${idSolicitacao}/rejeitar`, { justificativa });
  }

  obterDestinatariosNotificacao(): Observable<ChamadoNotificacaoDestinatarios> {
    return this.http.get<ChamadoNotificacaoDestinatarios>(`${this.base}/config/notificacao-destinatarios`);
  }

  salvarDestinatariosNotificacao(dto: ChamadoNotificacaoDestinatarios): Observable<void> {
    return this.http.put<void>(`${this.base}/config/notificacao-destinatarios`, dto);
  }

  buscarCandidatosDestinatario(termo?: string): Observable<ChamadoNotificacaoCandidato[]> {
    let params = new HttpParams();
    if (termo?.trim()) params = params.set('termo', termo.trim());
    return this.http.get<ChamadoNotificacaoCandidato[]>(`${this.base}/config/notificacao-destinatarios/candidatos`, {
      params,
    });
  }

  baixarAnexo(idAnexo: number | string): Observable<Blob> {
    return this.http.get(`${this.base}/anexos/${idAnexo}/conteudo`, { responseType: 'blob' });
  }

  private headersIdempotencia(chave?: string): HttpHeaders | undefined {
    if (!chave?.trim()) return undefined;
    return new HttpHeaders({ 'Idempotency-Key': chave.trim() });
  }
}