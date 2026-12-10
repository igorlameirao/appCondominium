import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import {
  BANNER_ARTE_CARROSSEL,
  BANNER_DEMO_ASSETS,
  BANNER_FORMATO_THUMB_ASPECT,
  FORMATO_OPCOES_DETALHE,
} from './app-banner.constants';
import { APP_BANNER_FORMATO } from './app-banner.model';

@Component({
  selector: 'app-app-banner-formato-picker',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <fieldset class="ab-fmt" [disabled]="disabled">
      <legend class="ab-fmt__legenda">Formato do banner</legend>
      <div class="ab-fmt__cards" role="radiogroup" aria-label="Formato do banner">
        <button type="button" *ngFor="let o of opcoes" role="radio" class="ab-fmt__card"
          [class.ab-fmt__card--ativa]="valor === o.valor"
          [attr.aria-checked]="valor === o.valor"
          [disabled]="disabled"
          (click)="selecionar(o.valor)">
          <div class="ab-fmt__midia">
            <img class="ab-fmt__thumb" [src]="thumbUrl(o.valor)" [alt]="o.rotulo" loading="lazy"
              [style.aspect-ratio]="thumbAspectCss" />
          </div>
          <div class="ab-fmt__texto">
            <span class="ab-fmt__rotulo">{{ o.rotulo }}</span>
            <span class="ab-fmt__desc">{{ textoDescricao(o.valor) }}</span>
            <span class="ab-fmt__dimensao" *ngIf="o.valor === formatoArte">{{ rotuloDimensaoArte }}</span>
          </div>
          <app-icone *ngIf="valor === o.valor" nome="check" [tamanho]="14" class="ab-fmt__check" />
        </button>
      </div>
    </fieldset>
  `,
  styles: [`
    .ab-fmt{border:0;margin:0;padding:0;min-width:0}
    .ab-fmt__legenda{font-size:12px;font-weight:600;color:#334155;margin-bottom:8px;padding:0}
    .ab-fmt__cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}
    @media (max-width:720px){.ab-fmt__cards{grid-template-columns:1fr}}
    .ab-fmt__card{
      position:relative;display:grid;grid-template-columns:48% 52%;gap:10px;align-items:center;
      padding:8px 10px;border-radius:10px;border:1px solid var(--cad-campo-borda,#cbd5e1);
      background:#fff;cursor:pointer;text-align:left;min-width:0;
    }
    .ab-fmt__card--ativa{border-color:var(--cad-primary,#0e7490);box-shadow:0 0 0 2px color-mix(in srgb,var(--cad-primary,#0e7490) 28%,transparent)}
    .ab-fmt__card:disabled{opacity:.65;cursor:not-allowed}
    .ab-fmt__check{position:absolute;top:8px;right:8px;color:var(--cad-primary,#0e7490);background:#fff;border-radius:999px;padding:2px;z-index:1}
    .ab-fmt__midia{
      min-width:0;width:100%;align-self:center;display:flex;align-items:center;justify-content:center;
    }
    .ab-fmt__thumb{
      width:100%;height:auto;display:block;border-radius:8px;border:1px solid #e2e8f0;
      box-sizing:border-box;object-fit:fill;
    }
    .ab-fmt__texto{display:flex;flex-direction:column;gap:3px;min-width:0;padding-right:18px}
    .ab-fmt__rotulo{font-size:12px;font-weight:700;color:#334155;line-height:1.25}
    .ab-fmt__desc{font-size:11px;line-height:1.3;color:#64748b}
    .ab-fmt__dimensao{font-size:10px;font-weight:600;color:#475569;line-height:1.25}
  `],
})
export class AppBannerFormatoPickerComponent {
  readonly opcoes = FORMATO_OPCOES_DETALHE;
  readonly formatoArte = APP_BANNER_FORMATO.arteCompleta;
  readonly formatoModelo = APP_BANNER_FORMATO.modeloPronto;
  readonly rotuloDimensaoArte = `Recomendado: ${BANNER_ARTE_CARROSSEL.rotuloDimensao}`;
  readonly thumbAspectCss = `${BANNER_FORMATO_THUMB_ASPECT}`;
  @Input() valor = 1;
  @Input() disabled = false;
  @Output() valorChange = new EventEmitter<number>();

  thumbUrl(valor: number): string {
    return valor === this.formatoArte
      ? BANNER_DEMO_ASSETS.formatoThumbArte
      : BANNER_DEMO_ASSETS.formatoThumbModelo;
  }

  textoDescricao(valor: number): string {
    if (valor === this.formatoArte) {
      return 'Gráfico em tela cheia, sem textos do sistema.';
    }
    return 'Textos, estilos, cor e ícone ou imagem lateral.';
  }

  selecionar(v: number): void {
    if (this.disabled) return;
    this.valor = v;
    this.valorChange.emit(v);
  }
}