import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import { LATERAL_MODO_OPCOES } from './app-banner.constants';
import { AppBannerDemoThumbComponent } from './app-banner-demo-thumb.component';
import { APP_BANNER_ESTILO } from './app-banner.model';

export type AppBannerLateralModo = 'icone' | 'imagem';

@Component({
  selector: 'app-app-banner-lateral-modo-picker',
  standalone: true,
  imports: [CommonModule, Icone, AppBannerDemoThumbComponent],
  template: `
    <fieldset class="ab-lat" [class.ab-lat--uniforme]="alturaUniforme" [disabled]="disabled">
      <legend class="ab-lat__legenda">Conteúdo lateral do card</legend>
      <div class="ab-lat__cards" role="radiogroup" aria-label="Conteúdo lateral">
        <button type="button" *ngFor="let o of opcoes" role="radio" class="ab-lat__card"
          [class.ab-ap-box]="alturaUniforme"
          [class.ab-lat__card--ativa]="valor === o.valor"
          [attr.aria-checked]="valor === o.valor"
          [disabled]="disabled"
          (click)="selecionar(o.valor)">
          <app-app-banner-demo-thumb
            [formato]="formatoCard"
            [estiloVisual]="estiloDemo"
            [lateralModo]="o.valor" />
          <app-icone *ngIf="valor === o.valor" nome="check" [tamanho]="14" class="ab-lat__check" />
          <span class="ab-lat__rotulo">{{ o.rotulo }}</span>
          <span class="ab-lat__desc">{{ o.descricao }}</span>
        </button>
      </div>
    </fieldset>
  `,
  styles: [`
    .ab-lat{border:0;margin:0;padding:0;min-width:0}
    .ab-lat__legenda{font-size:12px;font-weight:600;color:#334155;margin:0 0 8px;padding:0;line-height:1.2}
    .ab-lat__cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    @media (max-width:720px){.ab-lat__cards{grid-template-columns:1fr}}
    .ab-lat__card{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:8px 10px;border-radius:10px;border:1px solid var(--cad-campo-borda,#cbd5e1);background:#fff;cursor:pointer;text-align:left;min-width:0}
    .ab-lat--uniforme{border:0;margin:0;padding:0;min-width:0;height:100%;display:flex;flex-direction:column;box-sizing:border-box}
    .ab-lat--uniforme .ab-lat__cards{flex:1;align-items:stretch;min-height:10.5rem}
    .ab-lat--uniforme .ab-lat__card.ab-ap-box{
      border:1px solid var(--cad-campo-borda,#cbd5e1);height:100%;
      justify-content:flex-start;padding-bottom:6px;
    }
    :host ::ng-deep .ab-lat--uniforme .ab-lat__card .ab-dthumb{flex:0 0 76px}
    .ab-lat--uniforme .ab-lat__rotulo{margin-top:2px}
    .ab-lat--uniforme .ab-lat__desc{margin:0;line-height:1.3}
    .ab-lat__card--ativa{border-color:var(--cad-primary,#0e7490);box-shadow:0 0 0 2px color-mix(in srgb,var(--cad-primary,#0e7490) 28%,transparent)}
    .ab-lat__card:disabled{opacity:.65;cursor:not-allowed}
    .ab-lat__check{position:absolute;top:10px;right:10px;color:var(--cad-primary,#0e7490);background:#fff;border-radius:999px;padding:2px}
    .ab-lat__rotulo{font-size:12px;font-weight:700;color:#334155;text-align:center}
    .ab-lat__desc{font-size:11px;line-height:1.35;color:#64748b;text-align:center}
  `],
})
export class AppBannerLateralModoPickerComponent {
  readonly opcoes = LATERAL_MODO_OPCOES;
  readonly formatoCard = 1;
  readonly estiloDemo = APP_BANNER_ESTILO.classico;

  @Input() valor: AppBannerLateralModo = 'icone';
  @Input() alturaUniforme = false;
  @Input() disabled = false;
  @Output() valorChange = new EventEmitter<AppBannerLateralModo>();

  selecionar(v: AppBannerLateralModo): void {
    if (this.disabled) return;
    this.valor = v;
    this.valorChange.emit(v);
  }
}