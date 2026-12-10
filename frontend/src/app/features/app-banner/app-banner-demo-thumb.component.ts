import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppBannerPreviewCardComponent } from './app-banner-preview-card.component';
import { APP_BANNER_FORMATO } from './app-banner.model';
import {
  bannerPreviewSlotAspectRatio,
  BANNER_DEMO_ASSETS,
  BANNER_DEMO_CONTEUDO,
} from './app-banner.constants';

/** Miniatura escalada com o mesmo render do banner na prévia. */
@Component({
  selector: 'app-app-banner-demo-thumb',
  standalone: true,
  imports: [CommonModule, AppBannerPreviewCardComponent],
  template: `
    <div class="ab-dthumb"
      [class.ab-dthumb--arte]="modoArte"
      [class.ab-dthumb--compact]="compacto"
      [style.aspect-ratio]="aspectRatioCss">
      <div class="ab-dthumb__scale" *ngIf="!modoArte">
        <app-app-banner-preview-card
          [estiloVisual]="estiloVisual"
          [cor]="demo.cor"
          [cor2]="corSecundaria"
          [categoria]="demo.rotuloCategoria"
          [titulo]="demo.titulo"
          [subtitulo]="demo.subtitulo"
          [rotuloAcao]="demo.rotuloAcao"
          [iconeSub]="'settings'"
          [iconeLateral]="demo.iconeLateral"
          [previewLateral]="lateralUrl" />
      </div>
      <img *ngIf="modoArte" class="ab-dthumb__arte" [src]="arteUrl" alt="" />
    </div>
  `,
  styles: [`
    .ab-dthumb{height:76px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;overflow:hidden}
    .ab-dthumb--arte{border:0;background:#e2e8f0}
    .ab-dthumb__scale{height:140px;transform:scale(.54);transform-origin:top left;width:185%}
    .ab-dthumb__scale app-app-banner-preview-card{display:block;height:140px}
    .ab-dthumb__arte{width:100%;height:100%;object-fit:cover;display:block}
    .ab-dthumb--compact{
      width:100%;height:auto;min-height:2.75rem;position:relative;display:block;
      border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;overflow:hidden;
    }
    .ab-dthumb--compact.ab-dthumb--arte{border:1px solid #e2e8f0;background:#0f172a}
    .ab-dthumb--compact .ab-dthumb__scale{
      position:absolute;inset:0;width:100%;height:100%;transform:none;margin:0;
    }
    .ab-dthumb--compact .ab-dthumb__scale app-app-banner-preview-card{
      display:block;height:100%;width:100%;min-height:100%;
    }
    .ab-dthumb--compact .ab-dthumb__arte{
      position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;
    }
  `],
})
export class AppBannerDemoThumbComponent {
  readonly demo = BANNER_DEMO_CONTEUDO;

  @Input() formato: number = APP_BANNER_FORMATO.modeloPronto;
  @Input() estiloVisual = 1;
  @Input() lateralModo: 'icone' | 'imagem' = 'icone';
  /** Prévia real no card de estilo (opcional). */
  @Input() previewLateralDemo: string | null = null;
  /** Miniatura compacta com proporção do carrossel (formato na aba Conteúdo). */
  @Input() compacto = false;
  /** Substituir arte de demonstração (ex.: Natal no picker de formato). */
  @Input() arteDemoSrc: string | null = null;

  get modoArte(): boolean {
    return this.formato === APP_BANNER_FORMATO.arteCompleta;
  }

  get lateralUrl(): string | null {
    if (this.modoArte) return null;
    if (this.lateralModo !== 'imagem') return null;
    return this.previewLateralDemo || BANNER_DEMO_ASSETS.lateral;
  }

  get arteUrl(): string {
    return this.arteDemoSrc?.trim() || BANNER_DEMO_ASSETS.arte;
  }

  get corSecundaria(): string {
    return this.estiloVisual === 3 ? '#7c3aed' : this.demo.cor;
  }

  get aspectRatioCss(): string | null {
    if (!this.compacto) return null;
    const ar = bannerPreviewSlotAspectRatio();
    return `${ar}`;
  }
}