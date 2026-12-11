import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AppBannerDetalhe,
  AppBannerImagemTipo,
  AppBannerListarResultado,
  AppBannerOrdenacaoItem,
  AppBannerSalvarRequest,
  AppBannerAtivosMoradorResposta,
} from './app-banner.model';

@Injectable({ providedIn: 'root' })
export class AppBannerService {
  private readonly base = `${environment.apiUrl}/app-banner`;

  constructor(private readonly http: HttpClient) {}

  listar(filtro: {
    situacao?: number | null;
    busca?: string;
    incluirArquivados?: boolean;
    pagina: number;
    tamanhoPagina: number;
  }): Observable<AppBannerListarResultado> {
    let params = new HttpParams()
      .set('pagina', filtro.pagina)
      .set('tamanhoPagina', filtro.tamanhoPagina);
    if (filtro.situacao != null) params = params.set('situacao', filtro.situacao);
    if (filtro.busca) params = params.set('busca', filtro.busca);
    if (filtro.incluirArquivados) params = params.set('incluirArquivados', 'true');
    return this.http.get<AppBannerListarResultado>(this.base, { params });
  }

  obter(id: number): Observable<AppBannerDetalhe> {
    return this.http.get<AppBannerDetalhe>(`${this.base}/${id}`);
  }

  criar(body: AppBannerSalvarRequest): Observable<AppBannerDetalhe> {
    return this.http.post<AppBannerDetalhe>(this.base, body);
  }

  atualizar(id: number, body: AppBannerSalvarRequest): Observable<AppBannerDetalhe> {
    return this.http.put<AppBannerDetalhe>(`${this.base}/${id}`, body);
  }

  duplicar(id: number): Observable<AppBannerDetalhe> {
    return this.http.get<AppBannerDetalhe>(`${this.base}/${id}/duplicar`);
  }

  definirSituacao(id: number, situacao: number): Observable<void> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    return this.http.patch<void>(`${this.base}/${id}/situacao`, situacao, { headers });
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  ordenar(itens: AppBannerOrdenacaoItem[]): Observable<void> {
    return this.http.put<void>(`${this.base}/ordenacao`, itens);
  }

  moverOrdem(idBanner: number, direcao: -1 | 1): Observable<void> {
    const params = new HttpParams().set('direcao', direcao);
    return this.http.patch<void>(`${this.base}/${idBanner}/ordem`, null, { params });
  }

  uploadStaging(sessao: string, tipo: AppBannerImagemTipo, arquivo: File): Observable<unknown> {
    const dados = new FormData();
    dados.append('arquivo', arquivo, arquivo.name);
    return this.http.put(`${this.base}/upload/${sessao}/${tipo}`, dados);
  }

  substituirImagem(idBanner: number, tipo: AppBannerImagemTipo, arquivo: File): Observable<unknown> {
    const dados = new FormData();
    dados.append('arquivo', arquivo, arquivo.name);
    return this.http.put(`${this.base}/${idBanner}/${tipo}`, dados);
  }

  /** Banners vigentes para o condomínio / público do usuário logado (mesmo contrato do app mobile). */
  listarAtivos(): Observable<AppBannerAtivosMoradorResposta> {
    return this.http.get<AppBannerAtivosMoradorResposta>(`${this.base}/ativos`);
  }

  baixarImagem(idBanner: number, tipo: AppBannerImagemTipo, versao?: number): Observable<Blob> {
    let params = new HttpParams();
    if (versao != null) params = params.set('v', versao);
    return this.http.get(`${this.base}/${idBanner}/${tipo}`, { params, responseType: 'blob' });
  }
}