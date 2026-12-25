import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type ModoIndicadorCarregamentoLista = 'sobreposicao' | 'vazio';

/** Indicador de consulta paginada — sobreposição na grade ou área vazia. */
@Component({
  selector: 'app-lst-indicador-carregamento',
  standalone: true,
  imports: [CommonModule],
  host: {
    '[class.lst-carregamento-host]': 'true',
    '[class.lst-carregamento-host--sobreposicao]': 'modo === "sobreposicao"',
    '[class.lst-carregamento-host--vazio]': 'modo === "vazio"',
  },
  template: `
    @if (visivel) {
      <div
        class="lst-carregamento-casca"
        [class.lst-carregamento-casca--sobreposicao]="modo === 'sobreposicao'"
        [class.lst-carregamento-casca--vazio]="modo === 'vazio'">
        <div
          class="lst-carregamento__painel"
          role="status"
          aria-live="polite"
          aria-atomic="true">
          <span class="lst-btn-spinner lst-btn-spinner--grade" aria-hidden="true"></span>
          <span class="lst-carregamento__texto">{{ mensagem }}</span>
        </div>
      </div>
    }
  `,
})
export class LstIndicadorCarregamentoComponent {
  @Input() visivel = false;
  @Input() mensagem = 'Carregando registros...';
  @Input() modo: ModoIndicadorCarregamentoLista = 'sobreposicao';
}