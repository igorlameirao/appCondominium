import { AfterViewChecked, ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { Icone } from '../../shared/icone';
import { MoradorEncomendaService } from './morador-encomenda.service';
import {
  EncomendaAutorizacaoVigenteResumo,
  GuardaEncomendaResumo,
  PassaporteRetiradaEmitido,
} from '../guardaencomenda/guardaencomenda.model';
import {
  rotuloSituacaoEncomenda,
  rotuloTipoAutorizacaoVigente,
  SITUACAO_ENCOMENDA,
  TIPO_AUTORIZACAO_VIGENTE,
} from '../guardaencomenda/encomenda.constants';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { MoradorEncomendaPassaporteDialogComponent } from './morador-encomenda-passaporte-dialog.component';
import { LIST_CARD_HUG_LAYOUT_STYLES } from '../../shared/list-card-hug-layout.styles';
import { LocalService } from '../local/local.service';

@Component({
  selector: 'app-morador-encomenda-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Icone, ComboboxCustomizadaComponent, MoradorEncomendaPassaporteDialogComponent],
  template: `
    <div class="content-wrapper lst-wrapper">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Minhas encomendas</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Minhas encomendas</h1>
              <p class="lst-subtitulo">Encomendas recebidas em seu nome na portaria</p>
            </div>
          </div>
          <div class="ge-enc-cards" role="group" aria-label="Resumo de encomendas">
            <button
              type="button"
              class="ge-enc-card ge-enc-card--pendente"
              [class.ge-enc-card--ativo]="filtroSituacao === pendente"
              (click)="filtrarPorCard(pendente)"
              [attr.aria-pressed]="filtroSituacao === pendente">
              <div class="ge-enc-card__topo">
                <app-icone class="ge-enc-card__icone" nome="package" [tamanho]="16" />
                <span class="ge-enc-card__titulo">Pendentes</span>
              </div>
              <span class="ge-enc-card__valor">{{ contagens.pendentes }}</span>
              <span class="ge-enc-card__sub">Aguardando retirada</span>
            </button>
            <button
              type="button"
              class="ge-enc-card ge-enc-card--retirada"
              [class.ge-enc-card--ativo]="filtroSituacao === retirado"
              (click)="filtrarPorCard(retirado)"
              [attr.aria-pressed]="filtroSituacao === retirado">
              <div class="ge-enc-card__topo">
                <app-icone class="ge-enc-card__icone" nome="package-check" [tamanho]="16" />
                <span class="ge-enc-card__titulo">Retiradas</span>
              </div>
              <span class="ge-enc-card__valor">{{ contagens.retiradas }}</span>
              <span class="ge-enc-card__sub">Já entregues</span>
            </button>
          </div>
        </header>

        <section class="lst-card lst-painel ge-enc-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button
              type="button"
              class="lst-filtros__topo"
              (click)="filtrosRecolhidos = !filtrosRecolhidos"
              [attr.aria-expanded]="!filtrosRecolhidos"
              aria-controls="lst-filtros-morador-encomendas">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-morador-encomendas" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade ge-enc-filtros-grade">
                <div class="form-group">
                  <label for="lst-filtro-situacao-morador">Situação</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-situacao-morador"
                    [options]="fkSituacao"
                    [(value)]="filtroSituacao"
                    (valueChange)="aoMudarSituacaoCombo()"
                    ariaLabel="Situação" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-transp-morador">Transportadora</label>
                  <input
                    id="lst-filtro-transp-morador"
                    type="search"
                    [(ngModel)]="filtroTransportadora"
                    (keyup.enter)="applyFilter()"
                    placeholder="Filtrar transportadora" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-busca-morador">Pesquisa</label>
                  <input
                    id="lst-filtro-busca-morador"
                    type="search"
                    [(ngModel)]="filtroBusca"
                    (keyup.enter)="applyFilter()"
                    placeholder="Código, transportadora ou rastreio" />
                </div>
              </div>
              <div class="lst-filtros__acoes">
                <button type="button" class="btn-filtrar" (click)="applyFilter()">Filtrar</button>
                <button type="button" class="btn-limpar" (click)="clearFilter()">Limpar</button>
              </div>
            </div>
          </div>

          <div class="ge-enc-tabela-outer" [class.is-loading]="loading">
            <p class="lst-vazio" *ngIf="!itens.length && !loading">Nenhuma encomenda encontrada.</p>
            <p class="lst-vazio" *ngIf="loading && !itens.length">Carregando…</p>
            <div class="ge-enc-tabela-scroll" *ngIf="itens.length">
              <table class="lst-grade ge-enc-grade">
                <thead>
                  <tr>
                    <th scope="col" class="lst-col-selecao ge-enc-th" *ngIf="mostrarSelecao">
                      <input
                        #chkTodos
                        type="checkbox"
                        class="ge-encomenda-check"
                        [checked]="cabecalhoSelecaoMarcado"
                        [disabled]="!temElegiveisNaPagina"
                        (change)="alternarSelecaoTodos($event)"
                        aria-label="Selecionar todas as encomendas pendentes da lista atual" />
                    </th>
                    <th scope="col" class="lst-col--conteudo ge-enc-th">Código</th>
                    <th scope="col" class="lst-col--situacao ge-enc-th">Situação</th>
                    <th scope="col" class="ge-enc-th ge-enc-col-data">Recebida em</th>
                    <th scope="col" class="ge-enc-th ge-enc-col-transp">Transportadora</th>
                    <th scope="col" class="ge-enc-th ge-enc-col-local">Local de armazenamento</th>
                    <th scope="col" class="ge-enc-th ge-enc-col-rastreio">Rastreio</th>
                    <th scope="col" class="ge-enc-th ge-enc-col-autoriz">Autorizações</th>
                    <th scope="col" class="lst-grade__acoes ge-enc-th">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    *ngFor="let item of itens"
                    class="row-click"
                    [class.row-selected]="estaSelecionada(item)"
                    (dblclick)="detalhe(item)">
                    <td class="lst-col-selecao" *ngIf="mostrarSelecao" (click)="$event.stopPropagation()">
                      <input
                        *ngIf="item.situacao === pendente"
                        type="checkbox"
                        class="ge-encomenda-check"
                        [checked]="estaSelecionada(item)"
                        (change)="alternarSelecao(item)"
                        [attr.aria-label]="'Selecionar encomenda ' + (item.codigoEncomenda || item.idGuardaEncomenda)" />
                    </td>
                    <td class="lst-col--conteudo">{{ item.codigoEncomenda || item.idGuardaEncomenda }}</td>
                    <td class="lst-col--situacao">
                      <span
                        class="lst-badge"
                        [class.lst-badge--aviso]="item.situacao === pendente"
                        [class.lst-badge--sucesso]="item.situacao === retirado">
                        {{ rotuloSituacao(item.situacao) }}
                      </span>
                    </td>
                    <td class="ge-enc-col-data">{{ item.dataHoraEntrada | date:'dd/MM/yyyy HH:mm' }}</td>
                    <td class="ge-enc-col-transp" [title]="item.transportadora || ''">{{ item.transportadora || '—' }}</td>
                    <td class="ge-enc-col-local" [title]="rotuloLocalEncomenda(item)">
                      {{ rotuloLocalEncomenda(item) }}
                    </td>
                    <td class="ge-enc-col-rastreio" [title]="item.codigoRastreio || ''">{{ item.codigoRastreio || '—' }}</td>
                    <td class="ge-enc-col-autoriz">
                      <ng-container *ngIf="temAutorizacoes(item); else semAutorizacao">
                        <ul class="ge-enc-auth" role="list">
                          <li
                            *ngFor="let auth of autorizacoesExibir(item)"
                            class="ge-enc-auth__item"
                            [title]="rotuloTipoVigente(auth.tipo)">
                            <span
                              class="ge-enc-auth__ico"
                              [class.ge-enc-auth__ico--pontual]="auth.tipo === tipoVigentePontual"
                              [class.ge-enc-auth__ico--qr]="auth.tipo === tipoVigentePassaporte"
                              [class.ge-enc-auth__ico--perm]="auth.tipo === tipoVigentePermanente"
                              aria-hidden="true">
                              <app-icone [nome]="iconeAutorizacao(auth.tipo)" [tamanho]="13" />
                              <app-icone
                                *ngIf="auth.tipo === tipoVigentePermanente"
                                class="ge-enc-auth__inf"
                                nome="infinity"
                                [tamanho]="9" />
                            </span>
                            <span class="ge-enc-auth__nome">{{ auth.nomeAutorizado }}</span>
                          </li>
                          <li *ngIf="autorizacoesExtras(item) > 0" class="ge-enc-auth__item">
                            <button
                              type="button"
                              class="ge-enc-auth__mais"
                              (click)="$event.stopPropagation()"
                              [title]="tituloAutorizacoesCompletas(item)"
                              [attr.aria-label]="tituloAutorizacoesCompletas(item)">
                              +{{ autorizacoesExtras(item) }}
                            </button>
                          </li>
                        </ul>
                      </ng-container>
                      <ng-template #semAutorizacao>—</ng-template>
                    </td>
                    <td class="lst-grade__acoes">
                      <div class="lst-acoes" role="group" aria-label="Ações">
                        <button
                          type="button"
                          class="lst-acao lst-acao--editar"
                          title="Visualizar"
                          aria-label="Visualizar"
                          (click)="detalhe(item)"
                          (dblclick)="$event.stopPropagation()">
                          <app-icone nome="eye" [tamanho]="16" />
                        </button>
                        <button
                          *ngIf="item.idPassaporteRetiradaAtivo"
                          type="button"
                          class="lst-acao lst-acao--editar"
                          title="Visualizar Passaporte Digital"
                          aria-label="Visualizar Passaporte Digital"
                          (click)="visualizarPassaporte(item, $event)">
                          <app-icone nome="qr-code" [tamanho]="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <footer
            class="ge-enc-rodape"
            *ngIf="mostrarSelecao"
            role="region"
            aria-label="Ações da seleção">
            <div class="ge-enc-rodape__info">
              <app-icone class="ge-enc-rodape__icone" nome="package" [tamanho]="18" />
              <div>
                <p class="ge-enc-rodape__titulo">{{ qtdSelecionadas }} encomendas selecionadas</p>
                <p class="ge-enc-rodape__sub">Selecione as encomendas que deseja liberar para retirada</p>
              </div>
            </div>
            <div class="ge-enc-rodape__acoes">
              <button type="button" class="btn-secondary" [disabled]="!qtdSelecionadas" (click)="limparSelecao()">Limpar seleção</button>
              <button type="button" class="ge-enc-btn-passaporte" [disabled]="!qtdSelecionadas" (click)="abrirPassaporte()">
                <app-icone nome="qr-code" [tamanho]="16" />
                Gerar Passaporte Digital
              </button>
            </div>
          </footer>
        </section>
      </div>
    </div>

    <app-morador-encomenda-passaporte-dialog
      [aberto]="passaporteDialogAberto"
      [encomendas]="selecaoPendentes"
      [idPassaporteVisualizar]="passaporteVisualizarId"
      (fechar)="fecharPassaporteDialog()"
      (emitidoEvento)="aoEmitirPassaporte($event)" />
  `,
  styles: [LIST_CARD_HUG_LAYOUT_STYLES, `
    .ge-enc-painel {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
      overflow: visible;
    }
    .ge-enc-painel .lst-filtros { flex-shrink: 0; }
    .ge-enc-filtros-grade { flex-wrap: wrap; }

    .ge-enc-tabela-outer {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      margin-top: 4px;
    }
    .ge-enc-tabela-outer.is-loading { opacity: 0.6; }
    .ge-enc-tabela-scroll {
      flex: 1 1 auto;
      min-height: 200px;
      max-height: clamp(200px, 55vh, calc(100dvh - 320px));
      overflow: auto;
      min-width: 0;
      -webkit-overflow-scrolling: touch;
    }
    .ge-enc-grade { min-width: min(100%, 1040px); }
    .ge-enc-col-transp,
    .ge-enc-col-local,
    .ge-enc-col-rastreio {
      max-width: 11rem;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ge-enc-col-local { max-width: 12rem; }

    .lst-col-selecao { width: 2.75rem; text-align: center; vertical-align: middle; }
    .ge-encomenda-check {
      width: 16px;
      height: 16px;
      accent-color: var(--cad-primary, #0d6efd);
      cursor: pointer;
      vertical-align: middle;
    }
    .row-click { cursor: pointer; }
    .row-selected { background: rgba(13, 110, 253, 0.06); }
    .lst-badge--aviso { background: #fef3c7; color: #92400e; }

    .ge-enc-rodape {
      flex-shrink: 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 14px;
      margin-top: 10px;
      padding: 10px 14px;
      border-radius: 8px;
      border: 1px solid #bfdbfe;
      background: rgba(13, 110, 253, 0.06);
    }
    .ge-enc-rodape__info {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      flex: 1 1 200px;
      min-width: 0;
    }
    .ge-enc-rodape__icone { color: var(--cad-primary, #0d6efd); flex-shrink: 0; margin-top: 2px; }
    .ge-enc-rodape__titulo { margin: 0; font-size: 14px; font-weight: 600; color: #0f172a; }
    .ge-enc-rodape__sub { margin: 2px 0 0; font-size: 12px; color: #64748b; }
    .ge-enc-rodape__acoes {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .ge-enc-btn-passaporte {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 40px;
      padding: 0 18px;
      border-radius: 8px;
      border: 1px solid var(--cad-primary, #0d6efd);
      background-color: var(--cad-primary, #0d6efd);
      color: #fff;
      font-weight: 500;
      cursor: pointer;
    }
    .ge-enc-btn-passaporte:hover:not(:disabled) {
      background-color: var(--cad-primary-hover, #0b5ed7);
      border-color: var(--cad-primary-hover, #0b5ed7);
    }
    .ge-enc-btn-passaporte:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .ge-enc-btn-passaporte app-icone { margin: 0; }

    @media (max-width: 720px) {
      .ge-enc-rodape__acoes { width: 100%; }
      .ge-enc-rodape__acoes .btn-secondary,
      .ge-enc-btn-passaporte { flex: 1 1 auto; justify-content: center; }
    }
  `],
})
export class MoradorEncomendaListComponent implements OnInit, AfterViewChecked {
  @ViewChild('chkTodos') chkTodos?: ElementRef<HTMLInputElement>;
  itens: GuardaEncomendaResumo[] = [];
  itensBrutos: GuardaEncomendaResumo[] = [];
  contagens = { pendentes: 0, retiradas: 0 };
  loading = false;
  filtrosRecolhidos = false;
  filtroSituacao: number | string = SITUACAO_ENCOMENDA.pendente;
  filtroTransportadora = '';
  filtroBusca = '';
  /** Critérios aplicados na última carga (ação Filtrar ou card). */
  filtroTransportadoraAplicado = '';
  filtroBuscaAplicado = '';
  selecionados = new Set<number>();
  locaisPorEncomenda = new Map<number, string>();
  private cachePorId = new Map<number, GuardaEncomendaResumo>();
  passaporteDialogAberto = false;
  passaporteVisualizarId: number | null = null;
  readonly pendente = SITUACAO_ENCOMENDA.pendente;
  readonly retirado = SITUACAO_ENCOMENDA.retirado;
  readonly rotuloSituacao = rotuloSituacaoEncomenda;
  readonly rotuloTipoVigente = rotuloTipoAutorizacaoVigente;
  readonly tipoVigentePontual = TIPO_AUTORIZACAO_VIGENTE.pontual;
  readonly tipoVigentePassaporte = TIPO_AUTORIZACAO_VIGENTE.passaporteDigital;
  readonly tipoVigentePermanente = TIPO_AUTORIZACAO_VIGENTE.permanente;

  get mostrarSelecao(): boolean {
    return this.filtroSituacao === this.pendente || this.filtroSituacao === '';
  }

  get qtdSelecionadas(): number {
    return this.selecionados.size;
  }

  get selecaoPendentes(): GuardaEncomendaResumo[] {
    const out: GuardaEncomendaResumo[] = [];
    for (const id of this.selecionados) {
      const item = this.cachePorId.get(id);
      if (item?.situacao === this.pendente) out.push(item);
    }
    return out;
  }

  /** Pendentes elegíveis visíveis na página/lista atual (sem paginação de servidor). */
  get encomendasElegiveisPagina(): GuardaEncomendaResumo[] {
    return this.itens.filter(i => i.situacao === this.pendente);
  }

  get temElegiveisNaPagina(): boolean {
    return this.encomendasElegiveisPagina.length > 0;
  }

  get cabecalhoSelecaoMarcado(): boolean {
    const elegiveis = this.encomendasElegiveisPagina;
    return elegiveis.length > 0 && elegiveis.every(e => this.selecionados.has(e.idGuardaEncomenda));
  }

  get cabecalhoSelecaoIndeterminado(): boolean {
    const elegiveis = this.encomendasElegiveisPagina;
    if (!elegiveis.length) return false;
    const naPagina = elegiveis.filter(e => this.selecionados.has(e.idGuardaEncomenda)).length;
    return naPagina > 0 && naPagina < elegiveis.length;
  }

  readonly fkSituacao: ComboboxOption[] = [
    { value: SITUACAO_ENCOMENDA.pendente, label: 'Aguardando retirada' },
    { value: SITUACAO_ENCOMENDA.retirado, label: 'Retiradas' },
    { value: '', label: 'Todas' },
  ];

  constructor(
    private readonly service: MoradorEncomendaService,
    private readonly localService: LocalService,
    private readonly router: Router,
    private readonly toast: ToastService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.carregarContagens();
    this.carregar();
  }

  ngAfterViewChecked(): void {
    this.sincronizarCheckboxTodos();
  }

  filtrarPorCard(situacao: number): void {
    this.filtroSituacao = situacao;
    this.ajustarSelecaoPorSituacao();
    this.carregar();
  }

  aoMudarSituacaoCombo(): void {
    this.ajustarSelecaoPorSituacao();
  }

  applyFilter(): void {
    this.filtroTransportadoraAplicado = this.filtroTransportadora.trim();
    this.filtroBuscaAplicado = this.filtroBusca.trim();
    this.ajustarSelecaoPorSituacao();
    this.carregar();
  }

  clearFilter(): void {
    this.filtroSituacao = this.pendente;
    this.filtroTransportadora = '';
    this.filtroBusca = '';
    this.filtroTransportadoraAplicado = '';
    this.filtroBuscaAplicado = '';
    this.selecionados.clear();
    this.carregar();
  }

  estaSelecionada(item: GuardaEncomendaResumo): boolean {
    return this.selecionados.has(item.idGuardaEncomenda);
  }

  alternarSelecao(item: GuardaEncomendaResumo): void {
    if (item.situacao !== this.pendente) return;
    this.cachePorId.set(item.idGuardaEncomenda, item);
    if (this.selecionados.has(item.idGuardaEncomenda)) {
      this.selecionados.delete(item.idGuardaEncomenda);
    } else {
      this.selecionados.add(item.idGuardaEncomenda);
    }
    this.cdr.markForCheck();
  }

  alternarSelecaoTodos(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const elegiveis = this.encomendasElegiveisPagina;
    for (const item of elegiveis) {
      this.cachePorId.set(item.idGuardaEncomenda, item);
      if (checked) {
        this.selecionados.add(item.idGuardaEncomenda);
      } else {
        this.selecionados.delete(item.idGuardaEncomenda);
      }
    }
    this.cdr.markForCheck();
  }

  private sincronizarCheckboxTodos(): void {
    const el = this.chkTodos?.nativeElement;
    if (!el) return;
    el.indeterminate = this.cabecalhoSelecaoIndeterminado;
  }

  limparSelecao(): void {
    this.selecionados.clear();
    this.cdr.markForCheck();
  }

  temAutorizacoes(item: GuardaEncomendaResumo): boolean {
    return (item.autorizacoesVigentes?.length ?? 0) > 0;
  }

  autorizacoesExibir(item: GuardaEncomendaResumo): EncomendaAutorizacaoVigenteResumo[] {
    return (item.autorizacoesVigentes ?? []).slice(0, 2);
  }

  autorizacoesExtras(item: GuardaEncomendaResumo): number {
    const total = item.autorizacoesVigentes?.length ?? 0;
    return total > 2 ? total - 2 : 0;
  }

  tituloAutorizacoesCompletas(item: GuardaEncomendaResumo): string {
    return (item.autorizacoesVigentes ?? [])
      .map(a => `${this.rotuloTipoVigente(a.tipo)}: ${a.nomeAutorizado}`)
      .join('\n');
  }

  iconeAutorizacao(tipo: number): string {
    if (tipo === TIPO_AUTORIZACAO_VIGENTE.passaporteDigital) return 'qr-code';
    return 'user';
  }

  rotuloLocalEncomenda(item: GuardaEncomendaResumo): string {
    const rotulo = item.rotuloLocalArmazenamento?.trim();
    if (rotulo) return rotulo;
    return this.locaisPorEncomenda.get(item.idGuardaEncomenda) ?? '—';
  }

  abrirPassaporte(): void {
    if (!this.selecaoPendentes.length) {
      this.toast.showError('Selecione ao menos uma encomenda pendente.');
      return;
    }
    this.passaporteVisualizarId = null;
    this.passaporteDialogAberto = true;
  }

  visualizarPassaporte(item: GuardaEncomendaResumo, event: Event): void {
    event.stopPropagation();
    const idPass = item.idPassaporteRetiradaAtivo;
    if (!idPass) return;
    this.passaporteVisualizarId = idPass;
    this.passaporteDialogAberto = true;
  }

  fecharPassaporteDialog(): void {
    this.passaporteDialogAberto = false;
    this.passaporteVisualizarId = null;
    this.carregar();
  }

  aoEmitirPassaporte(emitido: PassaporteRetiradaEmitido): void {
    this.aplicarPassaporteEmitidoNaLista(emitido);
    this.carregarContagens();
    this.carregar();
  }

  private aplicarPassaporteEmitidoNaLista(emitido: PassaporteRetiradaEmitido): void {
    const ids = new Set(
      (emitido.encomendas ?? []).map(e => e.idGuardaEncomenda).filter(id => id > 0),
    );
    if (!ids.size) return;

    const patch = (item: GuardaEncomendaResumo): GuardaEncomendaResumo => {
      if (!ids.has(item.idGuardaEncomenda)) return item;
      return {
        ...item,
        possuiPassaporteDigitalAtivo: true,
        idPassaporteRetiradaAtivo: emitido.idPassaporteRetirada,
      };
    };

    this.itensBrutos = this.itensBrutos.map(patch);
    this.itens = this.aplicarFiltrosLocais(this.itensBrutos);
    for (const item of this.itensBrutos) {
      this.cachePorId.set(item.idGuardaEncomenda, item);
    }
    this.cdr.markForCheck();
  }

  private ajustarSelecaoPorSituacao(): void {
    if (this.filtroSituacao === this.retirado) {
      this.selecionados.clear();
    }
  }

  private carregarContagens(): void {
    this.service.obterContagens().subscribe({
      next: c => {
        this.contagens = {
          pendentes: c.pendentes ?? 0,
          retiradas: c.retiradas ?? 0,
        };
      },
      error: () => { /* totais opcionais na UI; lista segue funcionando */ },
    });
  }

  carregar(): void {
    this.loading = true;
    const sit =
      this.filtroSituacao === '' || this.filtroSituacao == null
        ? undefined
        : Number(this.filtroSituacao);
    this.service.listar(sit).subscribe({
      next: r => {
        for (const item of r) {
          this.cachePorId.set(item.idGuardaEncomenda, item);
        }
        this.itensBrutos = r;
        this.itens = this.aplicarFiltrosLocais(r);
        this.podarSelecao();
        this.resolverLocaisEncomendasPendentes(this.itens);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: e => {
        this.loading = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  private aplicarFiltrosLocais(lista: GuardaEncomendaResumo[]): GuardaEncomendaResumo[] {
    const transp = this.filtroTransportadoraAplicado.toLowerCase();
    const busca = this.filtroBuscaAplicado.toLowerCase();
    return lista.filter(item => {
      if (transp && !(item.transportadora ?? '').toLowerCase().includes(transp)) return false;
      if (!busca) return true;
      const cod = (item.codigoEncomenda ?? '').toLowerCase();
      const tr = (item.transportadora ?? '').toLowerCase();
      const rast = (item.codigoRastreio ?? '').toLowerCase();
      const id = String(item.idGuardaEncomenda);
      return cod.includes(busca) || tr.includes(busca) || rast.includes(busca) || id.includes(busca);
    });
  }

  private podarSelecao(): void {
    const visiveis = new Set(this.itens.map(i => i.idGuardaEncomenda));
    for (const id of [...this.selecionados]) {
      const item = this.cachePorId.get(id);
      if (!item || item.situacao !== this.pendente || !visiveis.has(id)) {
        this.selecionados.delete(id);
      }
    }
  }

  private resolverLocaisEncomendasPendentes(encomendas: GuardaEncomendaResumo[]): void {
    if (!encomendas.length) return;

    const pendentes = encomendas.filter(e =>
      !e.rotuloLocalArmazenamento?.trim() && !this.locaisPorEncomenda.has(e.idGuardaEncomenda),
    );
    if (!pendentes.length) return;

    const rotuloPorIdLocal = new Map<number, string>();
    const reqs = pendentes.map(e =>
      this.service.obter(e.idGuardaEncomenda).pipe(
        switchMap(d => {
          const idEnc = e.idGuardaEncomenda;
          if (!d.idLocal) {
            return of({ idEnc, local: '—' as const });
          }
          const cached = rotuloPorIdLocal.get(d.idLocal);
          if (cached) {
            return of({ idEnc, local: cached });
          }
          return this.localService.getById(d.idLocal).pipe(
            map(l => {
              const local = String(l.descricao ?? d.idLocal);
              rotuloPorIdLocal.set(d.idLocal!, local);
              return { idEnc, local };
            }),
            catchError(() => of({ idEnc, local: '—' as const })),
          );
        }),
        catchError(() => of({ idEnc: e.idGuardaEncomenda, local: '—' as const })),
      ),
    );

    forkJoin(reqs).subscribe({
      next: results => {
        for (const r of results) {
          this.locaisPorEncomenda.set(r.idEnc, r.local);
        }
        this.cdr.markForCheck();
      },
    });
  }

  detalhe(item: GuardaEncomendaResumo): void {
    void this.router.navigate(['/minhas-encomendas', item.idGuardaEncomenda]);
  }
}