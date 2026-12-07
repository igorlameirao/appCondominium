import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../icone';

@Component({
  selector: 'app-modal-imagem-visualizacao',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <div
      class="confirm-overlay cad-modal-imagem"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="tituloEfetivo"
      (click)="fechar.emit()">
      <div class="cad-dialog cad-modal-imagem__painel" (click)="$event.stopPropagation()">
        <header class="cad-modal-imagem__cabecalho">
          <div class="cad-modal-imagem__titulos">
            <h2 class="cad-modal-imagem__titulo">{{ tituloEfetivo }}</h2>
            <p class="cad-modal-imagem__contador" *ngIf="total > 1">{{ indiceAtual + 1 }} / {{ total }}</p>
          </div>
          <button type="button" class="cad-modal-imagem__fechar" (click)="fechar.emit()" aria-label="Fechar visualização">
            <app-icone nome="x" [tamanho]="18" />
          </button>
        </header>
        <div class="cad-modal-imagem__corpo cad-modal-imagem__corpo--viewer">
          <button
            *ngIf="total > 1"
            type="button"
            class="cad-modal-imagem__nav cad-modal-imagem__nav--ant"
            [disabled]="indiceAtual <= 0 || carregando"
            (click)="anterior()"
            aria-label="Imagem anterior">
            <app-icone nome="chevron-left" [tamanho]="22" />
          </button>

          <div class="cad-modal-imagem__quadro">
            <div *ngIf="carregando || !url" class="cad-modal-imagem__loading" role="status" aria-live="polite">
              <span class="cad-modal-imagem__spinner" aria-hidden="true"></span>
              <span>Carregando imagem…</span>
            </div>
            <img *ngIf="url && !carregando" [src]="url" [alt]="tituloEfetivo" />
          </div>

          <button
            *ngIf="total > 1"
            type="button"
            class="cad-modal-imagem__nav cad-modal-imagem__nav--prox"
            [disabled]="indiceAtual >= total - 1 || carregando"
            (click)="proxima()"
            aria-label="Próxima imagem">
            <app-icone nome="chevron-right" [tamanho]="22" />
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .cad-modal-imagem__titulos {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }

      .cad-modal-imagem__contador {
        margin: 0;
        font-size: 12px;
        font-weight: 600;
        color: #64748b;
        font-variant-numeric: tabular-nums;
      }

      .cad-modal-imagem__corpo--viewer {
        position: relative;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: min(40vh, 280px);
      }

      .cad-modal-imagem__quadro {
        position: relative;
        flex: 1 1 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 0;
        min-height: min(36vh, 240px);
      }

      .cad-modal-imagem__loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 24px;
        color: #e2e8f0;
        font-size: 13px;
        font-weight: 600;
      }

      .cad-modal-imagem__spinner {
        width: 32px;
        height: 32px;
        border: 3px solid rgba(226, 232, 240, 0.25);
        border-top-color: #fff;
        border-radius: 50%;
        animation: cad-modal-img-spin 0.75s linear infinite;
      }

      @keyframes cad-modal-img-spin {
        to {
          transform: rotate(360deg);
        }
      }

      .cad-modal-imagem__nav {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        margin: 0;
        padding: 0;
        border: 1px solid rgba(226, 232, 240, 0.35);
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.55);
        color: #fff;
        cursor: pointer;
      }

      .cad-modal-imagem__nav:hover:not(:disabled) {
        background: rgba(15, 23, 42, 0.85);
      }

      .cad-modal-imagem__nav:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
    `,
  ],
})
export class ModalImagemVisualizacaoComponent {
  @Input() url = '';
  @Input() titulo = 'Visualizar imagem';
  @Input() carregando = false;
  @Input() indiceAtual = 0;
  @Input() total = 1;
  @Output() fechar = new EventEmitter<void>();
  @Output() anteriorClick = new EventEmitter<void>();
  @Output() proximaClick = new EventEmitter<void>();

  get tituloEfetivo(): string {
    return this.titulo?.trim() || 'Visualizar imagem';
  }

  anterior(): void {
    if (this.indiceAtual <= 0 || this.carregando) return;
    this.anteriorClick.emit();
  }

  proxima(): void {
    if (this.indiceAtual >= this.total - 1 || this.carregando) return;
    this.proximaClick.emit();
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      this.fechar.emit();
      return;
    }
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      this.anterior();
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      this.proxima();
    }
  }
}
