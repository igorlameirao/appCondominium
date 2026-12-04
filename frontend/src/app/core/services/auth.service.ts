import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, timeout, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { analyzeAccessToken, JwtAccessTokenLocalStatus } from '../utils/jwt-access-token.util';
import { CondominioContextService } from './condominio-context.service';
import { PermissionService } from './permission.service';
import { TenantHostService } from './tenant-host.service';
import { ToastService } from './toast.service';

export const SESSAO_EXPIRADA_AVISO_KEY = 'appcondominium-sessao-expirada';
const AREA_MORADOR_CACHE_KEY = 'appcondominium-area-morador-visivel';
/** Limite razoável para credenciais após inatividade (API/DB podem “acordar”). */
const AUTH_HTTP_TIMEOUT_MS = 45_000;

export interface LoginRequest {
  usuario: string;
  senha: string;
  idCondominio: number;
  idPerfil?: number;
}

export interface PerfilVinculo {
  idPerfil: number;
  nome: string;
}

export interface CondominioVinculo {
  idCondominio: number;
  nome: string;
  perfis: PerfilVinculo[];
  dominio?: string | null;
  enderecoResumo?: string | null;
}

export interface LoginResponse {
  token: string;
  idCondominio: number;
  perfil: string;
  nome: string;
  acessoTotal: boolean;
  permissoes: string[];
}

export interface MinhaUnidadeItem {
  idUnidade: number;
  descricao: string;
  /** IdVinculo do morador ativo na unidade, quando existir. */
  idVinculo?: number | null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenKey = 'token';
  private encerrandoSessao = false;
  private fluxoLoginRef = 0;

  constructor(
    private http: HttpClient,
    private router: Router,
    private condominioContext: CondominioContextService,
    private permissions: PermissionService,
    private tenantHost: TenantHostService,
    private toast: ToastService
  ) {}

  get token(): string | null {
    return sessionStorage.getItem(this.tokenKey);
  }

  get isLoggedIn(): boolean {
    const t = this.token;
    if (!t || this.statusTokenLocal(t) !== 'valid') return false;
    return this.idCondominioEfetivo != null;
  }

  /** Id do condomínio no storage ou no JWT (após restauração lazy). */
  get idCondominioEfetivo(): number | null {
    return this.condominioContext.idCondominio;
  }

  statusTokenLocal(token: string | null = this.token): JwtAccessTokenLocalStatus {
    return analyzeAccessToken(token).status;
  }

  /** Garante idCondominio no storage a partir do claim do JWT (reload / aba inativa). */
  restaurarContextoDoToken(): void {
    const t = this.token;
    if (!t || this.condominioContext.idCondominio != null) return;
    const id = analyzeAccessToken(t).payload?.idCondominio;
    if (id != null) this.condominioContext.setCondominio(id);
  }

  inicializarSessaoPersistida(): void {
    const t = this.token;
    if (!t) return;
    this.restaurarContextoDoToken();
    const status = this.statusTokenLocal(t);
    if (status === 'expired' || status === 'malformed') {
      this.encerrarSessaoPorExpiracao();
    }
  }

  get fluxoLoginAtivo(): boolean {
    return this.fluxoLoginRef > 0;
  }

  /** Evita que 401 tardios de sessão antiga interrompam uma nova tentativa de login. */
  iniciarFluxoLogin(): void {
    if (this.fluxoLoginRef === 0) {
      this.limparSessaoLocal();
    }
    this.fluxoLoginRef++;
  }

  finalizarFluxoLogin(): void {
    if (this.fluxoLoginRef > 0) this.fluxoLoginRef--;
  }

  possuiResiduosDeSessao(): boolean {
    const t = this.token;
    if (!t) return false;
    return this.statusTokenLocal(t) !== 'valid' || this.idCondominioEfetivo == null;
  }

  /** Remove JWT e contexto sem redirecionar (tela de login ou nova tentativa). */
  limparSessaoLocal(): void {
    sessionStorage.removeItem(this.tokenKey);
    sessionStorage.removeItem('perfil');
    sessionStorage.removeItem('nome');
    try {
      sessionStorage.removeItem(AREA_MORADOR_CACHE_KEY);
    } catch {
      /* ignora */
    }
    this.permissions.clear();
    this.condominioContext.clear();
    this.encerrandoSessao = false;
  }

