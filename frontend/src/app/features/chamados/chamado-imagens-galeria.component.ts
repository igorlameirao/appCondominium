import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import type { ChamadoImagemLocal } from './chamado-imagens-local.util';

/** Galeria de prévias para anexos de Chamados (acumulador multi-imagem). */
@Component({
  selector: 'app-chamado-imagens-galeria',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <div
      class="ch-imgs-galeria"
      [class.ch-imgs-galeria--integrada]="integrado"
      *ngIf="imagens.length"
      role="list"
      [attr.aria-label]="ariaLabel">
      <figure class="ch-imgs-galeria__thumb" *ngFor="let img of imagens; let i = index" role="listitem">
        <img [src]="img.url" [alt]="img.file.name" width="72" height="72" />
        <figcaption class="ch-imgs-galeria__nome" [title]="img.file.name">{{ img.file.name }}</figcaption>
        <button
          type="button"
          class="ch-imgs-galeria__remover"
          (click)="remover.emit(i)"
          [disabled]="disabled"
          [attr.aria-label]="'Remover ' + img.file.name">
          <app-icone nome="x" [tamanho]="14" />
        </button>
      </figure>
    </div>
  `,
  styles: [
    `
      .ch-imgs-galeria {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .ch-imgs-galeria:not(.ch-imgs-galeria--integrada) {
        margin-top: 10px;
      }

      .ch-imgs-galeria__thumb {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        margin: 0;
        padding: 6px;
        width: 5.25rem;
        aspect-ratio: 1 / 1.15;
        box-sizing: border-box;
        border: 1px solid var(--color-border, #e2e8f0);
        border-radius: 8px;
        background: #f8fafc;
      }

      .ch-imgs-galeria--integrada .ch-imgs-galeria__thumb {
        background: #fff;
      }

      .ch-imgs-galeria__thumb img {
        width: 100%;
        aspect-ratio: 1 / 1;
        height: auto;
        object-fit: cover;
        border-radius: 4px;
      }

      .ch-imgs-galeria__nome {
        width: 100%;
        font-size: 10px;
        line-height: 1.2;
        text-align: center;
        color: #64748b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ch-imgs-galeria__remover {
        position: absolute;
        top: 2px;
        right: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        padding: 0;
        border: none;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        cursor: pointer;
      }

      .ch-imgs-galeria__remover:hover:not(:disabled) {
        background: #b91c1c;
      }

      .ch-imgs-galeria__remover:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `,
  ],
})
export class ChamadoImagensGaleriaComponent {
  @Input() imagens: readonly ChamadoImagemLocal[] = [];
  @Input() disabled = false;
  @Input() integrado = false;
  @Input() ariaLabel = 'Imagens selecionadas';
  @Output() remover = new EventEmitter<number>();
}
