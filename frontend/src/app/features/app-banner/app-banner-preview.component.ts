import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SafeHtml } from '@angular/platform-browser';
import { Icone } from '../../shared/icone';
import { AppBannerPreviewFrameComponent } from './app-banner-preview-frame.component';
import { AppBannerPreviewCardComponent } from './app-banner-preview-card.component';
import { APP_BANNER_FORMATO, APP_BANNER_TIPO_DESTINO } from './app-banner.model';
import {
  bannerPreviewSlotAlturaPx,
  BANNER_PREVIEW_SLOT,
  CATEGORIA_OPCOES,
  iconeBannerCategoria,
} from './app-banner.constants';
import {
  AppBannerFramingChave,
  estiloEnquadramentoPreview,
  lerEnquadramento,
} from './app-banner-framing.util';

@Component({
  selector: 'app-app-banner-preview',
  standalone: true,
  imports: [CommonModule, Icone, AppBannerPreviewFrameComponent, AppBannerPreviewCardComponent],
  template: `
    <aside class="ab-preview" aria-label="Prévia no aplicativo">
      <div class="ab-preview__toolbar">
        <span class="ab-preview__toolbar-titulo">Prévia</span>
        <div class="ab-preview__tema" role="group" aria-label="Tema da prévia">
          <button type="button" class="ab-preview__tema-btn" [class.ab-preview__tema-btn--ativa]="!temaEscuro"
            (click)="temaEscuro = false" title="Tema claro">
            <app-icone nome="sun" [tamanho]="16" />
          </button>
          <button type="button" class="ab-preview__tema-btn" [class.ab-preview__tema-btn--ativa]="temaEscuro"
            (click)="temaEscuro = true" title="Tema escuro" aria-label="Tema escuro">
            <svg class="ab-preview__moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2" aria-hidden="true">
              <path d="M12 3a7 7 0 1 0 9 9 9 9 0 0 1-9-9z" />
            </svg>
          </button>
        </div>
      </div>

      <div class="ab-preview__phone-wrap">
        <div class="ab-preview__phone" [class.ab-preview__phone--dark]="temaEscuro">
          <div class="ab-preview__screen">
            <div class="ab-preview__status" aria-hidden="true">
              <span class="ab-preview__hora">9:41</span>
              <span class="ab-preview__status-icons">
                <span class="ab-preview__sig"></span>
                <span class="ab-preview__bat"></span>
              </span>
            </div>
            <div class="ab-preview__island" aria-hidden="true"></div>
            <app-app-banner-preview-frame [dark]="temaEscuro" [accent]="corEfetiva">
              <div class="ab-preview__banner-slot" [style.height.px]="bannerAlturaPx">
                <ng-container *ngIf="formato === formatoArte; else cardBanner">
                  <div class="ab-preview__arte" *ngIf="urlArtePrevia; else arteVazia">
                    <img [src]="urlArtePrevia" alt="" [ngStyle]="estiloArteEfetivo"
                      [class.ab-preview__arte-img--contain]="!framingArteAtivo && !arteSomenteDemonstrativa"
                      [class.ab-preview__arte-img--demo]="arteSomenteDemonstrativa" />
                  </div>
                  <ng-template #arteVazia>
                    <div class="ab-preview__arte ab-preview__arte--placeholder">
                      <app-icone nome="image" [tamanho]="28" />
                    </div>
                  </ng-template>
                </ng-container>
                <ng-template #cardBanner>
                  <app-app-banner-preview-card
                    [estiloVisual]="estiloVisual"
                    [cor]="corEfetiva"
                    [cor2]="corSecundaria"
                    [categoria]="rotuloCategoria"
                    [titulo]="titulo"
                    [subtitulo]="subtitulo"
                    [rotuloAcao]="rotuloAcao"
                    [iconeSub]="iconeSubtitulo"
                    [iconeLateral]="iconeLateral"
                    [previewLateral]="previewLateral"
                    [estiloLateral]="estiloLateral" />
                </ng-template>
              </div>
            </app-app-banner-preview-frame>
          </div>
        </div>
      </div>
    </aside>
  `,
  styles: [`
    :host{display:block;min-width:0}
    .ab-preview{position:sticky;top:12px;display:flex;flex-direction:column;gap:10px;align-items:center;padding:14px 12px;border-radius:12px;border:1px solid #e2e8f0;background:linear-gradient(180deg,#f8fafc,#fff)}
    .ab-preview__toolbar{display:flex;align-items:center;justify-content:space-between;width:100%;max-width:300px}
    .ab-preview__toolbar-titulo{font-size:13px;font-weight:600;color:#64748b}
    .ab-preview__tema{display:inline-flex;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden}
    .ab-preview__tema-btn{width:36px;height:32px;border:0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .ab-preview__tema-btn--ativa{background:#f1f5f9;color:#0f172a}
    .ab-preview__phone-wrap{width:100%;max-width:300px}
    .ab-preview__phone{position:relative;border:3px solid #1e293b;border-radius:32px;background:linear-gradient(145deg,#334155,#0f172a);padding:7px 5px 6px;aspect-ratio:9/19.5;max-height:min(540px,76vh);display:flex;flex-direction:column;margin:0 auto;box-shadow:0 14px 32px rgba(15,23,42,.18),inset 0 0 0 1px rgba(255,255,255,.08)}
    .ab-preview__phone--dark{border-color:#334155;background:linear-gradient(145deg,#1e293b,#0f172a);box-shadow:0 10px 28px rgba(0,0,0,.35)}
    .ab-preview__screen{position:relative;flex:1;min-height:0;border-radius:22px;overflow:hidden;background:#f8fafc;display:flex;flex-direction:column}
    .ab-preview__status{position:absolute;top:6px;left:10px;right:10px;z-index:3;display:flex;align-items:center;justify-content:space-between;padding:0 4px;font-size:9px;font-weight:700;color:#0f172a;line-height:1}
    .ab-preview__status-icons{display:flex;align-items:center;gap:4px}
    .ab-preview__sig{width:12px;height:8px;border-radius:2px;background:linear-gradient(90deg,#0f172a 70%,transparent 70%)}
    .ab-preview__bat{width:14px;height:7px;border-radius:2px;border:1px solid #0f172a;position:relative}
    .ab-preview__bat::after{content:'';position:absolute;left:2px;top:1px;bottom:1px;width:8px;background:#0f172a;border-radius:1px}
    .ab-preview__island{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:4;width:52px;height:14px;border-radius:999px;background:#0f172a;opacity:.92}
    .ab-preview__phone--dark .ab-preview__status{color:#e2e8f0}
    .ab-preview__phone--dark .ab-preview__sig,.ab-preview__phone--dark .ab-preview__bat{border-color:#e2e8f0}
    .ab-preview__phone--dark .ab-preview__bat::after{background:#e2e8f0}
    .ab-preview__phone--dark .ab-preview__screen{background:#0b1220}
    .ab-preview__banner-slot{width:100%;flex-shrink:0}
    .ab-preview__arte img{width:100%;height:100%;display:block;object-fit:cover}
    .ab-preview__arte-img--contain{object-fit:contain!important;background:#f1f5f9}
    .ab-preview__arte--placeholder{height:100%;display:flex;align-items:center;justify-content:center;background:#f1f5f9;color:#64748b}
    .ab-preview__phone--dark .ab-preview__arte--placeholder{background:#1e293b}
    .ab-preview__arte{width:100%;height:100%;border-radius:12px;overflow:hidden;background:#e2e8f0}
    .ab-preview__arte-img--demo{object-fit:cover!important}
  `],
})
export class AppBannerPreviewComponent {
  readonly formatoArte = APP_BANNER_FORMATO.arteCompleta;

