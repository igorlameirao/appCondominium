import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import { ESTILO_OPCOES_DETALHE } from './app-banner.constants';
import { AppBannerDemoThumbComponent } from './app-banner-demo-thumb.component';
import { APP_BANNER_FORMATO } from './app-banner.model';
import type { AppBannerLateralModo } from './app-banner-lateral-modo-picker.component';

@Component({
  selector: 'app-app-banner-estilo-picker',
  standalone: true,
  imports: [CommonModule, Icone, AppBannerDemoThumbComponent],
  template: `
    <fieldset class="ab-estilo" [disabled]="disabled">
      <legend class="ab-estilo__legenda">Estilo visual</legend>
      <div class="ab-estilo__cards" role="radiogroup" aria-label="Estilo visual do banner">
        <button type="button" *ngFor="let o of opcoes" role="radio" class="ab-estilo__card"
          [class.ab-estilo__card--ativa]="valor === o.valor"
          [attr.aria-checked]="valor === o.valor"
          [disabled]="disabled"
          (click)="selecionar(o.valor)">
          <app-app-banner-demo-thumb
            [formato]="formatoCard"
            [estiloVisual]="o.valor"
            [lateralModo]="lateralModo"
            [previewLateralDemo]="previewLateralDemo" />
          <app-icone *ngIf="valor === o.valor" nome="check" [tamanho]="14" class="ab-estilo__check" />
          <span class="ab-estilo__rotulo">{{ o.rotulo }}</span>
          <span class="ab-estilo__desc">{{ o.descricao }}</span>
        </button>
      </div>
    </fieldset>
  `,
  styles: [`
    .ab-estilo{border:0;margin:0;padding:0;min-width:0}
    .ab-estilo__legenda{font-size:12px;font-weight:600;color:#334155;margin-bottom:8px;padding:0}
    .ab-estilo__cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    @media (max-width:720px){.ab-estilo__cards{grid-template-columns:1fr}}
    .ab-estilo__card{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:10px;border-radius:10px;border:1px solid var(--cad-campo-borda,#cbd5e1);background:#fff;cursor:pointer;text-align:left;min-width:0}
    .ab-estilo__card--ativa{border-color:var(--cad-primary,#0e7490);box-shadow:0 0 0 2px color-mix(in srgb,var(--cad-primary,#0e7490) 28%,transparent)}
    .ab-estilo__card:disabled{opacity:.65;cursor:not-allowed}
    .ab-estilo__check{position:absolute;top:10px;right:10px;color:var(--cad-primary,#0e7490);background:#fff;border-radius:999px;padding:2px}
    .ab-estilo__rotulo{font-size:12px;font-weight:700;color:#334155;text-align:center}
    .ab-estilo__desc{font-size:11px;line-height:1.35;color:#64748b;text-align:center}
  `],
})
export class AppBannerEstiloPickerComponent {
  readonly opcoes = ESTILO_OPCOES_DETALHE;
  readonly formatoCard = APP_BANNER_FORMATO.modeloPronto;
  @Input() valor = 1;
  @Input() lateralModo: AppBannerLateralModo = 'icone';
  @Input() previewLateralDemo: string | null = null;
  @Input() disabled = false;
  @Output() valorChange = new EventEmitter<number>();

  selecionar(v: number): void {
    if (this.disabled) return;
    this.valor = v;
    this.valorChange.emit(v);
  }
}