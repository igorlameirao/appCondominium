import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';

@Component({
  selector: 'app-app-banner-preview-card',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <div class="abc" [ngClass]="'abc--' + estiloVisual" [style.--abc-cor]="cor" [style.--abc-cor2]="cor2">
      <span class="abc__stripe" *ngIf="estiloVisual === 1" aria-hidden="true"></span>
      <span class="abc__geom" *ngIf="estiloVisual === 3" aria-hidden="true"></span>
      <div class="abc__body">
        <div class="abc__top">
          <span class="abc__cat">{{ categoria }}</span>
          <strong class="abc__title">{{ titulo || 'Título do banner' }}</strong>
        </div>
        <div class="abc__sub" *ngIf="subtitulo || !titulo">
          <app-icone [nome]="iconeSub" [tamanho]="12" />
          <span>{{ subtitulo || 'Subtítulo do destaque' }}</span>
        </div>
        <div class="abc__acao" [class.abc__acao--pill]="estiloVisual === 3" *ngIf="rotuloAcao">
          <span>{{ rotuloAcao }}</span>
          <app-icone nome="chevron-right" [tamanho]="14" />
        </div>
      </div>
      <div class="abc__side">
        <img *ngIf="previewLateral" [src]="previewLateral" alt="" [ngStyle]="estiloLateral" />
        <div *ngIf="!previewLateral" class="abc__ph">
          <app-icone [nome]="iconeLateral" [tamanho]="36" />
        </div>
      </div>
    </div>
  `,
  styles: [`
    .abc{position:relative;display:flex;height:100%;border-radius:12px;overflow:hidden;background:#fff;border:1px solid #e2e8f0}
    .abc--1{background:var(--abc-cor,#0e7490);border:0}
    .abc--1 .abc__title,.abc--1 .abc__sub,.abc--1 .abc__sub span{color:#f8fafc}
    .abc--1 .abc__cat{color:#fff;background:rgba(255,255,255,.2)}
    .abc--1 .abc__acao{color:#e0f2fe}
    .abc--2{border-radius:16px;background:#f8fafc}
    .abc--3{border:0;background:linear-gradient(125deg,var(--abc-cor,#2563eb),var(--abc-cor2,#7c3aed));box-shadow:0 6px 14px rgba(15,23,42,.16)}
    .abc--3 .abc__title,.abc--3 .abc__sub,.abc--3 .abc__sub span,.abc--3 .abc__cat{color:#fff}
    .abc--3 .abc__cat{background:rgba(255,255,255,.18)}
    .abc__geom{position:absolute;right:-10px;top:-12px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.12)}
    .abc__stripe{width:3px;background:rgba(255,255,255,.35);flex-shrink:0}
    .abc__body{flex:1;min-width:0;padding:8px;display:flex;flex-direction:column;justify-content:center;gap:4px;z-index:1}
    .abc__cat{font-size:9px;font-weight:800;text-transform:uppercase;color:var(--abc-cor,#0e7490);background:color-mix(in srgb,var(--abc-cor,#0e7490) 14%,#fff);border-radius:6px;padding:1px 5px;align-self:flex-start}
    .abc__title{font-size:12px;font-weight:800;line-height:1.15;color:#0f172a;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .abc__sub{display:flex;gap:4px;align-items:center;font-size:10px;color:#64748b;min-width:0}
    .abc__sub span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .abc__acao{display:inline-flex;gap:2px;align-items:center;font-size:10px;font-weight:700;color:#2563eb}
    .abc__acao--pill{margin-top:2px;padding:2px 8px;border-radius:999px;background:#fff;color:var(--abc-cor,#2563eb)!important}
    .abc__side{flex:0 0 27%;max-width:96px;min-width:72px;overflow:hidden;background:#e2e8f0}
    .abc__side img{width:100%;height:100%;object-fit:cover;display:block}
    .abc__ph{height:100%;display:flex;align-items:center;justify-content:center;background:#f1f5f9;color:#64748b}
  `],
})
export class AppBannerPreviewCardComponent {
  @Input() estiloVisual = 1;
  @Input() cor = '#0e7490';
  @Input() cor2 = '#7c3aed';
  @Input() categoria = 'Destaque';
  @Input() titulo = '';
  @Input() subtitulo = '';
  @Input() rotuloAcao = '';
  @Input() iconeSub = 'message-square';
  @Input() iconeLateral = 'image';
  @Input() previewLateral: string | null = null;
  @Input() estiloLateral: Record<string, string> = {};
}