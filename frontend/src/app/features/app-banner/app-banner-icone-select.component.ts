import { Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Icone } from '../../shared/icone';
import { BANNER_ICONE_OPCOES, iconeBannerCategoria } from './app-banner.constants';

@Component({
  selector: 'app-app-banner-icone-select',
  standalone: true,
  imports: [CommonModule, FormsModule, Icone],
  template: `
    <label class="ab-ico" [attr.for]="inputId">{{ label }}</label>
    <div class="ab-ico__combo" [class.ab-ico__combo--aberto]="aberto" [class.ab-ico__combo--off]="disabled">
      <button type="button" class="ab-ico__btn" [id]="inputId" [disabled]="disabled"
        [attr.aria-expanded]="aberto" aria-haspopup="listbox" (click)="alternar($event)">
        <app-icone [nome]="iconeAtual" [tamanho]="16" />
        <span class="ab-ico__rotulo">{{ rotuloAtual }}</span>
        <span class="ab-ico__seta" aria-hidden="true">▾</span>
      </button>
      <ul class="ab-ico__lista" role="listbox" *ngIf="aberto">
        <li *ngFor="let o of opcoes" role="option" [attr.aria-selected]="valor === o.valor"
          class="ab-ico__item" [class.ab-ico__item--ativa]="valor === o.valor"
          (mousedown)="$event.preventDefault()" (click)="escolher(o.valor)">
          <app-icone [nome]="icone(o.valor)" [tamanho]="16" />
          <span>{{ o.rotulo }}</span>
        </li>
      </ul>
    </div>
  `,
  styles: [`
    :host{display:block;max-width:28rem}
    :host(.ab-ico-host--inline){max-width:none;flex:0 1 13rem;min-width:10rem}
    .ab-ico{display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px}
    .ab-ico__combo{position:relative;width:100%}
    .ab-ico__btn{width:100%;display:flex;align-items:center;gap:8px;min-height:2.125rem;padding:6px 10px;border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:6px;background:#fff;cursor:pointer;font-size:12px;color:#0f172a;text-align:left}
    .ab-ico__combo--off .ab-ico__btn{opacity:.65;cursor:not-allowed}
    .ab-ico__rotulo{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ab-ico__seta{color:#64748b;font-size:11px}
    .ab-ico__lista{position:absolute;z-index:40;left:0;right:0;top:calc(100% + 2px);max-height:220px;overflow:auto;margin:0;padding:4px;list-style:none;border:1px solid #e2e8f0;border-radius:8px;background:#fff;box-shadow:0 8px 24px rgba(15,23,42,.12)}
    .ab-ico__item{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;color:#334155}
    .ab-ico__item:hover,.ab-ico__item--ativa{background:#f0f9ff;color:#0c4a6e}
  `],
})
export class AppBannerIconeSelectComponent {
  readonly opcoes = BANNER_ICONE_OPCOES;
  @Input() inputId = 'ab-icone';
  @Input() label = 'Ícone do banner';
  @Input() valor = '';
  @Input() codigoCategoria = 1;
  @Input() disabled = false;
  @Output() valorChange = new EventEmitter<string>();
  aberto = false;

  get rotuloAtual(): string {
    return this.opcoes.find(o => o.valor === this.valor)?.rotulo ?? 'Automático (categoria)';
  }

  get iconeAtual(): string {
    const v = (this.valor ?? '').trim();
    return v || iconeBannerCategoria(this.codigoCategoria);
  }

  icone(cod: string): string {
    return (cod || '').trim() || iconeBannerCategoria(this.codigoCategoria);
  }

  alternar(ev: Event): void {
    ev.stopPropagation();
    if (this.disabled) return;
    this.aberto = !this.aberto;
  }

  escolher(v: string): void {
    this.valor = v;
    this.valorChange.emit(v);
    this.aberto = false;
  }

  @HostListener('document:click')
  fecharFora(): void {
    this.aberto = false;
  }
}