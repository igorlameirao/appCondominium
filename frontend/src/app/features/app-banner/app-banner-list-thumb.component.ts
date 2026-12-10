import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import { AppBannerPreviewCardComponent } from './app-banner-preview-card.component';
import { AppBannerListItem, APP_BANNER_FORMATO } from './app-banner.model';
import { BANNER_DEMO_CONTEUDO } from './app-banner.constants';

@Component({
  selector: 'app-app-banner-list-thumb',
  standalone: true,
  imports: [CommonModule, Icone, AppBannerPreviewCardComponent],
  template: `
    <img *ngIf="imagemUrl" class="ab-list-thumb ab-list-thumb--img" [src]="imagemUrl" [alt]="alt" />
    <div *ngIf="!imagemUrl && exibirPreviewIcone" class="ab-list-thumb ab-list-thumb--preview" aria-hidden="true">
      <div class="ab-list-thumb__scale">
        <app-app-banner-preview-card
          [estiloVisual]="estiloVisual"
          [cor]="cor"
          [cor2]="corSecundaria"
          [categoria]="demo.rotuloCategoria"
          [titulo]="demo.titulo"
          [subtitulo]="demo.subtitulo"
          [rotuloAcao]="demo.rotuloAcao"
          [iconeSub]="'settings'"
          [iconeLateral]="iconeLateral"
          [previewLateral]="null" />
      </div>
    </div>
    <span *ngIf="!imagemUrl && !exibirPreviewIcone" class="ab-list-thumb ab-list-thumb--vazio" aria-hidden="true">
      <app-icone nome="image" [tamanho]="18" />
    </span>
  `,
  styles: [`
    .ab-list-thumb {
      width: 56px; height: 40px; border-radius: 4px; border: 1px solid #e2e8f0;
      background: #f1f5f9; display: block; overflow: hidden; box-sizing: border-box;
    }
    .ab-list-thumb--img { object-fit: cover; }
    .ab-list-thumb--vazio {
      display: flex; align-items: center; justify-content: center; color: #94a3b8;
    }
    .ab-list-thumb--preview { position: relative; padding: 0; }
    .ab-list-thumb__scale {
      position: absolute; inset: 0; height: 72px; width: 185%;
      transform: scale(0.556); transform-origin: top left;
    }
    .ab-list-thumb__scale app-app-banner-preview-card { display: block; height: 72px; }
  `],
})
export class AppBannerListThumbComponent {
  readonly demo = BANNER_DEMO_CONTEUDO;

  @Input({ required: true }) item!: AppBannerListItem;
  @Input() imagemUrl: string | null = null;
  @Input() alt = '';

  get exibirPreviewIcone(): boolean {
    if (this.item.formato === APP_BANNER_FORMATO.arteCompleta) return false;
    return !this.item.temImagemLateral;
  }

  get estiloVisual(): number {
    return this.item.estiloVisual ?? 1;
  }

  get cor(): string {
    const c = (this.item.corDestaque ?? '').trim();
    return c || this.demo.cor;
  }

  get corSecundaria(): string {
    return this.estiloVisual === 3 ? '#7c3aed' : this.cor;
  }

  get iconeLateral(): string {
    const i = (this.item.codigoIcone ?? '').trim();
    return i || this.demo.iconeLateral;
  }
}