  @Input() formato: number = APP_BANNER_FORMATO.modeloPronto;
  @Input() titulo = '';
  @Input() subtitulo = '';
  @Input() rotuloAcao = '';
  @Input() codigoCategoria = 1;
  @Input() estiloVisual = 1;
  @Input() corDestaque = '';
  @Input() codigoIcone = '';
  @Input() previewLateral: string | null = null;
  @Input() previewArte: string | null = null;
  /** Somente prévia visual quando não há imagem real (não substitui validação de upload). */
  @Input() previewArteDemonstrativa: string | null = null;
  @Input() enquadramentoImagemJson: string | null = null;
  @Input() tipoDestino: number = APP_BANNER_TIPO_DESTINO.nenhuma;
  /** HTML já sanitizado para prévia (não usado no card da home; mantido para extensões). */
  @Input() descricaoPreview: SafeHtml | null = null;

  temaEscuro = false;

  get bannerAlturaPx(): number {
    return bannerPreviewSlotAlturaPx(BANNER_PREVIEW_SLOT.larguraRefPx);
  }

  get corEfetiva(): string {
    const c = (this.corDestaque ?? '').trim();
    return c || '#0e7490';
  }

  get corSecundaria(): string {
    if (this.estiloVisual !== 3) return this.corEfetiva;
    return '#7c3aed';
  }

  get rotuloCategoria(): string {
    return CATEGORIA_OPCOES.find(c => c.valor === this.codigoCategoria)?.rotulo ?? 'Destaque';
  }

  get iconeSubtitulo(): string {
    return this.resolverIcone('message-square');
  }

  get iconeLateral(): string {
    const cod = (this.codigoIcone ?? '').trim();
    return cod || iconeBannerCategoria(this.codigoCategoria);
  }

  get framingArteAtivo(): boolean {
    return this.framingAtivo('arteCompleta');
  }

  get estiloLateral(): Record<string, string> {
    return estiloEnquadramentoPreview(lerEnquadramento(this.enquadramentoImagemJson, 'lateral'));
  }

  get estiloArte(): Record<string, string> {
    const f = lerEnquadramento(this.enquadramentoImagemJson, 'arteCompleta');
    return estiloEnquadramentoPreview(f);
  }

  /** Imagem real tem prioridade; demonstração só na ausência de upload/persistida. */
  get urlArtePrevia(): string | null {
    const real = (this.previewArte ?? '').trim();
    if (real) return real;
    const demo = (this.previewArteDemonstrativa ?? '').trim();
    return demo || null;
  }

  get arteSomenteDemonstrativa(): boolean {
    return !(this.previewArte ?? '').trim() && !!(this.previewArteDemonstrativa ?? '').trim();
  }

  get estiloArteEfetivo(): Record<string, string> {
    if (this.arteSomenteDemonstrativa) return {};
    return this.estiloArte;
  }

  private framingAtivo(chave: AppBannerFramingChave): boolean {
    const f = lerEnquadramento(this.enquadramentoImagemJson, chave);
    return f.scale !== 1 || f.offsetX !== 0 || f.offsetY !== 0;
  }

  private resolverIcone(fallback: string): string {
    const cod = (this.codigoIcone ?? '').trim();
    return cod || iconeBannerCategoria(this.codigoCategoria) || fallback;
  }
}