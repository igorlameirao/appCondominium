import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import {
  classeBadgeSituacaoBanner,
  rotuloSituacaoBanner,
} from './app-banner.constants';
import {
  descricaoResumoSituacaoBanner,
  podeDesativarBanner,
  podeReativarBanner,
} from './app-banner-situacao.util';

@Component({
  selector: 'app-app-banner-situacao-pub',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <div class="ab-sit-pub">
      <div class="ab-sit-pub__info">
        <span class="lst-badge ab-sit-pub__badge" [ngClass]="classeBadge(situacao)">
          {{ rotuloSituacao(situacao) }}
        </span>
        <p class="ab-sit-pub__desc">{{ descricaoResumo }}</p>
      </div>
      <button *ngIf="podeDesativar && podeAlterar" type="button" class="ab-sit-pub__acao ab-sit-pub__acao--desativar"
        (click)="desativar.emit()">
        <app-icone nome="circle-pause" [tamanho]="16" />
        Desativar
      </button>
      <button *ngIf="podeReativar && podeAlterar" type="button" class="ab-sit-pub__acao ab-sit-pub__acao--reativar"
        (click)="reativar.emit()">
        <app-icone nome="circle-play" [tamanho]="16" />
        Reativar
      </button>
    </div>
  `,
  styles: [`
    .ab-sit-pub {
      display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px;
      padding: 12px 14px; border-radius: var(--cad-campo-raio, 6px);
      border: 1px solid #e2e8f0; background: #f8fafc;
    }
    .ab-sit-pub__info { flex: 1 1 12rem; min-width: 0; }
    .ab-sit-pub__badge { margin-bottom: 6px; }
    .ab-sit-pub__desc { margin: 0; font-size: 12.5px; line-height: 1.45; color: #64748b; }
    .ab-sit-pub__acao {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      min-height: 36px; padding: 0 14px; border-radius: 6px; border: 0;
      font-size: 13px; font-weight: 600; color: #fff; cursor: pointer; flex-shrink: 0;
    }
    .ab-sit-pub__acao--desativar { background: #d97706; }
    .ab-sit-pub__acao--desativar:hover { background: #b45309; }
    .ab-sit-pub__acao--reativar { background: #059669; }
    .ab-sit-pub__acao--reativar:hover { background: #047857; }
    .ab-sit-pub__acao:disabled { opacity: 0.6; cursor: not-allowed; }
  `],
})
export class AppBannerSituacaoPubComponent {
  @Input() situacao = 0;
  @Input() podeAlterar = false;

  @Output() desativar = new EventEmitter<void>();
  @Output() reativar = new EventEmitter<void>();

  rotuloSituacao = rotuloSituacaoBanner;
  classeBadge = classeBadgeSituacaoBanner;

  get descricaoResumo(): string {
    return descricaoResumoSituacaoBanner(this.situacao);
  }

  get podeDesativar(): boolean {
    return podeDesativarBanner(this.situacao);
  }

  get podeReativar(): boolean {
    return podeReativarBanner(this.situacao);
  }
}