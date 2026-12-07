import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import type { ChamadoAnexo } from './chamado.model';

export interface ChamadoHistoricoAnexosAbrir {
  anexos: ChamadoAnexo[];
  indice: number;
}

/** Miniaturas proporcionais dos anexos de uma movimentação do histórico. */
@Component({
  selector: 'app-chamado-historico-anexos',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <div class="ch-hist-anexos" *ngIf="anexos.length" role="list" [attr.aria-label]="ariaLabel">
      <button
        type="button"
        class="ch-hist-anexos__item"
        *ngFor="let a of anexos; let i = index"
        role="listitem"
        [disabled]="disabled || abrindo"
        [attr.aria-label]="'Ampliar imagem ' + a.ordem"
        [attr.aria-busy]="!urlDe(a.idChamadoAnexo) && !falhou(a.idChamadoAnexo) ? 'true' : null"
        (click)="abrir.emit({ anexos: anexos, indice: i })">
        <img
          *ngIf="urlDe(a.idChamadoAnexo) as url"
          class="ch-hist-anexos__img"
          [src]="url"
          alt=""
          loading="lazy" />
        <span
          *ngIf="!urlDe(a.idChamadoAnexo) && !falhou(a.idChamadoAnexo)"
          class="ch-hist-anexos__sk"
          aria-hidden="true"></span>
        <span *ngIf="falhou(a.idChamadoAnexo)" class="ch-hist-anexos__erro" aria-hidden="true">
          <app-icone nome="image" [tamanho]="18" />
        </span>
        <span class="ch-hist-anexos__ampliar" aria-hidden="true">
          <app-icone nome="maximize-2" [tamanho]="14" />
        </span>
      </button>
    </div>
  `,
  styles: [
    `
      .ch-hist-anexos {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 2px;
      }

      .ch-hist-anexos__item {
        position: relative;
        display: block;
        width: 4.5rem;
        height: 4.5rem;
        padding: 0;
        margin: 0;
        border: 1px solid var(--color-border, #e2e8f0);
        border-radius: 8px;
        overflow: hidden;
        background: #f1f5f9;
        cursor: pointer;
        flex: 0 0 auto;
      }

      .ch-hist-anexos__item:hover:not(:disabled) {
        border-color: var(--cad-primary, #0e7490);
      }

      .ch-hist-anexos__item:focus-visible {
        outline: 2px solid var(--cad-primary, #0e7490);
        outline-offset: 2px;
      }

      .ch-hist-anexos__item:disabled {
        cursor: wait;
        opacity: 0.85;
      }

      .ch-hist-anexos__img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .ch-hist-anexos__sk {
        display: block;
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, #e2e8f0 25%, #f8fafc 50%, #e2e8f0 75%);
        background-size: 200% 100%;
        animation: ch-hist-anexos-sk 1.1s ease-in-out infinite;
      }

      @keyframes ch-hist-anexos-sk {
        0% {
          background-position: 100% 0;
        }
        100% {
          background-position: -100% 0;
        }
      }

      .ch-hist-anexos__erro {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        color: #94a3b8;
      }

      .ch-hist-anexos__ampliar {
        position: absolute;
        right: 4px;
        bottom: 4px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        pointer-events: none;
      }
    `,
  ],
})
export class ChamadoHistoricoAnexosComponent {
  @Input({ required: true }) anexos: ChamadoAnexo[] = [];
  @Input() urls: Readonly<Record<number, string>> = {};
  @Input() falhas: ReadonlySet<number> = new Set();
  @Input() disabled = false;
  @Input() abrindo = false;
  @Input() ariaLabel = 'Anexos da movimentação';
  @Output() readonly abrir = new EventEmitter<ChamadoHistoricoAnexosAbrir>();

  urlDe(idAnexo: number): string | null {
    return this.urls[idAnexo] ?? null;
  }

  falhou(idAnexo: number): boolean {
    return this.falhas.has(idAnexo);
  }
}
