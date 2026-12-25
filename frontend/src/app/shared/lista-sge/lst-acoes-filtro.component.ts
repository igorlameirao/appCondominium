import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  botoesFiltroDesabilitados,
  rotuloBotaoFiltrar,
  rotuloBotaoLimpar,
  type EstadoConsultaLista,
} from './lista-sge-carregamento.util';

/** Par Filtrar/Limpar homologado para listagens SGE (spinner + rótulos contextuais). */
@Component({
  selector: 'app-lst-acoes-filtro',
  standalone: true,
  imports: [CommonModule],
  host: { style: 'display: contents' },
  template: `
    <button
      type="button"
      class="btn-filtrar"
      [class.lst-btn--consulta-ativa]="filtrarConsultaAtiva"
      [disabled]="filtrarDesabilitadoNativo"
      [attr.aria-disabled]="filtrarBloqueado || null"
      [attr.aria-busy]="filtrarConsultaAtiva || null"
      (click)="aoFiltrar($event)"
      (keydown.enter)="aoFiltrar($event)"
      (keydown.space)="aoFiltrar($event)">
      <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="filtrarConsultaAtiva" aria-hidden="true"></span>
      {{ textoFiltrar }}
    </button>
    <button
      type="button"
      class="btn-limpar"
      [class.lst-btn--consulta-ativa]="limparConsultaAtiva"
      [disabled]="limparDesabilitadoNativo"
      [attr.aria-disabled]="limparBloqueado || null"
      [attr.aria-busy]="limparConsultaAtiva || null"
      (click)="aoLimpar($event)"
      (keydown.enter)="aoLimpar($event)"
      (keydown.space)="aoLimpar($event)">
      <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="limparConsultaAtiva" aria-hidden="true"></span>
      {{ textoLimpar }}
    </button>
  `,
})
export class LstAcoesFiltroComponent {
  @Input({ required: true }) estado!: EstadoConsultaLista;
  @Output() readonly filtrar = new EventEmitter<void>();
  @Output() readonly limpar = new EventEmitter<void>();

  get filtrarBloqueado(): boolean {
    return botoesFiltroDesabilitados(this.estado);
  }

  get limparBloqueado(): boolean {
    return botoesFiltroDesabilitados(this.estado);
  }

  get filtrarConsultaAtiva(): boolean {
    return !!this.estado.loading && this.estado.motivoConsulta === 'filtrar';
  }

  get limparConsultaAtiva(): boolean {
    return !!this.estado.loading && this.estado.motivoConsulta === 'limpar';
  }

  /** Mantém cores do botão responsável pela consulta (sem estilo nativo de disabled). */
  get filtrarDesabilitadoNativo(): boolean {
    return this.filtrarBloqueado && !this.filtrarConsultaAtiva;
  }

  get limparDesabilitadoNativo(): boolean {
    return this.limparBloqueado && !this.limparConsultaAtiva;
  }

  get textoFiltrar(): string {
    return rotuloBotaoFiltrar(this.estado);
  }

  get textoLimpar(): string {
    return rotuloBotaoLimpar(this.estado);
  }

  aoFiltrar(event: Event): void {
    if (this.filtrarBloqueado) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event instanceof KeyboardEvent && event.key === ' ') event.preventDefault();
    this.filtrar.emit();
  }

  aoLimpar(event: Event): void {
    if (this.limparBloqueado) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event instanceof KeyboardEvent && event.key === ' ') event.preventDefault();
    this.limpar.emit();
  }
}