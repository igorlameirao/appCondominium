import { Component, ElementRef, EventEmitter, HostBinding, HostListener, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Icone } from '../../shared/icone';
import { CATEGORIA_OPCOES, iconeBannerCategoria } from './app-banner.constants';

/** Seleção de categoria com ícone (combobox shared não suporta ícones nas opções). */
@Component({
  selector: 'app-app-banner-categoria-select',
  standalone: true,
  imports: [CommonModule, FormsModule, Icone],
  template: `
    <label class="ab-cat" [attr.for]="inputId">{{ label }}</label>
    <div class="ab-cat__combo" [class.ab-cat__combo--aberto]="aberto" [class.ab-cat__combo--off]="disabled">
      <button type="button" class="ab-cat__btn" [id]="inputId" [disabled]="disabled"
        [attr.aria-expanded]="aberto" aria-haspopup="listbox" (click)="alternar($event)">
        <app-icone [nome]="iconeAtual" [tamanho]="16" class="ab-cat__ico" />
        <span class="ab-cat__rotulo">{{ rotuloAtual }}</span>
        <span class="ab-cat__seta" aria-hidden="true">▾</span>
      </button>
      <ul class="ab-cat__lista" role="listbox" *ngIf="aberto" #lista>
        <li *ngFor="let o of opcoes" role="option" [attr.aria-selected]="valor === o.valor"
          class="ab-cat__item" [class.ab-cat__item--ativa]="valor === o.valor"
          (mousedown)="$event.preventDefault()" (click)="escolher(o.valor)">
          <app-icone [nome]="icone(o.valor)" [tamanho]="16" />
          <span>{{ o.rotulo }}</span>
        </li>
      </ul>
    </div>
  `,
  styles: [`
    :host{display:block;max-width:28rem}
    :host(.ab-cat--full){max-width:none}
    .ab-cat{display:block;font-size:12.5px;font-weight:600;color:var(--color-text-label,#334155);margin-bottom:4px}
    .ab-cat__combo{position:relative;width:100%}
    .ab-cat__btn{width:100%;display:flex;align-items:center;gap:8px;min-height:var(--cad-campo-altura,38px);height:var(--cad-campo-altura,38px);padding:0 12px;border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:var(--cad-campo-raio,6px);background:#fff;cursor:pointer;text-align:left;font-size:12px;color:#0f172a;box-sizing:border-box}
    .ab-cat__combo--off .ab-cat__btn{opacity:.65;cursor:not-allowed}
    .ab-cat__rotulo{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ab-cat__seta{color:#64748b;font-size:11px}
    .ab-cat__lista{position:absolute;z-index:40;left:0;right:0;top:calc(100% + 2px);max-height:240px;overflow:auto;margin:0;padding:4px;list-style:none;border:1px solid #e2e8f0;border-radius:8px;background:#fff;box-shadow:0 8px 24px rgba(15,23,42,.12)}
    .ab-cat__item{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;color:#334155}
    .ab-cat__item:hover,.ab-cat__item--ativa{background:#f0f9ff;color:#0c4a6e}
  `],
})
export class AppBannerCategoriaSelectComponent {
  readonly opcoes = CATEGORIA_OPCOES;
  @Input() inputId = 'ab-categoria';
  @Input() label = 'Categoria';
  @Input() valor = 1;
  @Input() disabled = false;
  @Input() larguraTotal = false;
  @HostBinding('class.ab-cat--full')
  get hostLarguraTotal(): boolean {
    return this.larguraTotal;
  }
  @Output() valorChange = new EventEmitter<number>();
  @ViewChild('lista') lista?: ElementRef;

  aberto = false;

  get rotuloAtual(): string {
    return this.opcoes.find(c => c.valor === this.valor)?.rotulo ?? '—';
  }

  get iconeAtual(): string {
    return iconeBannerCategoria(this.valor);
  }

  icone(codigo: number): string {
    return iconeBannerCategoria(codigo);
  }

  alternar(ev: Event): void {
    ev.stopPropagation();
    if (this.disabled) return;
    this.aberto = !this.aberto;
  }

  escolher(v: number): void {
    this.valor = v;
    this.valorChange.emit(v);
    this.aberto = false;
  }

  @HostListener('document:click')
  fecharFora(): void {
    this.aberto = false;
  }
}