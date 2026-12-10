import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HugColorPickerComponent } from '../../shared/hug-color-picker/hug-color-picker.component';
import { Icone } from '../../shared/icone';
import { BANNER_CORES_DESTAQUE } from './app-banner.constants';

@Component({
  selector: 'app-app-banner-cor-destaque-field',
  standalone: true,
  imports: [CommonModule, FormsModule, HugColorPickerComponent, Icone],
  template: `
    <div class="ab-cor-field" [class.ab-cor-field--inline]="inline" id="ab-cor-destaque-label">
      <span class="ab-cor-field__legenda" *ngIf="!inline">Cor de destaque</span>
      <span class="ab-cor-field__legenda ab-cor-field__legenda--mini" *ngIf="inline">Cor de destaque</span>
      <div class="ab-cor-field__linha">
        <div class="ab-cor-field__amostras" role="listbox" aria-labelledby="ab-cor-destaque-label">
          <button
            type="button"
            *ngFor="let hex of amostras"
            class="ab-cor-field__swatch"
            role="option"
            [attr.aria-label]="'Cor ' + hex"
            [attr.aria-selected]="corEfetiva === hex"
            [class.ab-cor-field__swatch--ativa]="corEfetiva === hex"
            [style.background]="hex"
            [disabled]="disabled"
            (click)="selecionar(hex)">
            <app-icone *ngIf="corEfetiva === hex" nome="check" [tamanho]="14" class="ab-cor-field__swatch-check" />
          </button>
        </div>
        <app-hug-color-picker
          class="ab-cor-field__picker"
          label="Personalizar cor"
          name="corDestaquePicker"
          [(ngModel)]="valorInterno"
          [disabled]="disabled"
          padrao="#0e7490"
          (ngModelChange)="aoPersonalizar($event)" />
      </div>
    </div>
  `,
  styles: [`
    .ab-cor-field{display:flex;flex-direction:column;gap:8px;min-width:0}
    .ab-cor-field--inline{flex:1 1 12rem;gap:4px}
    .ab-cor-field--inline .ab-cor-field__legenda--mini{margin-bottom:2px}
    .ab-cor-field--inline .ab-cor-field__linha{align-items:center}
    .ab-cor-field--inline .ab-cor-field__picker{flex:0 1 11.5rem;min-width:9.5rem;max-width:13rem}
    .ab-cor-field__legenda{font-size:12px;font-weight:600;color:#334155}
    .ab-cor-field__linha{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 16px;min-width:0}
    .ab-cor-field__amostras{display:flex;flex-wrap:wrap;gap:8px;align-items:center;flex:1 1 12rem;min-width:0}
    .ab-cor-field__swatch{
      position:relative;width:34px;height:34px;border-radius:10px;border:2px solid #fff;
      box-shadow:0 0 0 1px #cbd5e1;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;
    }
    .ab-cor-field__swatch--ativa{box-shadow:0 0 0 2px var(--cad-primary,#0e7490)}
    .ab-cor-field__swatch-check{color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}
    .ab-cor-field__swatch:disabled{opacity:.55;cursor:not-allowed}
    .ab-cor-field__picker{display:block;flex:0 1 220px;min-width:min(100%,200px);max-width:280px}
  `],
})
export class AppBannerCorDestaqueFieldComponent {
  readonly amostras = BANNER_CORES_DESTAQUE;

  @Input() inline = false;
  @Input() disabled = false;
  @Input() set valor(v: string) {
    this.valorInterno = v ?? '';
  }
  @Output() valorChange = new EventEmitter<string>();

  valorInterno = '';

  get corEfetiva(): string {
    const v = (this.valorInterno ?? '').trim().toUpperCase();
    if (!v) return '#0E7490';
    return v.startsWith('#') ? v : `#${v}`;
  }

  selecionar(hex: string): void {
    if (this.disabled) return;
    this.valorInterno = hex;
    this.valorChange.emit(hex);
  }

  aoPersonalizar(hex: string): void {
    this.valorChange.emit(hex);
  }
}