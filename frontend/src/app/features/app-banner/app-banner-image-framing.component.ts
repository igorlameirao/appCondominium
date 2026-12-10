import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AppBannerFramingChave,
  AppBannerFramingValues,
  gravarEnquadramento,
  lerEnquadramento,
} from './app-banner-framing.util';

@Component({
  selector: 'app-app-banner-image-framing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <fieldset class="ab-framing" [disabled]="disabled">
      <legend class="ab-framing__legenda">Enquadramento da imagem</legend>
      <div class="form-grid ab-framing__grade">
        <div class="form-group fg-col-4 ab-framing__cel">
          <label class="ab-framing__label" [for]="idPrefix + '-scale'">Zoom</label>
          <input
            [id]="idPrefix + '-scale'"
            type="range"
            min="1"
            max="2.5"
            step="0.05"
            [(ngModel)]="local.scale"
            (ngModelChange)="emitir()"
            [disabled]="disabled" />
          <span class="ab-framing__valor">{{ local.scale | number:'1.2-2' }}×</span>
        </div>
        <div class="form-group fg-col-4 ab-framing__cel">
          <label class="ab-framing__label" [for]="idPrefix + '-ox'">Horizontal</label>
          <input
            [id]="idPrefix + '-ox'"
            type="range"
            min="-40"
            max="40"
            step="1"
            [(ngModel)]="local.offsetX"
            (ngModelChange)="emitir()"
            [disabled]="disabled" />
          <span class="ab-framing__valor">{{ local.offsetX }}%</span>
        </div>
        <div class="form-group fg-col-4 ab-framing__cel">
          <label class="ab-framing__label" [for]="idPrefix + '-oy'">Vertical</label>
          <input
            [id]="idPrefix + '-oy'"
            type="range"
            min="-40"
            max="40"
            step="1"
            [(ngModel)]="local.offsetY"
            (ngModelChange)="emitir()"
            [disabled]="disabled" />
          <span class="ab-framing__valor">{{ local.offsetY }}%</span>
        </div>
      </div>
    </fieldset>
  `,
  styles: [`
    .ab-framing { border: 0; margin: 8px 0 0; padding: 0; min-width: 0; width: 100%; }
    .ab-framing__legenda {
      font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 8px; padding: 0;
    }
    .ab-framing__grade { width: 100%; margin: 0; }
    .ab-framing__cel { margin-bottom: 0; min-width: 0; }
    .ab-framing__label {
      display: block; font-size: 12px; font-weight: 600; color: #334155;
      margin-bottom: 6px; white-space: nowrap;
    }
    .ab-framing__valor {
      display: block; font-size: 11px; color: #64748b; margin-top: 4px; line-height: 1.2;
    }
    .ab-framing__cel input[type="range"] {
      display: block; width: 100%; max-width: 100%; margin: 0; box-sizing: border-box;
    }
  `],
})
export class AppBannerImageFramingComponent implements OnChanges {
  @Input({ required: true }) chave!: AppBannerFramingChave;
  @Input() enquadramentoJson: string | null = null;
  @Input() disabled = false;
  @Input() idPrefix = 'ab-frame';
  @Output() enquadramentoJsonChange = new EventEmitter<string>();

  local: AppBannerFramingValues = { scale: 1, offsetX: 0, offsetY: 0 };

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['enquadramentoJson'] || changes['chave']) {
      this.local = { ...lerEnquadramento(this.enquadramentoJson, this.chave) };
    }
  }

  emitir(): void {
    const json = gravarEnquadramento(this.enquadramentoJson, this.chave, this.local);
    this.enquadramentoJsonChange.emit(json);
  }
}