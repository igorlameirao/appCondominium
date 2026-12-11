import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppBannerService } from '../app-banner/app-banner.service';
import { APP_BANNER_FORMATO, AppBannerImagemTipo } from '../app-banner/app-banner.model';
import { InicioBannerViewModel } from './inicio-banner.model';

@Injectable({ providedIn: 'root' })
export class InicioBannerImageCacheService {
  private readonly objectUrls = new Map<string, string>();

  constructor(private readonly banners: AppBannerService) {}

  clear(): void {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls.clear();
  }

  async hydrate(itens: InicioBannerViewModel[]): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (const item of itens) {
      if (item.isArteCompleta && item.temArteCompleta) {
        jobs.push(this.assignArte(item));
      } else if (item.formato === APP_BANNER_FORMATO.fotoPersonalizada && item.temImagemLateral) {
        jobs.push(this.assignLateral(item));
      }
    }
    await Promise.all(jobs);
  }

  private async assignLateral(item: InicioBannerViewModel): Promise<void> {
    item.urlLateral = await this.loadObjectUrl(item.idBanner, 'lateral', item.versaoConteudo);
  }

  private async assignArte(item: InicioBannerViewModel): Promise<void> {
    item.urlArte = await this.loadObjectUrl(item.idBanner, 'arte-completa', item.versaoConteudo);
  }

  private async loadObjectUrl(
    idBanner: number,
    tipo: AppBannerImagemTipo,
    versao: number,
  ): Promise<string | null> {
    const key = `${idBanner}:${tipo}:${versao}`;
    const cached = this.objectUrls.get(key);
    if (cached) return cached;
    try {
      const blob = await firstValueFrom(this.banners.baixarImagem(idBanner, tipo, versao));
      const url = URL.createObjectURL(blob);
      this.objectUrls.set(key, url);
      return url;
    } catch {
      return null;
    }
  }
}