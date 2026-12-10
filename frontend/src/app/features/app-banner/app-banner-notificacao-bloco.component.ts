import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-app-banner-notificacao-bloco',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="ab-notif">
      <div class="ab-notif__switches">
        <div class="cad-switch-linha">
          <label class="cad-switch">
            <input type="checkbox" [ngModel]="notificarPush" (ngModelChange)="notificarPushChange.emit($event)"
              name="notificarPush" [disabled]="disabled" />
            <span class="cad-switch-trilha" aria-hidden="true"></span>
          </label>
          <span class="cad-switch-estado">No aplicativo</span>
        </div>
        <div class="cad-switch-linha">
          <label class="cad-switch">
            <input type="checkbox" [ngModel]="notificarEmail" (ngModelChange)="notificarEmailChange.emit($event)"
              name="notificarEmail" [disabled]="disabled" />
            <span class="cad-switch-trilha" aria-hidden="true"></span>
          </label>
          <span class="cad-switch-estado">Por e-mail</span>
        </div>
      </div>
      <p class="ab-notif__orientacao">
        O envio respeita o público selecionado e as preferências individuais de cada morador em Minha Conta.
      </p>
    </div>
  `,
  styles: [`
    .ab-notif{margin:0 0 12px}
    .ab-notif__switches{display:flex;flex-wrap:wrap;gap:16px 28px;align-items:center}
    .ab-notif__orientacao{margin:10px 0 0;font-size:12px;line-height:1.45;color:#64748b;max-width:42rem}
  `],
})
export class AppBannerNotificacaoBlocoComponent {
  @Input() disabled = false;
  @Input() notificarPush = false;
  @Output() notificarPushChange = new EventEmitter<boolean>();
  @Input() notificarEmail = false;
  @Output() notificarEmailChange = new EventEmitter<boolean>();
}