  /** Chamado pelo interceptor em 401 (token rejeitado pela API). */
  encerrarSessaoPorExpiracao(): void {
    if (this.encerrandoSessao || this.fluxoLoginAtivo) return;
    if (!this.token) return;
    this.encerrandoSessao = true;
    try {
      sessionStorage.setItem(SESSAO_EXPIRADA_AVISO_KEY, '1');
    } catch {
      /* sessionStorage indisponível */
    }
    const path = this.router.url.split('?')[0].split('#')[0].toLowerCase();
    const emLogin = path === '/login' || path === '/entrar' || path.endsWith('/entrar');
    if (emLogin) {
      this.limparSessaoLocal();
      this.encerrandoSessao = false;
      return;
    }
    this.toast.showError('Sessão inválida ou expirada. Faça login novamente.');
    this.logout();
    this.encerrandoSessao = false;
  }

  consumirAvisoSessaoExpirada(): boolean {
    try {
      const pendente = sessionStorage.getItem(SESSAO_EXPIRADA_AVISO_KEY) === '1';
      if (pendente) sessionStorage.removeItem(SESSAO_EXPIRADA_AVISO_KEY);
      return pendente;
    } catch {
      return false;
    }
  }

  /** Claim NameIdentifier do JWT (IdPessoa). */
  get idPessoa(): number | undefined {
    const t = this.token;
    if (!t) return undefined;
    try {
      const payload = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const raw = payload['nameid'] ?? payload['sub'] ?? payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'];
      const id = Number(raw);
      return Number.isFinite(id) ? id : undefined;
    } catch {
      return undefined;
    }
  }

  login(req: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, req).pipe(
      timeout({
        first: AUTH_HTTP_TIMEOUT_MS,
        with: () =>
          throwError(() => ({
            status: 0,
            message: 'Tempo esgotado ao autenticar. A API pode estar lenta após inatividade — tente novamente.',
          })),
      }),
      tap(res => {
        sessionStorage.setItem(this.tokenKey, res.token);
        this.condominioContext.setCondominio(res.idCondominio);
        sessionStorage.setItem('perfil', res.perfil);
        sessionStorage.setItem('nome', res.nome);
        this.permissions.apply(res.acessoTotal, res.permissoes);
      })
    );
  }

  listarVinculos(usuario: string, senha: string): Observable<CondominioVinculo[]> {
    return this.http.post<CondominioVinculo[]>(`${environment.apiUrl}/auth/vinculos`, { usuario, senha }).pipe(
      timeout({
        first: AUTH_HTTP_TIMEOUT_MS,
        with: () =>
          throwError(() => ({
            status: 0,
            message: 'Tempo esgotado ao validar credenciais. A API pode estar lenta após inatividade — tente novamente.',
          })),
      })
    );
  }

  listCondominios(q?: string, usuario?: string): Observable<{ idCondominio: number; nome: string }[]> {
    let params = new HttpParams();
    if (q && q.length >= 3) params = params.set('q', q);
    if (usuario) params = params.set('usuario', usuario);
    return this.http.get<{ idCondominio: number; nome: string }[]>(
      `${environment.apiUrl}/auth/condominios`,
      { params }
    );
  }

  /** Vínculos ativos do usuário logado (inclui domínio quando cadastrado). */
  listarVinculosAtivos(): Observable<CondominioVinculo[]> {
    return this.http.get<CondominioVinculo[]>(`${environment.apiUrl}/auth/vinculos-ativos`);
  }

  /** Unidades com vínculo ativo no condomínio da sessão. */
  listarMinhasUnidades(): Observable<MinhaUnidadeItem[]> {
    return this.http.get<MinhaUnidadeItem[]>(`${environment.apiUrl}/auth/minhas-unidades`);
  }

  trocarCondominio(idCondominio: number): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/trocar-condominio`, { idCondominio }).pipe(
      tap(res => {
        sessionStorage.setItem(this.tokenKey, res.token);
        this.condominioContext.setCondominio(res.idCondominio);
        sessionStorage.setItem('perfil', res.perfil);
        sessionStorage.setItem('nome', res.nome);
        this.permissions.apply(res.acessoTotal, res.permissoes);
      })
    );
  }

  logout(): void {
    this.limparSessaoLocal();
    void this.router.navigate([this.tenantHost.loginPath]);
  }
}
