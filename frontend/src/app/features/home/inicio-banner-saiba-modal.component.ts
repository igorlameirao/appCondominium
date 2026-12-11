import { Component, EventEmitter, HostListener, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Icone } from '../../shared/icone';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { APP_BANNER_FORMATO } from '../app-banner/app-banner.model';
import { InicioBannerViewModel } from './inicio-banner.model';

export type InicioBannerModalModo = 'detalhes' | 'ampliar';
export type InicioBannerModalFechamento = 'escape' | 'interacao';

@Component({
  selector: 'app-inicio-banner-saiba-modal',
  standalone: true,
  imports: [CommonModule, Icone, AnexarAoBodyDirective],
  template: `
    <div
      class="confirm-overlay inicio-banner-saiba-overlay"
      appAnexarAoBody
      role="presentation"
      (click)="emitFechamento('interacao')">
      <div
        *ngIf="banner"
        class="confirm-modal inicio-banner-saiba-modal"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'inicio-banner-saiba-titulo'"
        [style.--banner-cor]="corDestaque"
        [style.--banner-cor-suave]="corSuave"
        (click)="$event.stopPropagation()"
        tabindex="-1">
        <button
          type="button"
          class="inicio-banner-saiba-modal__x"
          (click)="emitFechamento('interacao')"
          aria-label="Fechar">
          <app-icone nome="x" [tamanho]="18" />
        </button>

        <div class="inicio-banner-saiba-modal__corpo">
          <div class="inicio-banner-saiba-modal__visual" aria-hidden="true">
            <ng-container [ngSwitch]="visual">
              <div *ngSwitchCase="'arte'" class="inicio-banner-saiba-modal__arte">
                <img
                  [src]="banner.urlArte!"
                  alt=""
                  [ngStyle]="banner.estiloArte"
                  [class.inicio-banner-saiba-modal__arte--contain]="banner.arteUsarContain" />
              </div>
              <div *ngSwitchCase="'foto'" class="inicio-banner-saiba-modal__foto">
                <img [src]="banner.urlLateral!" alt="" [ngStyle]="banner.estiloLateral" />
              </div>
              <div *ngSwitchDefault class="inicio-banner-saiba-modal__icone">
                <app-icone [nome]="banner.iconeLateral" [tamanho]="40" />
              </div>
            </ng-container>
          </div>

          <div class="inicio-banner-saiba-modal__conteudo">
            <ng-container *ngIf="modo === 'detalhes'; else ampliarConteudo">
              <span class="inicio-banner-saiba-modal__cat">{{ banner.rotuloCategoria }}</span>
              <h2 class="inicio-banner-saiba-modal__titulo" id="inicio-banner-saiba-titulo">
                {{ banner.titulo }}
              </h2>
              <div
                *ngIf="htmlDescricao as html"
                class="inicio-banner-saiba-modal__richtext"
                [innerHTML]="html"></div>
            </ng-container>
            <ng-template #ampliarConteudo>
              <h2 class="inicio-banner-saiba-modal__titulo" id="inicio-banner-saiba-titulo">
                {{ banner.titulo }}
              </h2>
              <p *ngIf="banner.subtitulo" class="inicio-banner-saiba-modal__sub">{{ banner.subtitulo }}</p>
            </ng-template>
          </div>
        </div>

        <footer class="inicio-banner-saiba-modal__rodape">
          <button
            type="button"
            class="inicio-banner-saiba-modal__fechar"
            (click)="emitFechamento('interacao')">
            Fechar
          </button>
        </footer>
      </div>
    </div>
  `,
})
export class InicioBannerSaibaModalComponent {
  private readonly sanitizer = inject(DomSanitizer);

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(ev: KeyboardEvent): void {
    ev.preventDefault();
    this.emitFechamento('escape');
  }

  emitFechamento(origem: InicioBannerModalFechamento): void {
    this.fechar.emit(origem);
  }

  @Input({ required: true }) banner!: InicioBannerViewModel;
  @Input({ required: true }) modo: InicioBannerModalModo = 'detalhes';
  @Output() fechar = new EventEmitter<InicioBannerModalFechamento>();

  get corDestaque(): string {
    return this.banner?.corDestaque?.trim() || '#0e7490';
  }

  get corSuave(): string {
    const cor = this.corDestaque;
    return `color-mix(in srgb, ${cor} 14%, #fff)`;
  }

  get visual(): 'arte' | 'foto' | 'icone' {
    const b = this.banner;
    if (this.modo === 'ampliar') {
      if (b.isArteCompleta && b.urlArte) return 'arte';
      if (b.urlLateral) return 'foto';
    }
    if (b.isArteCompleta && b.urlArte) return 'arte';
    if (b.formato === APP_BANNER_FORMATO.fotoPersonalizada && b.urlLateral) return 'foto';
    return 'icone';
  }

  get htmlDescricao(): SafeHtml | null {
    const raw = this.banner?.descricaoCompletaHtml;
    if (!raw) return null;
    return this.sanitizer.bypassSecurityTrustHtml(raw);
  }
}