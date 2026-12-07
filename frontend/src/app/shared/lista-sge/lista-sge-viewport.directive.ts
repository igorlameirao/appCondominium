import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { TAMANHO_PAGINA_LISTA_PADRAO } from './lista-sge-pagina.util';
import {
  detalharMedicaoEspacoScrollTabela,
  estimarAlturaScrollMaxInicial,
  estimarTamanhoPaginaInicial,
  logListaSgeViewportDebug,
  medirListaSgeViewport,
} from './lista-sge-viewport.util';

/**
 * Recalcula tamanho de página e altura máxima da tabela conforme a área útil do shell.
 * Colocar no `.content-wrapper.lst-wrapper` da listagem.
 *
 * ResizeObserver / visualViewport / requestAnimationFrame correm fora da NgZone;
 * a emissão de `tamanhoPaginaChange` (e a medição que a precede) reentra na zona
 * para a CD refletir loading/pageSize sem exigir clique no documento.
 */
@Directive({
  selector: '.lst-wrapper[lstSgeViewport]',
  standalone: true,
})
export class ListaSgeViewport implements OnInit, AfterViewInit, OnDestroy, OnChanges {
  private static seqInstancia = 0;

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly instanceId = ++ListaSgeViewport.seqInstancia;

  @Input() tamanhoPagina = TAMANHO_PAGINA_LISTA_PADRAO;
  @Output() tamanhoPaginaChange = new EventEmitter<number>();

  @Input() totalItens = 0;
  @Input() itensNaPagina = 0;
  @Input() filtrosRecolhidos = false;

  /** Quando false, só ajusta altura visual (ex.: grade de horários sem API paginada). */
  @Input() paginacaoApi = true;

  private mainResizeObserver: ResizeObserver | null = null;
  private frameScroll = 0;
  private frameCapacidade = 0;
  private ultimaCapacidade = -1;
  private vistaInicializada = false;

  ngOnInit(): void {
    this.aplicarEstimativaScroll();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['filtrosRecolhidos'] && !changes['filtrosRecolhidos'].firstChange) {
      logListaSgeViewportDebug('input:filtrosRecolhidos', {
        instanceId: this.instanceId,
        recolhidos: changes['filtrosRecolhidos'].currentValue,
      });
      this.agendarMedicaoCapacidade('filtrosRecolhidos');
    }

