import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HugFileUploadComponent } from '../../shared/hug-file-upload/hug-file-upload.component';
import { ChamadoImagensGaleriaComponent } from './chamado-imagens-galeria.component';
import type { ChamadoImagemLocal } from './chamado-imagens-local.util';
import {
  CHAMADO_IMAGEM_ACCEPT,
  CHAMADO_IMAGEM_MAX_MB,
  CHAMADO_IMAGEM_MAX_POR_ENVIO,
  CHAMADO_IMAGEM_META_FORMATOS,
} from './chamado.constants';

/** Card único: seletor + miniaturas + contador de anexos de Chamados. */
@Component({
  selector: 'app-chamado-imagens-anexo',
  standalone: true,
  imports: [CommonModule, HugFileUploadComponent, ChamadoImagensGaleriaComponent],
  template: `
    <div
      class="ch-imgs-anexo"
      [class.ch-imgs-anexo--cheio]="imagens.length >= max"
      [class.ch-imgs-anexo--com-imagens]="imagens.length > 0">
      <div class="ch-imgs-anexo__topo">
        <span class="ch-imgs-anexo__rotulo" id="ch-imgs-anexo-rotulo">{{ label }}</span>
        <span class="ch-imgs-anexo__contador" aria-live="polite">
          {{ imagens.length }} de {{ max }}
        </span>
      </div>

      <div class="ch-imgs-anexo__corpo">
        <app-hug-file-upload
          class="ch-imgs-anexo__upload"
          label=""
          layout="paisagem"
          [modoImagem]="true"
          [compacta]="true"
          [varianteCard]="false"
          tituloVazioPersonalizado="Adicionar imagem"
          [accept]="accept"
          metaFormatos=""
          [maxMb]="maxMb"
          [disabled]="disabled || imagens.length >= max"
          [exibirRemover]="false"
          [exibirVisualizar]="false"
          (arquivoSelecionado)="arquivoSelecionado.emit($event)" />

        <app-chamado-imagens-galeria
          *ngIf="imagens.length"
          class="ch-imgs-anexo__galeria"
          [imagens]="imagens"
          [disabled]="disabled"
          [integrado]="true"
          (remover)="remover.emit($event)" />
      </div>

      <p class="ch-imgs-anexo__meta">{{ metaFormatos }} • Máx. {{ maxMb }} MB cada</p>
    </div>
  `,
  styles: [
    `
      .ch-imgs-anexo {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        padding: 12px 14px;
        border: 1px solid var(--color-border, #e2e8f0);
        border-radius: 10px;
        background: #fff;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
      }

      .ch-imgs-anexo--com-imagens {
        gap: 10px;
      }

      .ch-imgs-anexo__topo {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
      }

      .ch-imgs-anexo__rotulo {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--color-text-label, #334155);
      }

      .ch-imgs-anexo__contador {
        flex-shrink: 0;
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: #64748b;
      }

      .ch-imgs-anexo__corpo {
        display: flex;
        flex-direction: column;
        gap: 0;
        min-width: 0;
      }

      .ch-imgs-anexo--com-imagens .ch-imgs-anexo__corpo {
        gap: 10px;
      }

      :host ::ng-deep .ch-imgs-anexo__upload.hug-img-upload,
      :host ::ng-deep .ch-imgs-anexo__upload .hug-img-upload {
        gap: 0;
      }

      :host ::ng-deep .ch-imgs-anexo__upload .hug-img-upload__meta {
        display: none;
      }

      .ch-imgs-anexo__meta {
        margin: 0;
        font-size: 11px;
        line-height: 1.35;
        color: #64748b;
      }
    `,
  ],
})
export class ChamadoImagensAnexoComponent {
  @Input() label = 'Imagens (opcional)';
  @Input() imagens: readonly ChamadoImagemLocal[] = [];
  @Input() disabled = false;
  @Input() max = CHAMADO_IMAGEM_MAX_POR_ENVIO;
  @Input() maxMb = CHAMADO_IMAGEM_MAX_MB;
  @Input() accept = CHAMADO_IMAGEM_ACCEPT;
  @Input() metaFormatos = CHAMADO_IMAGEM_META_FORMATOS;

  @Output() arquivoSelecionado = new EventEmitter<File>();
  @Output() remover = new EventEmitter<number>();
}
