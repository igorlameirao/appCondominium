import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Icone } from '../../shared/icone';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import {
  combinarDataHoraLocal,
  combinarDataHoraParaApi,
  extrairDataHoraLocal,
  inicioVigenciaEfetivo,
  rotuloDuracaoVigencia,
} from './app-banner-vigencia.util';

@Component({
  selector: 'app-app-banner-fim-vigencia',
  standalone: true,
  imports: [CommonModule, FormsModule, Icone, CampoDataComponent],
  template: `
    <div class="ab-fim-vig">
      <div class="ab-fim-vig__linha">
        <div class="ab-fim-vig__campo ab-fim-vig__campo--switch">
          <span class="ab-fim-vig__label" id="ab-fim-tipo-lbl">Tipo de vigência</span>
          <div class="ab-fim-vig__switch-wrap" aria-labelledby="ab-fim-tipo-lbl">
            <span class="ab-fim-vig__switch-text">Sem data de término</span>
            <label class="cad-switch ab-fim-vig__switch">
              <input id="ab-fim-sem" type="checkbox" [ngModel]="semTermino"
                (ngModelChange)="alterarSemTermino($event)" [disabled]="disabled" name="abFimSem" />
              <span class="cad-switch-trilha" aria-hidden="true"></span>
            </label>
          </div>
        </div>
        <div class="ab-fim-vig__campo ab-fim-vig__campo--data">
          <label class="ab-fim-vig__label" for="ab-fim-data">Data de término</label>
          <div class="ab-fim-vig__data-casca"
            [class.ab-fim-vig__data-casca--desabilitada]="disabled || semTermino">
            <app-campo-data id="ab-fim-data" [(ngModel)]="dataYmd" name="abFimData"
              [feedbackVisual]="true" [disabled]="disabled || semTermino" (ngModelChange)="emitir()" />
          </div>
        </div>
        <div class="ab-fim-vig__campo ab-fim-vig__campo--hora">
          <label class="ab-fim-vig__label" for="ab-fim-hora">Horário</label>
          <input id="ab-fim-hora" type="time" class="ab-fim-vig__hora" step="60" lang="pt-BR"
            [(ngModel)]="horaHm" name="abFimHora" [disabled]="disabled || semTermino"
            (ngModelChange)="emitir()" />
        </div>
        <div class="ab-fim-vig__campo ab-fim-vig__campo--info">
          <span class="ab-fim-vig__label" aria-hidden="true">&nbsp;</span>
          <p class="ab-fim-vig__duracao" role="status">
            <app-icone nome="clock" [tamanho]="14" />
            <span>{{ rotuloDuracao }}</span>
          </p>
        </div>
      </div>
      <p class="ab-fim-vig__ajuda">
        {{ semTermino
          ? 'O banner permanece vigente até arquivamento manual; não há data de término automática.'
          : 'Ao atingir a data e o horário de término, o banner é arquivado automaticamente.' }}
      </p>
    </div>
  `,
  styles: [`
    .ab-fim-vig{padding:14px 16px;border-radius:var(--cad-campo-raio,6px);border:1px solid #e2e8f0;background:#f8fafc}
    .ab-fim-vig__linha{
      display:grid;grid-template-columns:minmax(10.5rem,1.2fr) minmax(9rem,1fr) minmax(8.25rem,0.85fr) minmax(8rem,1.15fr);
      gap:10px 12px;align-items:end;
    }
    .ab-fim-vig__campo{min-width:0;display:flex;flex-direction:column;gap:6px}
    .ab-fim-vig__label{margin:0;font-size:12px;font-weight:600;color:#334155;line-height:1.2}
    .ab-fim-vig__switch-wrap{
      display:flex;align-items:center;justify-content:space-between;gap:10px;
      min-height:var(--cad-campo-altura,38px);padding:0 12px;
      border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:var(--cad-campo-raio,6px);background:#fff;
      box-sizing:border-box;
    }
    .ab-fim-vig__switch-text{font-size:12px;font-weight:500;color:#0f172a;line-height:1.2;flex:1 1 auto;min-width:0}
    .ab-fim-vig__switch{flex:0 0 auto}
    .ab-fim-vig__hora{
      width:100%;min-width:0;min-height:var(--cad-campo-altura,38px);height:var(--cad-campo-altura,38px);
      padding:0 10px;border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:var(--cad-campo-raio,6px);
      font-size:13px;box-sizing:border-box;background:#fff;color:#0f172a;
      font-variant-numeric:tabular-nums;
    }
    .ab-fim-vig__hora:disabled{background:#f1f5f9;color:#94a3b8;border-color:var(--color-border,#e2e8f0)}
    .ab-fim-vig__data-casca{
      box-sizing:border-box;border-radius:var(--cad-campo-raio,6px);background:#fff;
      min-height:var(--cad-campo-altura,38px);
    }
    .ab-fim-vig__data-casca--desabilitada{background:#f1f5f9}
    :host ::ng-deep .ab-fim-vig__data-casca app-campo-data{display:block;width:100%}
    :host ::ng-deep .ab-fim-vig__data-casca:not(.ab-fim-vig__data-casca--desabilitada) app-campo-data .mat-mdc-text-field-wrapper{
      background-color:#fff!important;
    }
    :host ::ng-deep .ab-fim-vig__data-casca--desabilitada app-campo-data .mat-mdc-text-field-wrapper{
      background-color:#f1f5f9!important;
    }
    .ab-fim-vig__duracao{
      margin:0;min-height:var(--cad-campo-altura,38px);display:flex;align-items:center;gap:6px;
      padding:0;font-size:12px;font-weight:600;color:#334155;background:transparent;border:0;
    }
    .ab-fim-vig__ajuda{margin:10px 0 0;font-size:12px;line-height:1.45;color:#64748b}
    @media (max-width:720px){
      .ab-fim-vig__linha{grid-template-columns:1fr 1fr}
      .ab-fim-vig__campo--switch,.ab-fim-vig__campo--info{grid-column:1/-1}
    }
  `],
})
export class AppBannerFimVigenciaComponent implements OnInit, OnChanges {
  @Input() disabled = false;
  @Input() semTermino = false;
  @Input() dataFim: string | null = null;
  @Input() dataInicio: string | null = null;
  @Input() modoImediato = true;
  @Output() semTerminoChange = new EventEmitter<boolean>();
  @Output() dataFimChange = new EventEmitter<string | null>();