    if (changes['itensNaPagina'] || changes['totalItens'] || changes['tamanhoPagina']) {
      if (changes['itensNaPagina']?.firstChange || changes['tamanhoPagina']?.firstChange) {
        this.aplicarEstimativaScroll();
      } else if (!changes['filtrosRecolhidos']) {
        const itensAnterior = Number(changes['itensNaPagina']?.previousValue ?? 0);
        const itensAtual = Number(changes['itensNaPagina']?.currentValue ?? this.itensNaPagina);
        // 0→N: layout (chrome/filtros) já estabilizou com grade; remedir capacidade.
        // N→M: só altura de scroll — evita ciclo capacidade↔HTTP.
        const gradePassouATerLinhas =
          !!changes['itensNaPagina'] && itensAnterior <= 0 && itensAtual > 0;
        if (gradePassouATerLinhas) {
          logListaSgeViewportDebug('input:primeira_grade', {
            instanceId: this.instanceId,
            itensAtual,
          });
          this.agendarMedicaoCapacidade('itensNaPagina:primeiraGrade');
        } else {
          logListaSgeViewportDebug('input:apenas_scroll', {
            instanceId: this.instanceId,
            keys: Object.keys(changes),
          });
          this.agendarAtualizacaoScroll('ngOnChanges');
        }
      }
    }
  }

  ngAfterViewInit(): void {
    this.aplicarEstimativaScroll();
    this.configurarObservadores();
    this.vistaInicializada = true;
    this.agendarMedicaoCapacidade('afterViewInit');
    this.agendarAtualizacaoScroll('afterViewInit');
  }

  ngOnDestroy(): void {
    this.mainResizeObserver?.disconnect();
    if (this.frameScroll) cancelAnimationFrame(this.frameScroll);
    if (this.frameCapacidade) cancelAnimationFrame(this.frameCapacidade);
    visualViewport?.removeEventListener('resize', this.onViewportResize);
    window.removeEventListener('resize', this.onViewportResize);
  }

  private configurarObservadores(): void {
    const main = this.host.closest('.app-premium-main') as HTMLElement | null;
    if (main && typeof ResizeObserver !== 'undefined') {
      // Observer permanece fora da zona; a reentrada ocorre no rAF de capacidade.
      this.mainResizeObserver = new ResizeObserver(() =>
        this.agendarMedicaoCapacidade('resizeObserver:main'),
      );
      this.mainResizeObserver.observe(main);
    }

    visualViewport?.addEventListener('resize', this.onViewportResize);
    window.addEventListener('resize', this.onViewportResize);
  }

  private readonly onViewportResize = (): void => {
    logListaSgeViewportDebug('event:viewportResize', { instanceId: this.instanceId });
    this.agendarMedicaoCapacidade('viewportResize');
  };

  private agendarAtualizacaoScroll(origem: string): void {
    if (this.frameScroll) cancelAnimationFrame(this.frameScroll);
    this.frameScroll = requestAnimationFrame(() => {
      this.frameScroll = 0;
      // Só CSS vars — sem estado Angular; não precisa NgZone.
      this.atualizarAlturaScroll(origem);
    });
  }

  private agendarMedicaoCapacidade(origem: string): void {
    if (!this.paginacaoApi) return;
    if (this.frameCapacidade) cancelAnimationFrame(this.frameCapacidade);
    this.frameCapacidade = requestAnimationFrame(() => {
      this.frameCapacidade = 0;
      this.zone.run(() => this.avaliarCapacidade(origem));
    });
  }

  private linhasParaAlturaScroll(): number {
    if (this.itensNaPagina > 0) return this.itensNaPagina;
    if (!this.paginacaoApi) return 0;
    return Math.max(this.tamanhoPagina, estimarTamanhoPaginaInicial());
  }

  private aplicarEstimativaScroll(): void {
    const linhas = this.linhasParaAlturaScroll();
    if (linhas <= 0) {
      this.host.style.removeProperty('--lst-scroll-max-altura-estimada');
      return;
    }

    const altura = estimarAlturaScrollMaxInicial(linhas, this.filtrosRecolhidos);
    if (altura != null) {
      const valor = `${altura}px`;
      if (this.host.style.getPropertyValue('--lst-scroll-max-altura-estimada') !== valor) {
        this.host.style.setProperty('--lst-scroll-max-altura-estimada', valor);
      }
    }
  }

  private atualizarAlturaScroll(origem: string): void {
    const linhasReferencia = this.linhasParaAlturaScroll();
    if (linhasReferencia <= 0) {
      if (this.host.style.getPropertyValue('--lst-scroll-max-altura')) {
        this.host.style.removeProperty('--lst-scroll-max-altura');
      }
      if (this.host.style.getPropertyValue('--lst-scroll-max-altura-estimada')) {
        this.host.style.removeProperty('--lst-scroll-max-altura-estimada');
      }
      return;
    }

    const medicao = medirListaSgeViewport(this.host, linhasReferencia);
    let alturaScrollMax = medicao.alturaScrollMax;
    if (this.host.classList.contains('cc-wrapper') && medicao.espacoScroll > 0) {
      alturaScrollMax = Math.ceil(medicao.espacoScroll);
    }
    if (alturaScrollMax != null) {
      const valor = `${alturaScrollMax}px`;
      if (this.host.style.getPropertyValue('--lst-scroll-max-altura') !== valor) {
        this.host.style.setProperty('--lst-scroll-max-altura', valor);
        logListaSgeViewportDebug('scroll:maxHeight', {
          instanceId: this.instanceId,
          origem,
          linhasReferencia,
          alturaScrollMax,
          espacoScroll: medicao.espacoScroll,
          detalheEspaco: detalharMedicaoEspacoScrollTabela(this.host),
        });
      }
    }
  }

  private avaliarCapacidade(origem: string): void {
    if (!this.vistaInicializada) return;

    const detalheEspaco = detalharMedicaoEspacoScrollTabela(this.host);
    const medicao = medirListaSgeViewport(this.host, 0);
    const { capacidade, espacoScroll, alturaLinha, alturaThead } = medicao;

    logListaSgeViewportDebug('medicao:capacidade', {
      instanceId: this.instanceId,
      origem,
      espacoScroll,
      capacidade,
      tamanhoPagina: this.tamanhoPagina,
      itensNaPagina: this.itensNaPagina,
      alturaLinha,
      alturaThead,
      detalheEspaco,
    });

    const scroll = this.host.querySelector('.lst-tabela__scroll');
    const temLinhasGrade = !!scroll?.querySelector('tbody tr');

    // Grade vazia: medição subestima (filtros altos / card ainda estreito) e emitia
    // TAMANHO_PAGINA_MIN (3), travando a listagem. A 1ª carga usa o estimado; remedir em 0→N.
    if (!temLinhasGrade) {
      logListaSgeViewportDebug('capacidade:adiada_grade_vazia', {
        instanceId: this.instanceId,
        origem,
        capacidade,
        espacoScroll,
      });
      return;
    }

    if (capacidade === this.tamanhoPagina) {
      this.ultimaCapacidade = capacidade;
      return;
    }

    if (capacidade === this.ultimaCapacidade) {
      return;
    }

    this.ultimaCapacidade = capacidade;
    logListaSgeViewportDebug('capacidade:emit', {
      instanceId: this.instanceId,
      origem,
      capacidade,
      pageSizeAnterior: this.tamanhoPagina,
      espacoScroll,
      detalheEspaco,
    });
    this.tamanhoPaginaChange.emit(capacidade);
  }
}
