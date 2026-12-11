import {
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Icone } from '../../shared/icone';
import { AppBannerPreviewCardComponent } from '../app-banner/app-banner-preview-card.component';
import { APP_BANNER_FORMATO, APP_BANNER_TIPO_DESTINO } from '../app-banner/app-banner.model';
import { InicioBannerViewModel } from './inicio-banner.model';
import { executarDestinoBanner } from './inicio-banner-actions.util';
import {
  InicioBannerModalFechamento,
  InicioBannerModalModo,
  InicioBannerSaibaModalComponent,
} from './inicio-banner-saiba-modal.component';

@Component({
  selector: 'app-inicio-banner-carousel',
  standalone: true,
  imports: [CommonModule, Icone, AppBannerPreviewCardComponent, InicioBannerSaibaModalComponent],
  template: `
    <section
      #secaoCarrossel
      *ngIf="banners.length"
      class="inicio-banner-carousel"
      aria-roledescription="carrossel"
      [attr.aria-label]="'Destaques do condomínio'"
      (mouseenter)="onPointerPause(true)"
      (mouseleave)="onPointerPause(false)"
      (focusin)="onFocusIn()"
      (focusout)="onFocusOut($event)">
      <div class="inicio-banner-carousel__viewport">
        <button
          *ngIf="banners.length > 1"
          type="button"
          class="inicio-banner-carousel__nav inicio-banner-carousel__nav--edge"
          (click)="prev()"
          aria-label="Banner anterior">
          <app-icone nome="chevron-left" [tamanho]="18" />
        </button>

        <div
          class="inicio-banner-carousel__slide-wrap"
          role="tabpanel"
          [id]="'inicio-banner-slide-' + index"
          [attr.aria-label]="slideAtual.titulo">
          <button
            *ngIf="slideClicavel; else slideEstatico"
            type="button"
            class="inicio-banner-carousel__hit"
            (click)="onSlideClick()">
            <ng-container *ngTemplateOutlet="slideInner" />
          </button>
          <ng-template #slideEstatico>
            <div class="inicio-banner-carousel__hit inicio-banner-carousel__hit--static">
              <ng-container *ngTemplateOutlet="slideInner" />
            </div>
          </ng-template>
        </div>

        <button
          *ngIf="banners.length > 1"
          type="button"
          class="inicio-banner-carousel__nav inicio-banner-carousel__nav--edge"
          (click)="next()"
          aria-label="Próximo banner">
          <app-icone nome="chevron-right" [tamanho]="18" />
        </button>
      </div>

      <ng-template #slideInner>
        <ng-container *ngIf="slideAtual.isArteCompleta && slideAtual.urlArte; else cardSlide">
          <div class="inicio-banner-carousel__arte">
            <img
              [src]="slideAtual.urlArte!"
              alt=""
              [ngStyle]="slideAtual.estiloArte"
              [class.inicio-banner-carousel__arte-img--contain]="slideAtual.arteUsarContain"
              [class.inicio-banner-carousel__arte-img--framed]="!slideAtual.arteUsarContain" />
          </div>
        </ng-container>
        <ng-template #cardSlide>
          <app-app-banner-preview-card
            class="inicio-banner-carousel__card"
            [estiloVisual]="slideAtual.estiloVisual"
            [cor]="slideAtual.corDestaque"
            [cor2]="slideAtual.corSecundaria"
            [categoria]="slideAtual.rotuloCategoria"
            [titulo]="slideAtual.titulo"
            [subtitulo]="slideAtual.subtitulo"
            [rotuloAcao]="slideAtual.exibirAcao ? slideAtual.rotuloAcao : ''"
            [iconeSub]="slideAtual.iconeSubtitulo"
            [iconeLateral]="slideAtual.iconeLateral"
            [previewLateral]="previewLateralAtual"
            [estiloLateral]="slideAtual.estiloLateral" />
        </ng-template>
      </ng-template>

    </section>

    <app-inicio-banner-saiba-modal
      *ngIf="modalBanner && modalModo"
      [banner]="modalBanner"
      [modo]="modalModo"
      (fechar)="fecharModal($event)" />
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-height: 0;
      max-height: 100%;
      overflow: hidden;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc {
      height: 100%;
      max-height: 100%;
      min-height: 0;
      overflow: hidden;
      border-radius: var(--app-radius-xl, 16px);
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__body {
      padding: 10px 12px;
      gap: 6px;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__title {
      font-size: clamp(0.85rem, 1.2vw, 1.05rem);
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__sub,
    :host ::ng-deep .inicio-banner-carousel__card .abc__sub span {
      font-size: clamp(0.68rem, 1vw, 0.8rem);
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__cat {
      font-size: 0.62rem;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__acao {
      font-size: clamp(0.68rem, 0.95vw, 0.8rem);
      align-self: flex-start;
      width: fit-content;
      max-width: 100%;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__acao--pill {
      display: inline-flex;
      width: fit-content;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__body {
      justify-content: flex-start;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__side {
      flex: 0 0 clamp(64px, 30%, 110px);
      max-width: 34%;
      min-width: 56px;
      min-height: 0;
      align-self: stretch;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__side img {
      height: 100%;
      max-height: 100%;
      object-fit: cover;
    }
    :host ::ng-deep .inicio-banner-carousel__card .abc__ph {
      min-height: 0;
    }
  `],
})
export class InicioBannerCarouselComponent implements OnChanges, OnDestroy {
  private readonly router = inject(Router);

