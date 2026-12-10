import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Icone } from '../../shared/icone';
import { HugColorPickerComponent } from '../../shared/hug-color-picker/hug-color-picker.component';
import { AppBannerIconeSelectComponent } from './app-banner-icone-select.component';
import { BANNER_CORES_DESTAQUE } from './app-banner.constants';

@Component({
  selector: 'app-app-banner-cores-icone-linha',
  standalone: true,
  imports: [CommonModule, FormsModule, Icone, HugColorPickerComponent, AppBannerIconeSelectComponent],
  template: `
    <div class="ab-cil" [class.ab-cil--so-cor]="!exibirIcone">
      <div class="ab-cil__col ab-cil__col--paleta">
        <label class="ab-cil__label" id="ab-cor-destaque-lbl">Cor de destaque</label>
        <div class="ab-cil__paleta" role="listbox" aria-labelledby="ab-cor-destaque-lbl">
          <button type="button" *ngFor="let hex of amostras" class="ab-cil__swatch"
            [attr.aria-selected]="corEfetiva === hex"
            [class.ab-cil__swatch--on]="corEfetiva === hex"
            [style.background]="hex"
            [disabled]="disabled"
            (click)="selecionar(hex)">
            <app-icone *ngIf="corEfetiva === hex" nome="check" [tamanho]="12" class="ab-cil__check" />
          </button>
        </div>
      </div>
      <div class="ab-cil__col ab-cil__col--picker">
        <app-hug-color-picker
          label="Personalizar cor"
          name="corDestaquePickerLinha"
          [(ngModel)]="valorInterno"
          [disabled]="disabled"
          padrao="#0e7490"
          (ngModelChange)="onCorPersonalizada($event)" />
      </div>
      <div class="ab-cil__col ab-cil__col--icone" *ngIf="exibirIcone">
        <app-app-banner-icone-select
          class="ab-ico-host--barra"
          [valor]="codigoIcone"
          (valorChange)="codigoIconeChange.emit($event)"
          [codigoCategoria]="codigoCategoria"
          [disabled]="disabled || iconeDesabilitado"
          inputId="ab-icone-barra"
          label="Ícone do banner" />
      </div>
    </div>
  `,
  styles: [`
    .ab-cil{
      display:grid;grid-template-columns:minmax(0,42fr) minmax(0,25fr) minmax(0,33fr);
      gap:12px 14px;align-items:end;width:100%;min-width:0;
    }
    .ab-cil--so-cor{grid-template-columns:minmax(0,55fr) minmax(0,45fr)}
    @media (max-width:960px){.ab-cil{grid-template-columns:1fr}}
    .ab-cil__label{display:block;margin:0 0 6px;font-size:12px;font-weight:600;color:#334155;line-height:1.2}
    .ab-cil__paleta{
      display:flex;flex-wrap:nowrap;gap:6px;align-items:center;
      min-height:var(--cad-campo-altura,38px);padding:3px 8px;
      border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:var(--cad-campo-raio,6px);
      background:#fff;overflow-x:auto;scrollbar-width:thin;
    }
    .ab-cil__swatch{
      flex:0 0 28px;width:28px;height:28px;border-radius:8px;border:2px solid #fff;
      box-shadow:0 0 0 1px #cbd5e1;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;
    }
    .ab-cil__swatch--on{box-shadow:0 0 0 2px var(--cad-primary,#0e7490)}
    .ab-cil__check{color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}
    .ab-cil__col{min-width:0}
    :host ::ng-deep .ab-cil__col--picker .hug-color-picker__disparo{
      min-height:var(--cad-campo-altura,38px);height:var(--cad-campo-altura,38px);
      border-radius:var(--cad-campo-raio,6px);border:1px solid var(--cad-campo-borda,#cbd5e1);
    }
    :host ::ng-deep .ab-cil__col--picker .hug-color-picker__rotulo{
      display:block;margin:0 0 6px;font-size:12px;font-weight:600;color:#334155;
    }
    :host ::ng-deep app-app-banner-icone-select.ab-ico-host--barra{max-width:none;display:block}
    :host ::ng-deep app-app-banner-icone-select.ab-ico-host--barra .ab-ico{
      margin-bottom:6px;font-size:12px;font-weight:600;color:#334155;
    }
    :host ::ng-deep app-app-banner-icone-select.ab-ico-host--barra .ab-ico__btn{
      min-height:var(--cad-campo-altura,38px);height:var(--cad-campo-altura,38px);
      border-radius:var(--cad-campo-raio,6px);
    }
  `],
})
export class AppBannerCoresIconeLinhaComponent {
  readonly amostras = BANNER_CORES_DESTAQUE;
  valorInterno = '';

  @Input() disabled = false;
  @Input() exibirIcone = true;
  @Input() iconeDesabilitado = false;
  @Input() codigoCategoria = 1;
  @Input() codigoIcone = '';
  @Input() set cor(v: string) {
    this.valorInterno = v ?? '';
  }
  @Output() corChange = new EventEmitter<string>();
  @Output() codigoIconeChange = new EventEmitter<string>();
  get corEfetiva(): string {
    return this.normalizarHex(this.valorInterno) || '#0E7490';
  }

  selecionar(hex: string): void {
    if (this.disabled) return;
    const n = this.normalizarHex(hex);
    this.valorInterno = n;
    this.corChange.emit(n);
  }

  onCorPersonalizada(valor: string): void {
    if (this.disabled) return;
    const n = this.normalizarHex(valor);
    this.valorInterno = n;
    this.corChange.emit(n);
  }

  private normalizarHex(cor: string): string {
    const v = (cor ?? '').trim();
    if (!v) return '';
    const u = v.toUpperCase();
    return u.startsWith('#') ? u : `#${u}`;
  }
}