  dataYmd = '';
  horaHm = '23:59';

  ngOnInit(): void {
    this.sincronizarPartes();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['dataFim'] || changes['semTermino']) {
      this.sincronizarPartes();
    }
    if (changes['semTermino']?.currentValue === false && changes['semTermino']?.previousValue === true) {
      if (!this.dataYmd) {
        const fim = new Date();
        fim.setDate(fim.getDate() + 7);
        this.dataYmd = extrairDataHoraLocal(fim.toISOString()).data;
        this.horaHm = this.horaHm || '23:59';
      }
      queueMicrotask(() => this.emitir());
    }
  }

  get rotuloDuracao(): string {
    const inicio = inicioVigenciaEfetivo(this.dataInicio, this.modoImediato);
    if (this.semTermino) return 'Vigência indeterminada';
    const iso = combinarDataHoraParaApi(this.dataYmd, this.horaHm);
    return rotuloDuracaoVigencia(inicio, iso, false);
  }

  alterarSemTermino(sem: boolean): void {
    this.semTerminoChange.emit(sem);
    if (sem) {
      this.dataFimChange.emit(null);
    } else {
      this.emitir();
    }
  }

  emitir(): void {
    if (this.semTermino) return;
    const iso = combinarDataHoraParaApi(this.dataYmd, this.horaHm);
    this.dataFimChange.emit(iso);
  }

  private sincronizarPartes(): void {
    if (this.semTermino || !this.dataFim) {
      if (!this.semTermino && !this.dataYmd) {
        const fim = new Date();
        fim.setDate(fim.getDate() + 7);
        this.dataYmd = extrairDataHoraLocal(fim.toISOString()).data;
        this.horaHm = '23:59';
      }
      return;
    }
    const p = extrairDataHoraLocal(this.dataFim);
    this.dataYmd = p.data;
    this.horaHm = p.hora || '23:59';
  }
}