  @ViewChild('secaoCarrossel') private secaoCarrossel?: ElementRef<HTMLElement>;

  @Input({ required: true }) banners: InicioBannerViewModel[] = [];

  index = 0;
  private autoTimer: ReturnType<typeof setInterval> | null = null;
  private pointerPause = false;
  private focusPause = false;
  private modalAberto = false;

  modalBanner: InicioBannerViewModel | null = null;
  modalModo: InicioBannerModalModo | null = null;

  get slideAtual(): InicioBannerViewModel {
    return this.banners[this.index] ?? this.banners[0];
  }

  get previewLateralAtual(): string | null {
    const s = this.slideAtual;
    if (s.formato === APP_BANNER_FORMATO.fotoPersonalizada && s.urlLateral) {
      return s.urlLateral;
    }
    return null;
  }

  get slideClicavel(): boolean {
    const d = this.slideAtual?.tipoDestino;
    return d != null && d !== APP_BANNER_TIPO_DESTINO.nenhuma;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['banners']) {
      this.index = Math.min(this.index, Math.max(0, this.banners.length - 1));
      this.sincronizarAuto();
    }
  }

  ngOnDestroy(): void {
    this.stopAuto();
  }

  onPointerPause(paused: boolean): void {
    this.pointerPause = paused;
    this.sincronizarAuto();
  }

  onFocusIn(): void {
    this.focusPause = true;
    this.sincronizarAuto();
  }

  onFocusOut(event: FocusEvent): void {
    const secao = this.secaoCarrossel?.nativeElement;
    const next = event.relatedTarget;
    if (secao && next instanceof Node && secao.contains(next)) return;
    this.focusPause = false;
    this.sincronizarAuto();
  }

  prev(): void {
    if (this.banners.length < 2) return;
    this.index = (this.index - 1 + this.banners.length) % this.banners.length;
    this.sincronizarAuto();
  }

  next(): void {
    if (this.banners.length < 2) return;
    this.index = (this.index + 1) % this.banners.length;
    this.sincronizarAuto();
  }

  goTo(i: number): void {
    this.index = i;
    this.sincronizarAuto();
  }

  onSlideClick(): void {
    executarDestinoBanner(this.slideAtual, this.router, {
      detalhes: () => {
        this.modalBanner = this.slideAtual;
        this.modalModo = 'detalhes';
      },
      ampliar: () => {
        this.modalBanner = this.slideAtual;
        this.modalModo = 'ampliar';
      },
    });
    if (this.modalBanner) {
      this.modalAberto = true;
      this.sincronizarAuto();
    }
  }

  fecharModal(origem: InicioBannerModalFechamento = 'interacao'): void {
    this.modalBanner = null;
    this.modalModo = null;
    this.modalAberto = false;
    // Após o *ngIf remover o overlay, o Escape repõe foco no botão do slide (diferente do
    // fecho por clique, em que o botão focado some e o foco vai para document.body).
    setTimeout(() => this.reconciliarAutoAposFechamentoModal(origem), 0);
  }

  private reconciliarAutoAposFechamentoModal(origem: InicioBannerModalFechamento): void {
    const secao = this.secaoCarrossel?.nativeElement;
    let ativo = document.activeElement;
    if (
      origem === 'escape' &&
      secao &&
      ativo instanceof HTMLElement &&
      secao.contains(ativo)
    ) {
      ativo.blur();
      ativo = document.activeElement;
    }
    this.focusPause = !!(secao && ativo instanceof Node && secao.contains(ativo));
    this.sincronizarAuto();
  }

  private devePausarAuto(): boolean {
    return this.modalAberto || this.pointerPause || this.focusPause;
  }

  /** Um único ponto para iniciar/parar o intervalo sem duplicar temporizadores. */
  private sincronizarAuto(): void {
    this.stopAuto();
    if (this.devePausarAuto() || this.banners.length < 2) return;
    this.autoTimer = setInterval(() => {
      this.index = (this.index + 1) % this.banners.length;
    }, 6000);
  }

  private stopAuto(): void {
    if (this.autoTimer != null) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }
  }
}