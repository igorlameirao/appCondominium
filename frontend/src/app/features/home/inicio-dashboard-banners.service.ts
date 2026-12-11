import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CondominioContextService } from '../../core/services/condominio-context.service';
import { AppBannerService } from '../app-banner/app-banner.service';
import { AppBannerAtivosMoradorResposta } from '../app-banner/app-banner.model';
import { filtrarBannersVigentes, mapAtivoParaInicioBanner, ordenarBanners } from './inicio-banner.mapper';
import { InicioBannerImageCacheService } from './inicio-banner-image-cache.service';
import { InicioBannerViewModel } from './inicio-banner.model';

const CACHE_TTL_MS = 15 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class InicioDashboardBannersService implements OnDestroy {
  private readonly itemsSubject = new BehaviorSubject<InicioBannerViewModel[]>([]);
  readonly items$ = this.itemsSubject.asObservable();

  private contextKey: string | null = null;
  private lastSuccessAt = 0;
  private cachedRevision: number | null = null;
  private loading = false;
  private revisionCheck = false;
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly api: AppBannerService,
    private readonly auth: AuthService,
    private readonly condominio: CondominioContextService,
    private readonly images: InicioBannerImageCacheService,
  ) {
    this.condominio.condominioAlterado$.subscribe(() => this.invalidateAndSync());
  }

  ngOnDestroy(): void {
    this.clearExpiryTimer();
    this.images.clear();
  }

  /** Carrega ou reutiliza cache (TTL 15 min), alinhado ao app mobile. */
  sync(force = false): void {
    const id = this.auth.idCondominioEfetivo;
    if (!this.auth.isLoggedIn || id == null) {
      this.resetState();
      return;
    }

    const key = String(id);
    const now = Date.now();
    const cacheValid =
      !force &&
      key === this.contextKey &&
      now - this.lastSuccessAt < CACHE_TTL_MS;

    if (this.loading) return;

    if (cacheValid) {
      if (this.revisionCheck) return;
      this.revisionCheck = true;
      this.api.listarAtivos().subscribe({
        next: res => {
          this.revisionCheck = false;
          const rev = Number(res.revision ?? 0);
          if (rev === this.cachedRevision) return;
          void this.aplicarResposta(res, key);
        },
        error: () => {
          this.revisionCheck = false;
        },
      });
      return;
    }

    this.loading = true;
    this.api.listarAtivos().subscribe({
      next: async res => {
        await this.aplicarResposta(res, key);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  private async aplicarResposta(res: AppBannerAtivosMoradorResposta, key: string): Promise<void> {
    const raw = (res.itens ?? []).map(mapAtivoParaInicioBanner);
    let next = ordenarBanners(filtrarBannersVigentes(raw));
    this.images.clear();
    await this.images.hydrate(next);
    next = ordenarBanners(filtrarBannersVigentes(next));
    this.contextKey = key;
    this.lastSuccessAt = Date.now();
    this.cachedRevision = Number(res.revision ?? 0);
    this.itemsSubject.next(next);
    this.scheduleExpiry(next);
  }

  invalidateAndSync(): void {
    this.contextKey = null;
    this.lastSuccessAt = 0;
    this.cachedRevision = null;
    this.clearExpiryTimer();
    this.images.clear();
    this.itemsSubject.next([]);
    this.sync(true);
  }

  private resetState(): void {
    this.contextKey = null;
    this.lastSuccessAt = 0;
    this.cachedRevision = null;
    this.clearExpiryTimer();
    this.images.clear();
    this.itemsSubject.next([]);
  }

  private scheduleExpiry(banners: InicioBannerViewModel[]): void {
    this.clearExpiryTimer();
    const now = Date.now();
    let nextMs: number | null = null;
    for (const b of banners) {
      if (!b.dataFimUtc) continue;
      const ms = b.dataFimUtc.getTime() - now;
      if (ms <= 0) continue;
      if (nextMs == null || ms < nextMs) nextMs = ms;
    }
    if (nextMs == null) return;
    this.expiryTimer = setTimeout(() => {
      const atual = filtrarBannersVigentes(this.itemsSubject.value);
      this.itemsSubject.next(atual);
      this.scheduleExpiry(atual);
    }, nextMs + 1000);
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer != null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}