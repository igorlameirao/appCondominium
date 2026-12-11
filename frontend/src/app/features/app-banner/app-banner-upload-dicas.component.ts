import { Component, Input } from '@angular/core';
import { BANNER_ARTE_CARROSSEL } from './app-banner.constants';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';

@Component({
  selector: 'app-app-banner-upload-dicas',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <aside class="ab-dicas" [class.ab-dicas--lista]="modo === 'lista'" aria-label="Orientações de imagem">
      <div class="ab-dicas__cab" *ngIf="modo !== 'lista'">
        <app-icone nome="info" [tamanho]="16" />
        <span>Dicas de imagem</span>
      </div>
      <ul>
        <li *ngFor="let d of dicasLista">{{ d }}</li>
      </ul>
    </aside>
  `,
  styles: [`
    .ab-dicas{padding:12px 14px;border-radius:8px;background:#f0f9ff;border:1px solid #bae6fd;font-size:12px;line-height:1.45;color:#0c4a6e;min-width:0}
    .ab-dicas--lista{padding:6px 8px;background:#f8fafc;border-color:#e2e8f0;color:#475569}
    .ab-dicas__cab{display:flex;align-items:center;gap:8px;font-weight:700;margin-bottom:8px}
    .ab-dicas ul{margin:0;padding-left:1.1rem}
    .ab-dicas li{margin:4px 0}
    .ab-dicas--lista ul{padding-left:1rem}
    .ab-dicas--lista li{margin:2px 0}
  `],
})
export class AppBannerUploadDicasComponent {
  @Input() lateral = true;
  @Input() modo: 'painel' | 'lista' | 'completo' = 'completo';

  get dicasLista(): string[] {
    const todas = this.dicas;
    if (this.modo === 'lista' && this.lateral) {
      return todas.slice(1);
    }
    return todas;
  }

  get dicas(): string[] {
    if (this.lateral) {
      return [
        'JPG, PNG ou WEBP · máx. 5 MB.',
        'Use boa iluminação e evite imagens desfocadas.',
        'Prefira enquadramento vertical na área lateral do card.',
        'Evite textos críticos nas bordas; o recorte pode variar nos carrosséis.',
      ];
    }
    return [
      'JPG, PNG ou WEBP · máx. 5 MB.',
      `Dimensão recomendada: ${BANNER_ARTE_CARROSSEL.rotuloDimensao} (proporção ${BANNER_ARTE_CARROSSEL.proporcaoTexto}), alinhada à altura efetiva dos carrosséis na Home mobile e no painel Início.`,
      'A imagem é exibida em tela cheia, sem textos sobrepostos.',
      'Ajuste o enquadramento somente se precisar reposicionar a arte.',
    ];
  }
}