import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { CondominioContextService } from '../../core/services/condominio-context.service';
import { PrevisaoTempoPainel } from './inicio-previsao-tempo.model';

@Injectable({ providedIn: 'root' })
export class InicioPrevisaoTempoService implements OnDestroy {
  private readonly subject = new BehaviorSubject<PrevisaoTempoPainel | null>(null);
  readonly previsao$ = this.subject.asObservable();

  private readonly carregandoSubject = new BehaviorSubject(false);
  readonly carregando$ = this.carregandoSubject.asObservable();

  private contextKey: string | null = null;
  private loading = false;

  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
    private readonly condominio: CondominioContextService,
  ) {
    this.condominio.condominioAlterado$.subscribe(() => this.invalidate());
  }

  ngOnDestroy(): void {
    this.subject.complete();
  }

  sync(): void {
    const id = this.auth.idCondominioEfetivo;
    if (!this.auth.isLoggedIn || id == null) {
      this.reset();
      return;
    }

    const key = String(id);
    if (this.loading || key === this.contextKey && this.subject.value != null) return;

    this.loading = true;
    this.carregandoSubject.next(true);
    this.http
      .get<PrevisaoTempoPainel>(`${environment.apiUrl}/painel/previsao-tempo`)
      .subscribe({
        next: dto => {
          this.loading = false;
          this.carregandoSubject.next(false);
          this.contextKey = key;
          this.subject.next(dto);
        },
        error: (err: unknown) => {
          this.loading = false;
          this.carregandoSubject.next(false);
          if (this.subject.value != null) return;
          this.subject.next({
            disponivel: false,
            fonte: 'MET Norway',
            motivoIndisponivel: mensagemErroPrevisao(err),
            dadoDesatualizado: false,
          });
        },
      });
  }

  invalidate(): void {
    this.contextKey = null;
    this.subject.next(null);
    this.sync();
  }

  private reset(): void {
    this.contextKey = null;
    this.subject.next(null);
    this.carregandoSubject.next(false);
  }
}

function mensagemErroPrevisao(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 404) {
      return 'Endpoint de previsão ainda não disponível na API em execução. Reinicie o backend para carregar a atualização.';
    }
    if (err.status === 0) {
      return 'Não foi possível contactar a API. Verifique se o backend está em execução.';
    }
    if (typeof err.error?.motivoIndisponivel === 'string' && err.error.motivoIndisponivel.trim()) {
      return err.error.motivoIndisponivel.trim();
    }
  }
  return 'Previsão indisponível no momento.';
}