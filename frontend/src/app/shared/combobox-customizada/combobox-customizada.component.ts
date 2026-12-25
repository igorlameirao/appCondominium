import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule, NgStyle } from '@angular/common';
import {
  ControlValueAccessor,
  FormsModule,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';
import { Observable, of, Subscription } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { COMBO_DEPENDENTE_ROTULOS } from './combobox-dependente.util';
import {
  HybridRemoteSearchSession,
  hybridSearchTextMatches,
  normalizeHybridSearchText,
} from './hybrid-remote-search.util';

export interface ComboboxOption {
  value: number | string;
  label: string;
  disabled?: boolean;
}

/** Contrato legado SCO (busca remota via `fetchItems`). */
export interface ComboboxItem {
  id: string;
  label: string;
}

const MARGEM = 4;
const ALTURA_MAX_PAINEL = 320;
const MIN_ESPACO_ABAIXO = 180;
const REMOTE_DEBOUNCE_MS = 300;
const MAX_ENTRADAS_CACHE_REMOTO = 32;

/** RT-Gerais 07 — combobox digitável com filtro e paginação (layout SGE). */
@Component({
  selector: 'app-combobox-customizada',
  standalone: true,
  imports: [CommonModule, FormsModule, NgStyle],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ComboboxCustomizadaComponent),
      multi: true,
    },
  ],
  host: { style: 'display:block;width:100%;max-width:100%' },
  styles: [
    `
      .combo-seta {
        pointer-events: auto;
        border: none;
        background: transparent;
        padding: 0;
        margin: 0;
        cursor: pointer;
        font: inherit;
        line-height: 1;
      }
    `,
  ],
  template: `
    <div
      class="combo"
      [class.aberto]="open"
      [class.desabilitado]="campoDesabilitado || optionsLoading"
      [class.combo--aguardando-opcoes]="optionsLoading"
      [class.combo--invalido]="invalido"
      [class.combo--acima]="abreAcima">
      <div class="combo-display" #display>
        <input
          type="text"
          class="combo-input ccb-input"
          [id]="effectiveInputId || null"
          [attr.name]="name || null"
          [(ngModel)]="search"
          [ngModelOptions]="{ standalone: true }"
          (mousedown)="aoMouseDownInput($event)"
          (focus)="aoFocoInput()"
          (blur)="onInputBlur()"
          (input)="onSearch()"
          (keydown)="aoKeydown($event)"
          (paste)="aoColar($event)"
          role="combobox"
          [attr.aria-expanded]="open"
          [attr.aria-controls]="listboxId"
          [attr.aria-activedescendant]="activeDescendantId"
          [attr.aria-autocomplete]="'list'"
          [attr.aria-busy]="optionsLoading || null"
          [attr.aria-disabled]="campoDesabilitado || null"
          [placeholder]="effectivePlaceholder"
          [disabled]="campoDesabilitado"
          [readonly]="optionsLoading"
          [required]="required"
          [attr.aria-label]="ariaLabel || null"
          autocomplete="off" />
        <button
          type="button"
          class="combo-clear"
          *ngIf="allowClear && temValorSelecionado && !interacaoBloqueada"
          (mousedown)="$event.preventDefault()"
          (click)="clear()"
          tabindex="-1"
          aria-label="Limpar">×</button>
        <button
          type="button"
          class="combo-seta"
          tabindex="-1"
          aria-label="Expandir ou recolher lista"
          (mousedown)="$event.preventDefault()"
          (click)="alternarPainelSeta($event)">
          ▼
        </button>
      </div>
      @if (open && !interacaoBloqueada) {
        <div class="combo-panel" #painel [ngStyle]="painelEstilo">
          <div class="combo-lista" role="listbox" [attr.id]="listboxId">
            @for (o of visibleOptions; track o.value; let i = $index) {
              <button
                type="button"
                class="combo-item"
                [class.selecionado]="selecionado(o)"
                [class.combo-item--ativo]="indiceDestaqueNaPagina === i"
                [class.combo-item--desabilitado]="o.disabled"
                role="option"
                [attr.id]="opcaoDomId(i)"
                [attr.aria-selected]="selecionado(o)"
                [disabled]="o.disabled === true"
                (mousedown)="$event.preventDefault(); select(o)">{{ o.label }}</button>
            }
            @if (!visibleOptions.length && mensagemListaVazia) {
              <div
                class="combo-vazio"
                [class.combo-vazio--carregando]="exibirCarregamentoRemoto"
                [class.combo-vazio--dica]="exibirSomenteDicaMinCaracteres">
                @if (exibirCarregamentoRemoto) {
                  <span class="combo-vazio__spinner" aria-hidden="true"></span>
                }
                <span>{{ mensagemListaVazia }}</span>
              </div>
            }
            @if (exibirDicaMinCaracteresRodape) {
              <div class="combo-dica-min" role="note">{{ textoDicaMinCaracteres }}</div>
            }
          </div>
          @if (totalPages > 1) {
            <div class="combo-page">
              <button type="button" [disabled]="page <= 1" (mousedown)="$event.preventDefault()" (click)="prev()">« Anterior</button>
              <span>Página {{ page }} de {{ totalPages }}</span>
              <button type="button" [disabled]="page >= totalPages" (mousedown)="$event.preventDefault()" (click)="next()">Próxima »</button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ComboboxCustomizadaComponent implements ControlValueAccessor, OnChanges, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly cd = inject(ChangeDetectorRef);

  @Input() options: ComboboxOption[] = [];
  @Input() value: number | string | null | undefined = null;
  @Input() name = '';
  @Input() disabled = false;
  @Input() required = false;
  @Input() placeholder = 'Selecione ou pesquise...';
  @Input() placeholderDisabled = 'Indisponível';
  /** Dependência ainda não satisfeita (ex.: unidade não selecionada). */
  @Input() optionsBlocked = false;
  /** Itens da combo estão sendo carregados após a dependência. */
  @Input() optionsLoading = false;
  @Input() placeholderListaNaoCarregada = COMBO_DEPENDENTE_ROTULOS.listaNaoCarregada;
  @Input() placeholderCarregando = COMBO_DEPENDENTE_ROTULOS.carregando;
  /** Alias legado — equivale a `minSearchLength` em buscas remotas. */
  @Input() minChars = 0;
  /** Rótulo ao editar antes da lista carregar (legado `fetchItems`). */
  @Input() displayLabel: string | null | undefined;
  @Input() fetchItems: ((query: string) => Observable<ComboboxItem[]>) | null = null;
  @Input() pageSize = 15;
  /**
   * Busca remota (pai via `searchChange`/`options` ou `fetchItems`).
   * Com lote completo, a combo refina localmente sem novo remoto (pesquisa híbrida).
   */
  @Input() remoteSearch = false;
  /** Com `remoteSearch`, só exibe a lista após esta quantidade de caracteres digitados. */
  @Input() minSearchLength = 0;
  /**
   * Total de registros da última resposta remota (`PagedResult.totalCount`).
   * Se omitido ao atualizar `options`, assume-se lote completo (`options.length`).
   */
  @Input() remoteTotalCount: number | null = null;
  /** Busca remota em andamento (resposta da API pendente). */
  @Input() remoteLoading = false;
  /** Falha na última busca remota. */
  @Input() remoteSearchError = false;
  @Input() loadingMessage = 'Pesquisando...';
  @Input() searchErrorMessage = 'Não foi possível buscar. Tente novamente.';
  @Input() inputId = '';
  @Input() ariaLabel = '';
  @Input() emptyMessage = 'Nenhum registro encontrado';
  @Input() minLengthMessage = 'Digite ao menos {n} caracteres para refinar a pesquisa.';
  /** Mensagem discreta no rodapé da lista (modo navegação inicial com `fetchItems`). */
  @Input() browseHintMessage = 'Digite ao menos {n} caracteres para refinar a pesquisa.';
  @Input() initialLoadMessage = 'Carregando opções...';
  /** Exibe o botão × para limpar a seleção (desligar em troca de contexto obrigatória). */
  @Input() allowClear = true;
  /** Quando muda (ex.: UF filtro), invalida o cache do carregamento inicial remoto. */
  @Input() remoteContextKey: string | number | null = null;
  /** Aceita o texto digitado quando não houver opção correspondente (ex.: novo bairro). */
  @Input() aceitarTextoLivre = false;
  @Output() valueChange = new EventEmitter<number | string | null>();
  @Output() blurCommit = new EventEmitter<number | string | null>();
  @Output() searchChange = new EventEmitter<string>();
  /** Enter com painel fechado (sem Shift) — avançar para o próximo campo do formulário. */
  @Output() enterAvancar = new EventEmitter<void>();
  /** Legado SCO — emite após seleção ou limpeza. */
  @Output() selectionChange = new EventEmitter<ComboboxItem | null>();

  @ViewChild('display') display?: ElementRef<HTMLElement>;
  @ViewChild('painel') painel?: ElementRef<HTMLElement>;

  search = '';
  open = false;
  abreAcima = false;
  painelEstilo: Record<string, string> = {};
  page = 1;
  filtered: ComboboxOption[] = [];
  /** Índice em `filtered` da opção destacada pelo teclado (distinto da seleção efetiva). */
  indiceDestaque: number | null = null;
  /** Após abrir, o primeiro input do usuário passa a filtrar localmente. */
  private filtrarPorTexto = false;
  private pulouCommitNoBlur = false;
  /**
   * Clique na barra de rolagem tira o foco do input. Sem isso a lista recolhe
   * antes do arraste; preventDefault na barra impede o próprio arraste.
   */
  private preservarAbertura = false;
  /** Blur ocorrido durante a rolagem: confirma o valor só quando a lista fechar de fato. */
  private blurAdiado = false;
  private recolocandoFoco = false;
  private reposicaoLigada = false;
  /** True após ↑/↓ — Enter em campo opcional vazio deve honrar o destaque. */
  private destaqueAlteradoPeloTeclado = false;
  /** Aguardando debounce antes de emitir `searchChange` (remoteSearch). */
  remotePending = false;
  private debounceSearchTimer?: ReturnType<typeof setTimeout>;
  private fetchSub?: Subscription;
  /** Cache do conjunto inicial (`fetchItems` com consulta vazia). */
  private opcoesIniciaisRemotas: ComboboxOption[] = [];
  /** União deduplicada do inicial + respostas remotas já carregadas (contexto atual). */
  private poolOpcoesRemotas: ComboboxOption[] = [];
  /** Última resposta refinada concluída para o termo (exibição sem exigir substring no rótulo). */
  private ultimoFetchRefinado: { termo: string; opcoes: ComboboxOption[] } | null = null;
  private buscaRemotaConcluida = false;
  private buscaRemotaEmAndamento = false;
  private fetchErroInterno = false;
  /** Controle de respostas fora de ordem / cancelamento lógico. */
  private remoteFetchSeq = 0;
  private readonly cacheResultadosRemotos = new Map<string, ComboboxOption[]>();
  /** Sessão híbrida (remoto + local) isolada por `remoteContextKey`. */
  private readonly hybridSession = new HybridRemoteSearchSession<ComboboxOption>();
  /** Último termo emitido em `searchChange` (modo pai). */
  private lastRemoteEmittedQuery = '';
  /** Seq da sessão ao emitir remoto para o pai. */
  private pendingParentRemoteSeq: number | null = null;
  private posicionarPainelAgendado = false;
  private cvaOnChange: (v: number | string | null) => void = () => undefined;
  private cvaOnTouched: () => void = () => undefined;

  private readonly aoReposicionar = (evento?: Event) => {
    if (!this.open) return;
    const alvo = evento?.target;
    if (alvo instanceof Node && this.painel?.nativeElement.contains(alvo)) return;
    this.posicionarPainel();
  };

  private readonly aoSoltarPonteiro = () => {
    if (!this.preservarAbertura) return;
    setTimeout(() => this.retomarFocoAposRolagem());
  };

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
  }

  get visibleOptions(): ComboboxOption[] {
    const start = (this.page - 1) * this.pageSize;
    return this.filtered.slice(start, start + this.pageSize);
  }

  get effectiveInputId(): string {
    return this.inputId || this.name;
  }

  /** `disabled` nativo no input — remove o campo da ordem de tabulação. */
  get campoDesabilitado(): boolean {
    return this.disabled || this.optionsBlocked;
  }

  /** Bloqueia abertura, seleção e edição (inclui carregamento de opções dependentes). */
  get interacaoBloqueada(): boolean {
    return this.campoDesabilitado || this.optionsLoading;
  }

  get interacaoDesabilitada(): boolean {
    return this.interacaoBloqueada;
  }

  get effectivePlaceholder(): string {
    if (this.optionsBlocked) return this.placeholderListaNaoCarregada;
    if (this.optionsLoading) return this.placeholderCarregando;
    if (this.disabled) return this.placeholderDisabled;
    return this.placeholder;
  }

  get buscaRemotaAtiva(): boolean {
    return this.remoteSearch || !!this.fetchItems;
  }

  get minBuscaEfetivo(): number {
    return this.minSearchLength > 0 ? this.minSearchLength : this.minChars;
  }

  get listboxId(): string | null {
    return this.effectiveInputId ? `${this.effectiveInputId}-listbox` : null;
  }

  get indiceDestaqueNaPagina(): number | null {
    if (this.indiceDestaque === null) return null;
    const start = (this.page - 1) * this.pageSize;
    const end = start + this.pageSize;
    if (this.indiceDestaque < start || this.indiceDestaque >= end) return null;
    return this.indiceDestaque - start;
  }

  get activeDescendantId(): string | null {
    const idx = this.indiceDestaqueNaPagina;
    if (!this.open || idx === null) return null;
    return this.opcaoDomId(idx);
  }

  get temValorSelecionado(): boolean {
    return !this.valorConsideradoVazio(this.value);
  }

  get invalido(): boolean {
    if (this.interacaoBloqueada) return false;
    return this.required && this.valorConsideradoVazio(this.value);
  }

  get exibirCarregamentoRemoto(): boolean {
    return (
      this.buscaRemotaAtiva &&
      (this.remoteLoading || this.remotePending || this.buscaRemotaEmAndamento)
    );
  }

  get textoDicaMinCaracteres(): string {
    return this.browseHintMessage.replace('{n}', String(this.minBuscaEfetivo));
  }

  get exibirDicaMinCaracteresRodape(): boolean {
    if (!this.open || !this.fetchItems) return false;
    const min = this.minBuscaEfetivo;
    if (min <= 0) return false;
    const q = this.search.trim();
    return q.length < min && this.visibleOptions.length > 0;
  }

  get exibirSomenteDicaMinCaracteres(): boolean {
    if (!this.fetchItems) return false;
    const min = this.minBuscaEfetivo;
    const q = this.search.trim();
    return min > 0 && q.length > 0 && q.length < min && !this.exibirCarregamentoRemoto;
  }

  get mensagemListaVazia(): string {
    const q = this.search.trim();
    const min = this.minBuscaEfetivo;

    if (this.buscaRemotaAtiva && (this.remoteSearchError || this.fetchErroInterno)) {
      return this.searchErrorMessage;
    }

    if (this.fetchItems) {
      const aguardandoRemoto =
        this.exibirCarregamentoRemoto || this.remotePending || this.buscaRemotaEmAndamento;
      if (
        min > 0 &&
        q.length > 0 &&
        q.length < min &&
        !this.filtered.length &&
        this.opcoesIniciaisRemotas.length > 0
      ) {
        return this.minLengthMessage.replace('{n}', String(min));
      }
      if (!this.filtered.length && aguardandoRemoto) {
        return q.length === 0 && !this.buscaRemotaConcluida
          ? this.initialLoadMessage
          : this.loadingMessage;
      }
      if (!this.filtered.length && !aguardandoRemoto) {
        return this.emptyMessage;
      }
      return '';
    }

    if (this.exibirCarregamentoRemoto) {
      return this.loadingMessage;
    }

    if (min > 0 && q.length > 0 && q.length < min) {
      return this.minLengthMessage.replace('{n}', String(min));
    }
    if (!this.filtered.length) {
      return this.emptyMessage;
    }
    return '';
  }

  writeValue(v: number | string | null): void {
    this.value = v === null || v === undefined || v === '' ? null : v;
    this.syncSearchFromValue();
  }

  registerOnChange(fn: (v: number | string | null) => void): void {
    this.cvaOnChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.cvaOnTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    this.cd.markForCheck();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) this.syncSearchFromValue();
    if (changes['displayLabel']) this.syncSearchFromValue();
    if (changes['minChars']) {
      this.minSearchLength = this.minChars;
    }
    if (changes['remoteContextKey']) {
      this.hybridSession.setContext(this.remoteContextKey);
    }
    if (changes['options'] || changes['remoteTotalCount'] || changes['remoteLoading']) {
      this.aceitarLoteRemotoDoPai();
      if (changes['options'] || changes['remoteTotalCount']) {
        this.atualizarRotuloDaSelecao();
        this.aplicarFiltroOpcoes();
        this.garantirPainelAbertoNaBuscaRemota();
      } else if (changes['remoteLoading'] && !this.remoteLoading) {
        this.aplicarFiltroOpcoes();
        this.garantirPainelAbertoNaBuscaRemota();
      }
    }
    if (
      changes['remoteLoading'] ||
      changes['remoteSearchError'] ||
      changes['optionsBlocked'] ||
      changes['optionsLoading'] ||
      changes['disabled']
    ) {
      this.cd.markForCheck();
    }
    if (changes['optionsBlocked']?.currentValue === true || changes['optionsLoading']?.currentValue === true) {
      this.fechar();
      this.syncSearchFromValue();
    }
    if (changes['fetchItems'] && !changes['fetchItems'].firstChange) {
      this.limparCacheRemoto();
    }
    if (changes['remoteContextKey'] && !changes['remoteContextKey'].firstChange) {
      this.limparCacheRemoto();
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.debounceSearchTimer);
    this.fetchSub?.unsubscribe();
    this.desligarReposicaoViewport();
  }

  @HostListener('document:mousedown', ['$event'])
  aoClicarFora(event: MouseEvent): void {
    if (!this.open) return;
    const alvo = event.target as Node | null;
    if (alvo && this.host.nativeElement.contains(alvo)) return;
    if (this.pontoDentroDoPainel(event)) {
      this.preservarAbertura = true;
      return;
    }
    this.fechar();
  }

  aoFocoInput(): void {
    if (this.interacaoBloqueada) return;
    this.abrir();
  }

  aoColar(ev: ClipboardEvent): void {
    if (this.optionsLoading) ev.preventDefault();
  }

  aoKeydown(ev: KeyboardEvent): void {
    if (this.campoDesabilitado) return;
    if (this.optionsLoading) {
      if (ev.key === 'Tab') {
        if (this.open) {
          this.pulouCommitNoBlur = true;
          this.syncSearchFromValue();
          this.fechar();
        }
        return;
      }
      ev.preventDefault();
      return;
    }
    switch (ev.key) {
      case 'ArrowDown':
        ev.preventDefault();
        if (!this.open) this.abrir();
        this.moverDestaque(1);
        break;
      case 'ArrowUp':
        ev.preventDefault();
        if (!this.open) this.abrir();
        this.moverDestaque(-1);
        break;
      case 'Escape':
        if (this.open) {
          ev.preventDefault();
          ev.stopPropagation();
          this.cancelarSemAlterar();
        }
        break;
      case 'Tab':
        if (this.open) {
          this.pulouCommitNoBlur = true;
          this.syncSearchFromValue();
          this.fechar();
        }
        break;
      case 'Enter':
        this.aoEnter(ev);
        break;
      default:
        break;
    }
  }

  aoEnter(ev: Event): void {
    const tecla = ev as KeyboardEvent;
    if (tecla.shiftKey || this.interacaoBloqueada) return;
    if (this.open) {
      ev.preventDefault();
      ev.stopPropagation();
      const qVazio = !this.search.trim();
      const semValor = this.value == null || this.value === '';
      if (!this.required && semValor && qVazio && !this.filtrarPorTexto && !this.destaqueAlteradoPeloTeclado) {
        this.fechar();
        queueMicrotask(() => this.enterAvancar.emit());
        return;
      }
      const destacada =
        this.indiceDestaque !== null ? this.filtered[this.indiceDestaque] : undefined;
      if (destacada && !destacada.disabled) {
        this.select(destacada, true);
        return;
      }
      const vis = this.visibleOptions.filter(o => !o.disabled);
      if (vis.length === 1) {
        this.select(vis[0], true);
        return;
      }
      const q = this.search.trim().toLowerCase();
      const exato = vis.find(o => o.label.toLowerCase() === q);
      if (exato) {
        this.select(exato, true);
        return;
      }
      if (!this.required && semValor && qVazio && !this.destaqueAlteradoPeloTeclado) {
        this.fechar();
        queueMicrotask(() => this.enterAvancar.emit());
      }
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    this.enterAvancar.emit();
  }

  /** Recolhe ao clicar na área de texto com o painel já aberto (combo local). Em busca remota com mínimo atingido, mantém o painel para não ocultar resultados durante a digitação. */
  aoMouseDownInput(event: MouseEvent): void {
    if (this.interacaoBloqueada) return;
    if (
      this.open &&
      this.buscaRemotaAtiva &&
      this.search.trim().length >= this.minBuscaEfetivo
    ) {
      return;
    }
    if (this.open) {
      event.preventDefault();
      this.fechar();
    }
  }

  alternarPainelSeta(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.interacaoBloqueada) return;
    if (this.open) {
      this.fechar();
      return;
    }
    const input = this.display?.nativeElement?.querySelector('input') as HTMLInputElement | null;
    input?.focus();
    this.abrir();
  }

  abrir(): void {
    if (this.recolocandoFoco) {
      this.recolocandoFoco = false;
      return;
    }
    if (this.interacaoBloqueada) return;
    this.cvaOnTouched();
    this.open = true;
    this.filtrarPorTexto = false;
    this.destaqueAlteradoPeloTeclado = false;
    if (!this.buscaRemotaAtiva) {
      this.filtered = [...this.options];
      this.page = 1;
    } else {
      this.aplicarFiltroOpcoes();
      if (this.fetchItems) {
        this.agendarBuscaRemota(0);
      }
    }
    this.reiniciarDestaque();
    this.ligarReposicaoViewport();
    this.cd.detectChanges();
    this.posicionarPainel();
    setTimeout(() => {
      this.posicionarPainel();
      if (!this.allowClear) {
        const input = this.display?.nativeElement?.querySelector('input') as HTMLInputElement | null;
        input?.select();
      }
    });
  }

  fechar(): void {
    const confirmar = this.blurAdiado;
    this.open = false;
    this.indiceDestaque = null;
    this.abreAcima = false;
    this.painelEstilo = {};
    this.preservarAbertura = false;
    this.blurAdiado = false;
    this.desligarReposicaoViewport();
    if (confirmar) {
      this.commitSearchToValue();
      this.blurCommit.emit(this.value ?? null);
    }
  }

  /** Mantém o painel aberto ao usar a barra; nos demais cliques evita o blur do input. */
  aoPressionarPainel(event: MouseEvent): void {
    if (this.cliqueMantemLista(event)) {
      this.preservarAbertura = true;
      return;
    }
    event.preventDefault();
  }

  onSearch(): void {
    if (this.optionsLoading) return;
    this.filtrarPorTexto = true;
    if (this.fetchItems) {
      this.aplicarFiltroHibridoRemoto();
    } else if (this.remoteSearch) {
      this.aplicarFiltroHibridoPai();
    } else {
      this.aplicarFiltroOpcoes();
    }

    if (this.buscaRemotaAtiva) {
      this.agendarBuscaRemota();
      this.garantirPainelAbertoNaBuscaRemota();
    } else {
      this.searchChange.emit(this.search);
    }
    if (this.value != null && this.value !== '') {
      const found = this.options.find(o => o.value == this.value);
      if (!found || found.label !== this.search) {
        this.value = null;
        this.emitValor(null, null, false);
      }
    }
    if (this.open) {
      this.cd.markForCheck();
      this.agendarReposicaoPainel();
    }
  }

  selecionado(o: ComboboxOption): boolean {
    return this.value != null && this.value == o.value;
  }

  select(o: ComboboxOption, avancarApos = false): void {
    if (o.disabled) return;
    this.value = o.value;
    this.search = o.label;
    this.emitValor(o.value, o);
    this.fechar();
    if (avancarApos) {
      queueMicrotask(() => this.enterAvancar.emit());
    }
  }

  onInputBlur(): void {
    const rolando = this.preservarAbertura;
    setTimeout(() => {
      if ((rolando || this.preservarAbertura) && this.open) {
        this.blurAdiado = true;
        return;
      }
      this.blurAdiado = true;
      this.fechar();
      if (!this.pulouCommitNoBlur) {
        this.commitSearchToValue();
      }
      this.pulouCommitNoBlur = false;
      this.blurCommit.emit(this.value ?? null);
    }, 0);
  }

  opcaoDomId(indiceNaPagina: number): string | null {
    if (!this.effectiveInputId) return null;
    return `${this.effectiveInputId}-opt-p${this.page}-i${indiceNaPagina}`;
  }

  private cancelarSemAlterar(): void {
    this.syncSearchFromValue();
    this.fechar();
  }

  private indicesNavegaveis(): number[] {
    return this.filtered
      .map((o, i) => ({ o, i }))
      .filter(x => !x.o.disabled)
      .map(x => x.i);
  }

  private moverDestaque(delta: 1 | -1): void {
    const nav = this.indicesNavegaveis();
    if (!nav.length) {
      this.indiceDestaque = null;
      return;
    }
    if (this.indiceDestaque === null) {
      if (this.value != null && this.value !== '') {
        const sel = this.filtered.findIndex(o => o.value == this.value && !o.disabled);
        this.indiceDestaque = sel >= 0 ? sel : nav[0];
      } else {
        this.indiceDestaque = delta > 0 ? nav[0] : nav[nav.length - 1];
      }
    } else {
      const pos = nav.indexOf(this.indiceDestaque);
      const base = pos >= 0 ? pos : 0;
      let next = base + delta;
      if (next < 0) next = nav.length - 1;
      if (next >= nav.length) next = 0;
      this.indiceDestaque = nav[next];
    }
    this.page = Math.floor(this.indiceDestaque / this.pageSize) + 1;
    this.destaqueAlteradoPeloTeclado = true;
    this.cd.detectChanges();
    this.scrollOpcaoDestacada();
  }

  private scrollOpcaoDestacada(): void {
    queueMicrotask(() => {
      const idx = this.indiceDestaqueNaPagina;
      if (idx === null) return;
      const lista = this.painel?.nativeElement?.querySelector('.combo-lista');
      const itens = lista?.querySelectorAll<HTMLElement>('.combo-item');
      itens?.[idx]?.scrollIntoView({ block: 'nearest' });
    });
  }

  private reiniciarDestaque(): void {
    const nav = this.indicesNavegaveis();
    if (!nav.length) {
      this.indiceDestaque = null;
      return;
    }
    if (this.value != null && this.value !== '') {
      const sel = this.filtered.findIndex(o => o.value == this.value && !o.disabled);
      this.indiceDestaque = sel >= 0 ? sel : nav[0];
    } else {
      this.indiceDestaque = nav[0];
    }
    if (this.indiceDestaque !== null) {
      this.page = Math.floor(this.indiceDestaque / this.pageSize) + 1;
    }
  }

  clear(): void {
    this.value = null;
    this.search = '';
    this.emitValor(null);
    this.onSearch();
  }

  prev(): void {
    if (this.page > 1) this.page--;
  }

  next(): void {
    if (this.page < this.totalPages) this.page++;
  }

  private posicionarPainel(): void {
    const trigger = this.display?.nativeElement;
    if (!trigger || !this.open) return;

    const rect = trigger.getBoundingClientRect();
    const espacoAbaixo = window.innerHeight - rect.bottom - MARGEM;
    const espacoAcima = rect.top - MARGEM;
    this.abreAcima = espacoAbaixo < MIN_ESPACO_ABAIXO && espacoAcima > espacoAbaixo;

    const disponivel = Math.max(120, this.abreAcima ? espacoAcima : espacoAbaixo);
    const maxAltura = Math.min(ALTURA_MAX_PAINEL, disponivel);
    const largura = Math.max(rect.width, 220);

    this.painelEstilo = {
      position: 'fixed',
      left: `${Math.min(rect.left, window.innerWidth - largura - MARGEM)}px`,
      right: 'auto',
      width: `${largura}px`,
      maxHeight: `${maxAltura}px`,
      zIndex: '2000',
      ...(this.abreAcima
        ? { top: 'auto', bottom: `${window.innerHeight - rect.top + MARGEM}px` }
        : { top: `${rect.bottom + MARGEM}px`, bottom: 'auto' }),
    };
    this.cd.markForCheck();
  }

  private agendarReposicaoPainel(): void {
    if (this.posicionarPainelAgendado) return;
    this.posicionarPainelAgendado = true;
    requestAnimationFrame(() => {
      this.posicionarPainelAgendado = false;
      if (this.open) this.posicionarPainel();
    });
  }

  private ligarReposicaoViewport(): void {
    if (this.reposicaoLigada) return;
    this.reposicaoLigada = true;
    window.addEventListener('resize', this.aoReposicionar);
    window.addEventListener('scroll', this.aoReposicionar, true);
    window.addEventListener('mouseup', this.aoSoltarPonteiro);
  }

  private desligarReposicaoViewport(): void {
    if (!this.reposicaoLigada) return;
    this.reposicaoLigada = false;
    window.removeEventListener('resize', this.aoReposicionar);
    window.removeEventListener('scroll', this.aoReposicionar, true);
    window.removeEventListener('mouseup', this.aoSoltarPonteiro);
  }

  private retomarFocoAposRolagem(): void {
    if (!this.open) {
      this.preservarAbertura = false;
      return;
    }
    this.preservarAbertura = false;
    const input = this.display?.nativeElement?.querySelector('input') as HTMLInputElement | null;
    if (!input || document.activeElement === input) {
      this.blurAdiado = false;
      return;
    }
    this.recolocandoFoco = true;
    input.focus({ preventScroll: true });
    if (document.activeElement === input) {
      this.blurAdiado = false;
      return;
    }
    this.recolocandoFoco = false;
  }

  private pontoDentroDoPainel(event: MouseEvent): boolean {
    const painel = this.painel?.nativeElement;
    if (!painel) return false;
    const rect = painel.getBoundingClientRect();
    return event.clientX >= rect.left - 2 && event.clientX <= rect.right + 2
      && event.clientY >= rect.top - 2 && event.clientY <= rect.bottom + 2;
  }

  /**
   * A barra não é um filho do DOM: o alvo do clique é a própria lista.
   * preventDefault nesse clique impede o arraste, então a lista só ignora o blur.
   */
  private cliqueMantemLista(event: MouseEvent): boolean {
    const lista = this.painel?.nativeElement.querySelector('.combo-lista') as HTMLElement | null;
    if (!lista) return false;
    const podeRolar = lista.scrollHeight > lista.clientHeight + 1 || lista.scrollWidth > lista.clientWidth + 1;
    if (!podeRolar) return false;
    if (event.target === lista) return true;
    return this.ehCliqueNaBarraDeRolagem(lista, event);
  }

  private ehCliqueNaBarraDeRolagem(lista: HTMLElement, event: MouseEvent): boolean {
    const rect = lista.getBoundingClientRect();
    const x = event.clientX;
    const y = event.clientY;
    if (x < rect.left - 1 || x > rect.right + 1 || y < rect.top - 1 || y > rect.bottom + 1) {
      return false;
    }
    const barraVertical = lista.offsetWidth - lista.clientWidth;
    const barraHorizontal = lista.offsetHeight - lista.clientHeight;
    if (barraVertical > 1) {
      const rtl = getComputedStyle(lista).direction === 'rtl';
      const naVertical = rtl ? x <= rect.left + barraVertical + 1 : x >= rect.right - barraVertical - 1;
      if (naVertical) return true;
    }
    return barraHorizontal > 1 && y >= rect.bottom - barraHorizontal - 1;
  }

  private agendarBuscaRemota(debounceMs = REMOTE_DEBOUNCE_MS): void {
    clearTimeout(this.debounceSearchTimer);
    const min = this.minBuscaEfetivo;

    if (this.fetchItems) {
      const q = this.search.trim();
      const modoInicial = min <= 0 ? q.length === 0 : q.length < min;

      if (modoInicial) {
        this.cancelarFetchRemotoPendente();
        this.remotePending = false;
        this.fetchErroInterno = false;
        this.searchChange.emit(this.search);
        this.aplicarFiltroHibridoRemoto();
        if (q.length === 0 && this.opcoesIniciaisRemotas.length === 0) {
          this.remotePending = true;
          this.cd.markForCheck();
          const runInit = () => {
            this.remotePending = false;
            this.executarFetchInterno(true, '');
            this.cd.markForCheck();
          };
          if (debounceMs <= 0) runInit();
          else this.debounceSearchTimer = setTimeout(runInit, debounceMs);
          return;
        }
        this.cd.markForCheck();
        return;
      }

      const decisao = this.hybridSession.decide(q, min);
      if (decisao === 'local') {
        this.cancelarFetchRemotoPendente();
        this.remotePending = false;
        this.aplicarFiltroHibridoRemoto();
        this.cd.markForCheck();
        return;
      }

      this.remotePending = true;
      this.cd.markForCheck();
      const run = () => {
        this.remotePending = false;
        const qAtual = this.search.trim();
        if (this.hybridSession.decide(qAtual, min) !== 'remote') {
          this.aplicarFiltroHibridoRemoto();
          this.cd.markForCheck();
          return;
        }
        this.searchChange.emit(this.search);
        this.executarFetchInterno(false, qAtual);
        this.cd.markForCheck();
      };
      if (debounceMs <= 0) {
        run();
        return;
      }
      this.debounceSearchTimer = setTimeout(run, debounceMs);
      return;
    }

    // remoteSearch com options/searchChange do pai
    const q = this.search.trim();
    const decisaoPai = this.hybridSession.decide(q, min);

    if (decisaoPai === 'clear') {
      this.hybridSession.cancelPendingRemote();
      this.pendingParentRemoteSeq = null;
      this.remotePending = false;
      this.searchChange.emit(this.search);
      this.cd.markForCheck();
      return;
    }

    if (decisaoPai === 'local') {
      this.hybridSession.cancelPendingRemote();
      this.pendingParentRemoteSeq = null;
      this.remotePending = false;
      this.aplicarFiltroHibridoPai();
      this.cd.markForCheck();
      return;
    }

    this.remotePending = true;
    this.cd.markForCheck();
    const runRemoto = () => {
      this.remotePending = false;
      const qAtual = this.search.trim();
      if (this.hybridSession.decide(qAtual, min) !== 'remote') {
        this.aplicarFiltroHibridoPai();
        this.cd.markForCheck();
        return;
      }
      this.lastRemoteEmittedQuery = qAtual;
      this.pendingParentRemoteSeq = this.hybridSession.beginRemote(qAtual);
      this.searchChange.emit(this.search);
      this.cd.markForCheck();
    };
    if (debounceMs <= 0) {
      runRemoto();
      return;
    }
    this.debounceSearchTimer = setTimeout(runRemoto, debounceMs);
  }

  private cancelarFetchRemotoPendente(): void {
    this.hybridSession.cancelPendingRemote();
    this.remoteFetchSeq++;
    this.fetchSub?.unsubscribe();
    this.buscaRemotaEmAndamento = false;
    this.remoteLoading = false;
  }

  private executarFetchInterno(cargaInicial: boolean, consultaEfetiva?: string): void {
    if (!this.fetchItems || this.interacaoBloqueada) return;
    const q = cargaInicial ? '' : (consultaEfetiva ?? this.search.trim());
    const min = this.minBuscaEfetivo;
    if (!cargaInicial && min > 0 && q.length < min) return;

    const cacheKey = this.chaveCacheRemoto(cargaInicial, q);
    const emCache = this.cacheResultadosRemotos.get(cacheKey);
    if (emCache) {
      let hybridSeq: number | undefined;
      if (!cargaInicial) {
        hybridSeq = this.hybridSession.beginRemote(q);
      }
      this.aplicarOpcoesRemotas(emCache, cargaInicial, q, emCache.length, hybridSeq);
      this.buscaRemotaConcluida = true;
      this.remotePending = false;
      this.remoteLoading = false;
      this.buscaRemotaEmAndamento = false;
      this.cd.markForCheck();
      return;
    }

    this.remoteFetchSeq++;
    const fetchSeq = this.remoteFetchSeq;
    const hybridSeq = cargaInicial ? undefined : this.hybridSession.beginRemote(q);
    this.remoteLoading = true;
    this.buscaRemotaEmAndamento = true;
    this.fetchErroInterno = false;
    this.fetchSub?.unsubscribe();
    this.fetchSub = this.fetchItems(q).pipe(
      catchError(() => {
        this.fetchErroInterno = true;
        return of([] as ComboboxItem[]);
      }),
      finalize(() => {
        if (fetchSeq !== this.remoteFetchSeq) return;
        this.remoteLoading = false;
        this.buscaRemotaEmAndamento = false;
        this.buscaRemotaConcluida = true;
        this.cd.markForCheck();
      })
    ).subscribe(items => {
      if (fetchSeq !== this.remoteFetchSeq) return;
      const qAtual = cargaInicial ? '' : this.search.trim();
      if (!cargaInicial && normalizeHybridSearchText(qAtual) !== normalizeHybridSearchText(q)) return;

      const mapped = this.mapearItensRemotos(items);
      this.registrarCacheRemoto(cacheKey, mapped);
      // Sem totalCount no contrato fetchItems: lote tratado como completo.
      this.aplicarOpcoesRemotas(mapped, cargaInicial, q, mapped.length, hybridSeq);
      this.atualizarRotuloDaSelecao();
      this.garantirPainelAbertoNaBuscaRemota();
    });
  }

  private aplicarOpcoesRemotas(
    mapped: ComboboxOption[],
    cargaInicial: boolean,
    query = '',
    totalCount = mapped.length,
    hybridSeq?: number,
  ): void {
    if (cargaInicial) {
      this.opcoesIniciaisRemotas = mapped;
      this.ultimoFetchRefinado = null;
    } else {
      const termo = query.trim() || this.search.trim();
      this.ultimoFetchRefinado = { termo, opcoes: mapped };
      if (hybridSeq != null) {
        this.hybridSession.acceptRemote(hybridSeq, termo, mapped, totalCount);
      }
    }
    this.options = mapped;
    this.reconstruirPoolRemoto();
    this.aplicarFiltroHibridoRemoto();
    this.cd.markForCheck();
  }

  private aceitarLoteRemotoDoPai(): void {
    if (!this.remoteSearch || this.fetchItems) return;
    // Evita gravar o clear intermediário do pai (`options=[]` com loading).
    if (this.remoteLoading || this.remotePending) return;
    if (this.search.trim().length < this.minBuscaEfetivo) return;
    const seq = this.pendingParentRemoteSeq;
    if (seq == null) return;
    const q = this.lastRemoteEmittedQuery.trim();
    if (!q) return;
    const total =
      this.remoteTotalCount != null && Number.isFinite(this.remoteTotalCount)
        ? this.remoteTotalCount
        : this.options.length;
    if (this.hybridSession.acceptRemote(seq, q, this.options, total)) {
      this.pendingParentRemoteSeq = null;
    }
  }

  private textoBuscaOpcao(opcao: ComboboxOption): string {
    return `${opcao.label} ${String(opcao.value ?? '')}`;
  }

  private aplicarFiltroHibridoPai(): void {
    const q = this.search.trim();
    const min = this.minBuscaEfetivo;
    if (q.length < min) {
      this.filtered = [];
      this.page = 1;
      if (this.open) this.reiniciarDestaque();
      return;
    }
    if (this.hybridSession.getLoaded()) {
      this.filtered = this.hybridSession.filterLoaded(q, o => this.textoBuscaOpcao(o));
    } else {
      this.filtered = this.filtrarOpcoesPorTexto(this.options, q);
    }
    this.page = 1;
    if (this.open) this.reiniciarDestaque();
  }

  private inputBuscaTemFoco(): boolean {
    const input = this.display?.nativeElement?.querySelector('input') as HTMLInputElement | null;
    return !!input && input === document.activeElement;
  }

  /** Com input focado e termo válido, exibe o painel (loading/resultados) sem exigir novo clique. */
  private garantirPainelAbertoNaBuscaRemota(): void {
    if (!this.buscaRemotaAtiva || this.interacaoBloqueada) return;
    if (this.search.trim().length < this.minBuscaEfetivo) return;
    if (!this.inputBuscaTemFoco()) return;

    if (!this.open) {
      this.open = true;
      this.filtrarPorTexto = false;
      this.destaqueAlteradoPeloTeclado = false;
      this.aplicarFiltroOpcoes();
      this.reiniciarDestaque();
      this.ligarReposicaoViewport();
      this.posicionarPainel();
    } else {
      this.aplicarFiltroOpcoes();
      this.agendarReposicaoPainel();
    }
    this.cd.markForCheck();
  }

  private aplicarFiltroHibridoRemoto(): void {
    const q = this.search.trim();
    const min = this.minBuscaEfetivo;
    this.reconstruirPoolRemoto();

    if (!q || (min > 0 && q.length < min)) {
      this.filtered = q
        ? this.filtrarOpcoesPorTexto(this.opcoesIniciaisRemotas, q)
        : [...this.opcoesIniciaisRemotas];
      this.page = 1;
      if (this.open) this.reiniciarDestaque();
      return;
    }

    const loaded = this.hybridSession.getLoaded();
    if (loaded && this.hybridSession.decide(q, min) === 'local') {
      this.filtered = this.hybridSession.filterLoaded(q, o => this.textoBuscaOpcao(o));
    } else {
      const locais = this.filtrarOpcoesPorTexto(this.poolOpcoesRemotas, q);
      const remotos = this.opcoesRespostaRemotaParaTermo(q);
      this.filtered = this.unirOpcoesSemDuplicata(locais, remotos);
    }
    this.page = 1;
    if (this.open) this.reiniciarDestaque();
  }

  private opcoesRespostaRemotaParaTermo(q: string): ComboboxOption[] {
    const termo = q.trim();
    const min = this.minBuscaEfetivo;
    const refinado = min <= 0 ? termo.length > 0 : termo.length >= min;
    if (!refinado || !this.ultimoFetchRefinado || this.ultimoFetchRefinado.termo !== termo) {
      return [];
    }
    return [...this.ultimoFetchRefinado.opcoes];
  }

  private unirOpcoesSemDuplicata(
    primeiro: ComboboxOption[],
    segundo: ComboboxOption[]
  ): ComboboxOption[] {
    const porValor = new Map<string | number, ComboboxOption>();
    for (const o of [...primeiro, ...segundo]) {
      if (!porValor.has(o.value)) porValor.set(o.value, o);
    }
    return Array.from(porValor.values());
  }

  private reconstruirPoolRemoto(): void {
    const porValor = new Map<string | number, ComboboxOption>();
    const add = (lista: ComboboxOption[]) => {
      for (const o of lista) {
        if (!porValor.has(o.value)) porValor.set(o.value, o);
      }
    };
    add(this.opcoesIniciaisRemotas);
    for (const [chave, lista] of this.cacheResultadosRemotos) {
      if (!this.chaveCacheDoContextoAtual(chave)) continue;
      add(lista);
    }
    this.poolOpcoesRemotas = Array.from(porValor.values());
  }

  private chaveCacheDoContextoAtual(chave: string): boolean {
    const ctx = String(this.remoteContextKey ?? '');
    return chave.startsWith(`${ctx}::`);
  }

  private registrarCacheRemoto(chave: string, opcoes: ComboboxOption[]): void {
    if (this.cacheResultadosRemotos.has(chave)) {
      this.cacheResultadosRemotos.delete(chave);
    }
    this.cacheResultadosRemotos.set(chave, opcoes);
    while (this.cacheResultadosRemotos.size > MAX_ENTRADAS_CACHE_REMOTO) {
      const antiga = this.cacheResultadosRemotos.keys().next().value as string;
      this.cacheResultadosRemotos.delete(antiga);
    }
  }

  private opcaoCorrespondeBusca(opcao: ComboboxOption, texto: string): boolean {
    return hybridSearchTextMatches(this.textoBuscaOpcao(opcao), texto);
  }

  private chaveCacheRemoto(cargaInicial: boolean, q: string): string {
    const ctx = this.remoteContextKey ?? '';
    return `${ctx}::${cargaInicial ? '__init__' : q}`;
  }

  private limparCacheRemoto(): void {
    this.opcoesIniciaisRemotas = [];
    this.poolOpcoesRemotas = [];
    this.ultimoFetchRefinado = null;
    this.buscaRemotaConcluida = false;
    this.fetchErroInterno = false;
    this.cacheResultadosRemotos.clear();
    this.remoteFetchSeq++;
    this.hybridSession.reset();
    this.pendingParentRemoteSeq = null;
    this.lastRemoteEmittedQuery = '';
    this.fetchSub?.unsubscribe();
    this.options = [];
    this.filtered = [];
  }

  private mapearItensRemotos(items: ComboboxItem[] | null | undefined): ComboboxOption[] {
    return (items ?? []).map(i => {
      const id = (i.id ?? '').trim();
      const value = /^\d+$/.test(id) ? Number(id) : id;
      return { value, label: i.label };
    });
  }

  private filtrarOpcoesPorTexto(opcoes: ComboboxOption[], texto: string): ComboboxOption[] {
    const q = (texto ?? '').trim();
    if (!q) return [...opcoes];
    return opcoes.filter(o => this.opcaoCorrespondeBusca(o, q));
  }

  private emitValor(
    v: number | string | null,
    opcao?: ComboboxOption | null,
    notifySelection = true
  ): void {
    this.valueChange.emit(v);
    this.cvaOnChange(v);
    if (!notifySelection) return;
    if (opcao) {
      this.selectionChange.emit({ id: String(opcao.value), label: opcao.label });
    } else {
      this.selectionChange.emit(null);
    }
  }

  private aplicarFiltroOpcoes(): void {
    const q = this.search.trim();
    const min = this.minBuscaEfetivo;
    if (this.fetchItems) {
      this.aplicarFiltroHibridoRemoto();
      return;
    }
    if (this.remoteSearch) {
      this.aplicarFiltroHibridoPai();
      return;
    }
    if (!this.filtrarPorTexto) {
      this.filtered = [...this.options];
    } else {
      this.filtered = !q ? [...this.options] : this.filtrarOpcoesPorTexto(this.options, q);
    }
    this.page = 1;
    if (this.open) {
      this.reiniciarDestaque();
    }
  }

  private syncSearchFromValue(): void {
    if (this.valorConsideradoVazio(this.value)) {
      this.search = '';
      return;
    }
    const found = this.options.find(o => o.value == this.value);
    if (found) {
      this.search = found.label;
    } else if (this.displayLabel?.trim()) {
      this.search = this.displayLabel.trim();
    } else {
      this.search = String(this.value ?? '');
    }
  }

  /** A lista chega depois do valor. Com o campo fechado, o texto passa a ser o nome. */
  private atualizarRotuloDaSelecao(): void {
    if (this.open || this.valorConsideradoVazio(this.value)) return;
    const found = this.options.find(o => o.value == this.value);
    if (found) this.search = found.label;
    else if (typeof this.value === 'string') this.search = this.value;
  }

  /** `0` sem item na lista = não selecionado (IDs de FK inicializados com zero). */
  private valorConsideradoVazio(v: number | string | null | undefined): boolean {
    if (v == null || v === '') return true;
    if ((v === 0 || v === '0') && !this.options.some(o => o.value == v)) return true;
    return false;
  }

  private commitSearchToValue(): void {
    const q = this.search.trim();
    if (!q) {
      if (this.value != null && this.value !== '') {
        this.value = null;
        this.search = '';
        this.emitValor(null);
      }
      return;
    }
    const lower = q.toLowerCase();
    let found = this.options.find(o =>
      o.label.toLowerCase() === lower || String(o.value).toLowerCase() === lower);
    if (!found) {
      const partial = this.options.filter(o => o.label.toLowerCase().includes(lower));
      if (partial.length === 1) found = partial[0];
    }
    if (!found) {
      if (this.aceitarTextoLivre) {
        if (this.value !== q) {
          this.value = q;
          this.emitValor(q);
        }
        return;
      }
      if (!this.buscaRemotaAtiva) this.syncSearchFromValue();
      return;
    }
    if (found.value != this.value) {
      this.value = found.value;
      this.search = found.label;
      this.emitValor(found.value, found);
      return;
    }
    this.search = found.label;
  }
}
