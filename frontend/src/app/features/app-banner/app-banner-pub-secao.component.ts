import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';

@Component({
  selector: 'app-app-banner-pub-secao',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <section class="ab-pub-sec" [attr.aria-labelledby]="idTitulo">
      <header class="ab-pub-sec__cab">
        <app-icone [nome]="icone" [tamanho]="20" class="ab-pub-sec__ico" />
        <h3 class="ab-pub-sec__titulo" [id]="idTitulo">{{ titulo }}</h3>
      </header>
      <div class="ab-pub-sec__corpo">
        <ng-content />
      </div>
    </section>
  `,
  styles: [`
    :host{display:block;min-width:0}
    .ab-pub-sec{margin:0;padding:0 0 20px;border-bottom:1px solid #e2e8f0}
    .ab-pub-sec:last-child{border-bottom:0;padding-bottom:0}
    .ab-pub-sec__cab{display:flex;align-items:center;gap:10px;margin-bottom:16px}
    .ab-pub-sec__ico{color:var(--cad-primary,#0e7490);flex-shrink:0}
    .ab-pub-sec__titulo{margin:0;font-size:15px;font-weight:700;color:#0f172a;line-height:1.2}
    .ab-pub-sec__corpo{min-width:0}
  `],
})
export class AppBannerPubSecaoComponent {
  @Input() titulo = '';
  @Input() icone = 'info';
  @Input() idTitulo = 'ab-pub-sec';
}