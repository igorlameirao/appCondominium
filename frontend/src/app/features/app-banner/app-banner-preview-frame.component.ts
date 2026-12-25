import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';

const ATALHOS = [
  { icone: 'calendar', rotulo: 'Reservas' },
  { icone: 'package', rotulo: 'Encomendas' },
  { icone: 'message-square', rotulo: 'Chamados' },
  { icone: 'wallet', rotulo: 'Financeiro' },
] as const;

const ACESSO = [
  { icone: 'users', rotulo: 'Visitantes' },
  { icone: 'key', rotulo: 'Acessos' },
  { icone: 'file-text', rotulo: 'Docs' },
] as const;

const NAV = [
  { icone: 'home', ativo: true },
  { icone: 'bell', ativo: false },
  { icone: 'layers', ativo: false },
  { icone: 'user', ativo: false },
] as const;

@Component({
  selector: 'app-app-banner-preview-frame',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <div class="abf" [class.abf--dark]="dark" [style.--abf-accent]="accent">
      <header class="abf-h">
        <app-icone nome="menu" [tamanho]="14" class="abf-h-ico" />
        <div class="abf-brand">
          <span class="abf-logo" aria-hidden="true"></span>
          <span class="abf-name">AppCondominium</span>
        </div>
        <app-icone nome="bell" [tamanho]="14" class="abf-h-ico" />
      </header>
      <div class="abf-greet">
        <p class="abf-greet-t">Olá, Maria!</p>
        <p class="abf-greet-u">
          <app-icone nome="user" [tamanho]="11" />
          <span>Morador • Unidade 1204</span>
        </p>
      </div>
      <ng-content />
      <div class="abf-dots" aria-hidden="true">
        <span class="abf-dot abf-dot--on"></span>
        <span class="abf-dot"></span>
        <span class="abf-dot"></span>
      </div>
      <div class="abf-shortcuts" aria-hidden="true">
        <div class="abf-sc" *ngFor="let s of atalhos">
          <app-icone [nome]="s.icone" [tamanho]="14" />
          <span>{{ s.rotulo }}</span>
        </div>
      </div>
      <div class="abf-quick" aria-hidden="true">
        <div class="abf-q" *ngFor="let a of acessoRapido">
          <app-icone [nome]="a.icone" [tamanho]="12" />
          <span>{{ a.rotulo }}</span>
        </div>
      </div>
      <nav class="abf-nav" aria-hidden="true">
        <span class="abf-ni" *ngFor="let n of nav" [class.abf-ni--on]="n.ativo">
          <app-icone [nome]="n.icone" [tamanho]="14" />
        </span>
      </nav>
    </div>
  `,
  styles: [`
    :host{display:flex;flex:1;min-height:0;flex-direction:column}
    .abf{flex:1;min-height:0;padding:22px 10px 0;display:flex;flex-direction:column;gap:6px;overflow:hidden}
    .abf-h{display:flex;align-items:center;gap:6px}
    .abf-h-ico{color:#64748b;flex-shrink:0}
    .abf-brand{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;min-width:0}
    .abf-logo{width:16px;height:16px;border-radius:4px;background:#0e7490}
    .abf-name{font-size:9px;font-weight:700;color:#0f172a}
    .abf-greet-t{margin:0;font-size:13px;font-weight:800;color:#0f172a;line-height:1.12}
    .abf-greet-u{margin:3px 0 0;display:flex;align-items:center;gap:4px;font-size:9px;color:#64748b}
    .abf-greet-u span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .abf-dots{display:flex;justify-content:center;gap:4px}
    .abf-dot{width:6px;height:6px;border-radius:4px;background:#cbd5e1}
    .abf-dot--on{width:14px;background:var(--abf-accent,#0e7490)}
    .abf-shortcuts{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
    .abf-sc{display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 2px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:7px;font-weight:600;color:#475569;text-align:center;line-height:1.1}
    .abf-quick{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:auto}
    .abf-q{display:flex;align-items:center;gap:4px;padding:6px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:7px;font-weight:600;color:#64748b}
    .abf-nav{display:flex;justify-content:space-around;height:34px;border-top:1px solid #e2e8f0;background:#fff;align-items:center;margin:0 -10px;padding:0 4px}
    .abf-ni{display:flex;align-items:center;justify-content:center;width:28px;height:28px;color:#94a3b8}
    .abf-ni--on{color:var(--abf-accent,#0e7490)}
    .abf--dark .abf-name,.abf--dark .abf-greet-t{color:#e2e8f0}
    .abf--dark .abf-sc{background:#111827;border-color:#1f2937;color:#cbd5e1}
    .abf--dark .abf-q{background:#0f172a;border-color:#1e293b;color:#94a3b8}
    .abf--dark .abf-nav{background:#0f172a;border-color:#1e293b}
    .abf--dark .abf-h-ico{color:#94a3b8}
  `],
})
export class AppBannerPreviewFrameComponent {
  readonly atalhos = ATALHOS;
  readonly acessoRapido = ACESSO;
  readonly nav = NAV;
  @Input() dark = false;
  @Input() accent = '#0e7490';
}