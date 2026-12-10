import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-app-banner-segmentacao-resumo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="ab-seg" role="region" aria-label="Público segmentado">
      <div class="ab-seg__corpo">
        <span class="ab-seg__tag">Segmentado</span>
        <p class="ab-seg__texto" *ngIf="temSelecao; else vazio">{{ resumo }}</p>
        <ng-template #vazio>
          <p class="ab-seg__texto ab-seg__texto--vazio">Público personalizado — nenhum critério selecionado.</p>
        </ng-template>
        <p class="ab-seg__ajuda" *ngIf="mostrarErro">Selecione ao menos um papel ou perfil.</p>
      </div>
      <button type="button" class="btn-secondary btn-sm ab-seg__btn" [disabled]="disabled" (click)="editar.emit()">
        {{ temSelecao ? 'Editar seleção' : 'Definir público-alvo' }}
      </button>
    </div>
  `,
  styles: [`
    .ab-seg{
      margin:0 0 16px;padding:14px 16px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;
      display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px 16px;
    }
    .ab-seg__corpo{flex:1 1 12rem;min-width:0}
    .ab-seg__tag{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#0e7490;background:#ecfeff;border:1px solid #a5f3fc;border-radius:999px;padding:2px 10px;margin-bottom:8px}
    .ab-seg__texto{margin:0;font-size:13px;color:#334155;line-height:1.45}
    .ab-seg__texto--vazio{color:#64748b}
    .ab-seg__ajuda{margin:8px 0 0;font-size:13px;color:#b45309}
    .ab-seg__btn{flex-shrink:0;align-self:center}
  `],
})
export class AppBannerSegmentacaoResumoComponent {
  @Input() resumo = '';
  @Input() temSelecao = false;
  @Input() mostrarErro = false;
  @Input() disabled = false;
  @Output() editar = new EventEmitter<void>();
}