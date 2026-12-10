import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { descricaoConfirmarSituacaoBanner } from './app-banner-situacao.util';

@Component({
  selector: 'app-app-banner-situacao-confirm',
  standalone: true,
  imports: [CommonModule, Icone, AnexarAoBodyDirective],
  template: `
    <div class="confirm-overlay" appAnexarAoBody *ngIf="aberto" (keydown.escape)="onCancelar()">
      <div class="confirm-modal ab-sit-modal" role="dialog" aria-modal="true"
        [attr.aria-labelledby]="idTitulo" (click)="$event.stopPropagation()">
        <header class="ab-sit-modal__cab">
          <span class="ab-sit-modal__ico"
            [class.ab-sit-modal__ico--desativar]="desativar"
            [class.ab-sit-modal__ico--reativar]="!desativar"
            aria-hidden="true">
            <app-icone [nome]="desativar ? 'circle-pause' : 'circle-play'" [tamanho]="22" />
          </span>
          <div class="ab-sit-modal__titulos">
            <h2 class="ab-sit-modal__titulo" [id]="idTitulo">{{ tituloModal }}</h2>
            <p class="ab-sit-modal__subtitulo">{{ tituloBanner }}</p>
          </div>
        </header>
        <p class="ab-sit-modal__desc">{{ descricao }}</p>
        <div class="confirm-actions ab-sit-modal__acoes">
          <button type="button" class="btn-cancelar-modal" [disabled]="processando" (click)="onCancelar()">
            Cancelar
          </button>
          <button type="button" class="ab-sit-modal__confirm"
            [class.ab-sit-modal__confirm--desativar]="desativar"
            [class.ab-sit-modal__confirm--reativar]="!desativar"
            [class.is-loading]="processando"
            [disabled]="processando"
            (click)="onConfirmar()">
            <app-icone [nome]="desativar ? 'circle-pause' : 'circle-play'" [tamanho]="16" />
            {{ processando ? 'Aguarde...' : (desativar ? 'Desativar' : 'Reativar') }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .ab-sit-modal { max-width: 28rem; padding: 1.35rem 1.5rem 1.25rem; text-align: left; }
    .ab-sit-modal__cab { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
    .ab-sit-modal__ico {
      display: flex; align-items: center; justify-content: center;
      width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0;
    }
    .ab-sit-modal__ico--desativar { color: #b45309; background: #fffbeb; }
    .ab-sit-modal__ico--reativar { color: #047857; background: #ecfdf5; }
    .ab-sit-modal__titulos { min-width: 0; }
    .ab-sit-modal__titulo {
      margin: 0; font-size: 1.05rem; font-weight: 700; color: #0f172a; line-height: 1.25;
    }
    .ab-sit-modal__subtitulo {
      margin: 4px 0 0; font-size: 13px; font-weight: 600; color: #475569; line-height: 1.35;
    }
    .ab-sit-modal__desc {
      margin: 0 0 1.1rem; padding-left: 56px; font-size: 13px; line-height: 1.5; color: #64748b;
    }
  @media (max-width: 480px) { .ab-sit-modal__desc { padding-left: 0; } }
    .ab-sit-modal__acoes { justify-content: flex-end; }
    .ab-sit-modal__confirm {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      min-height: 38px; padding: 0 14px; border: 0; border-radius: 6px;
      font-size: 13px; font-weight: 600; color: #fff; cursor: pointer;
    }
    .ab-sit-modal__confirm--desativar { background: #d97706; }
    .ab-sit-modal__confirm--desativar:hover:not(:disabled) { background: #b45309; }
    .ab-sit-modal__confirm--reativar { background: #059669; }
    .ab-sit-modal__confirm--reativar:hover:not(:disabled) { background: #047857; }
    .ab-sit-modal__confirm:disabled { opacity: 0.65; cursor: not-allowed; }
  `],
})
export class AppBannerSituacaoConfirmComponent {
  @Input() aberto = false;
  @Input() tituloBanner = '';
  @Input() desativar = true;
  @Input() processando = false;
  @Input() idTitulo = 'ab-situacao-modal-titulo';

  @Output() cancelar = new EventEmitter<void>();
  @Output() confirmar = new EventEmitter<void>();

  get tituloModal(): string {
    return this.desativar ? 'Desativar banner' : 'Reativar banner';
  }

  get descricao(): string {
    return descricaoConfirmarSituacaoBanner(this.tituloBanner, this.desativar);
  }

  onCancelar(): void {
    if (this.processando) return;
    this.cancelar.emit();
  }

  onConfirmar(): void {
    if (this.processando) return;
    this.confirmar.emit();
  }
}