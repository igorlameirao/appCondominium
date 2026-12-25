import { Component, OnInit } from '@angular/core';
import { ListaSgeViewport } from '../../shared/lista-sge/lista-sge-viewport.directive';
import { Paginacao } from '../../shared/paginacao';
import {
  TAMANHO_PAGINA_LISTA_PADRAO,
  SequenciaConsultaListaPaginada,
  ajustarTamanhoPaginaLista,
  agendarPrimeiraCargaLista,
} from '../../shared/lista-sge/lista-sge-pagina.util';
import {
  finalizarConsultaListaErro,
  finalizarConsultaListaSucesso,
  gradeListaEmAtualizacao,
  indicadorListaModoSobreposicao,
  indicadorListaModoVazio,
  iniciarConsultaLista,
  podeDispararConsulta,
  rotuloAreaLista,
  type EstadoConsultaLista,
  type MotivoConsultaLista,
} from '../../shared/lista-sge/lista-sge-carregamento.util';
import { LstAcoesFiltroComponent } from '../../shared/lista-sge/lst-acoes-filtro.component';
import { LstIndicadorCarregamentoComponent } from '../../shared/lista-sge/lst-indicador-carregamento.component';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { GuardaEncomendaService } from './guardaencomenda.service';
import { GuardaEncomendaResumo } from './guardaencomenda.model';
import { PermissionService } from '../../core/services/permission.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import {
  COMBO_DEPENDENTE_ROTULOS,
  SequenciaCarregamentoOpcoes,
} from '../../shared/combobox-customizada/combobox-dependente.util';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { FILTRO_SITUACAO_TODAS, rotuloSituacaoEncomenda, SITUACAO_ENCOMENDA } from './encomenda.constants';

@Component({
  selector: 'app-guardaencomenda-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Icone, ListaSgeViewport, Paginacao, ComboboxCustomizadaComponent, LstAcoesFiltroComponent, LstIndicadorCarregamentoComponent],
  styleUrl: './guardaencomenda-list.component.css',
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="itensPagina.length" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page lst-page--guarda-encomenda">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Encomendas</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Controle de encomendas</h1>
              <p class="lst-subtitulo">Recebimento e retirada de encomendas na portaria.</p>
            </div>
            <div class="lst-cabecalho__acoes-extra">
              <a class="btn-secondary" routerLink="/guardaencomenda/retirada" [queryParams]="{ modo: 'passaporte' }">Validar passaporte</a>
              <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goReceber()">Receber encomenda</button>
            </div>
          </div>
          <div class="ge-enc-cards ge-enc-cards--portaria-unico" role="status" aria-live="polite" aria-label="Pendências na portaria">
            <div class="ge-enc-card ge-enc-card--pendente">
              <div class="ge-enc-card__topo">
                <app-icone class="ge-enc-card__icone" nome="package" [tamanho]="16" />
                <span class="ge-enc-card__titulo">Aguardando retirada</span>
              </div>
              <span class="ge-enc-card__valor">{{ contagemPendentes }}</span>
            </div>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-painel">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-painel" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade lst-filtros__grade--guarda-encomenda">
                <div class="form-group">
                  <label for="lst-filtro-situacao-ge">Situação</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-situacao-ge"
                    [options]="fkSituacao"
                    [(value)]="filtroSituacao"
                    ariaLabel="Situação" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-unidade-ge">Unidade</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-unidade-ge"
                    [options]="fkUnidade"
                    [(value)]="filtroUnidade"
                    (valueChange)="aoMudarUnidade()"
                    [allowClear]="true"
                    ariaLabel="Unidade" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-dest-ge">Morador / Destinatário</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-dest-ge"
                    [options]="fkDestinatario"
                    [(value)]="filtroDestinatario"
                    [optionsBlocked]="filtroUnidade == null"
                    [optionsLoading]="carregandoFiltroDestinatario"
                    [allowClear]="true"
                    [placeholder]="COMBO_DEPENDENTE_ROTULOS.selecione"
                    ariaLabel="Morador ou destinatário" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-codigo">Código</label>
                  <input id="lst-filtro-codigo" type="search" [(ngModel)]="filtroCodigo" (keyup.enter)="applyFilter()" placeholder="ENC-..." />
                </div>
                <app-lst-acoes-filtro
                  class="lst-filtros__acoes-inline"
                  [estado]="estadoConsulta"
                  (filtrar)="applyFilter()"
                  (limpar)="clearFilter()" />
              </div>
            </div>
          </div>
          <div class="lst-tabela__scroll" [class.is-atualizando-grade]="atualizandoGrade">
            <ng-container *ngIf="itensPagina.length && !erroCarregamento; else lstEmpty">
            <app-lst-indicador-carregamento
              *ngIf="indicadorSobreGrade"
              modo="sobreposicao"
              [visivel]="loading"
              [mensagem]="mensagemAreaCarregamento" />
            <table class="lst-grade">
              <thead>
                <tr>
                  <th scope="col" class="lst-col--conteudo">Código</th>
                  <th scope="col">Unidade</th>
                  <th scope="col">Destinatário</th>
                  <th scope="col">Entrada</th>
                  <th scope="col">Local de armazenamento</th>
                  <th scope="col" class="lst-col--situacao">Situação</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of itensPagina" class="row-click" (dblclick)="goDetalhe(item)">
                  <td class="lst-col--conteudo">{{ item.codigoEncomenda }}</td>
                  <td>{{ rotuloUnidade(item.idUnidade) }}</td>
                  <td>{{ rotuloDestinatario(item.idVinculoDestinatario) }}</td>
                  <td>{{ item.dataHoraEntrada | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td [title]="item.rotuloLocalArmazenamento || ''">{{ item.rotuloLocalArmazenamento || '—' }}</td>
                  <td class="lst-col--situacao">
                    <span class="lst-badge" [class.lst-badge--sucesso]="item.situacao === pendente" [class.lst-badge--aviso]="item.situacao !== retirado">{{ rotuloSituacao(item.situacao) }}</span>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" aria-label="Ações">
                      <button type="button" class="lst-acao lst-acao--editar" title="Detalhes" aria-label="Detalhes" (click)="goDetalhe(item)" (dblclick)="$event.stopPropagation()">
                        <app-icone nome="eye" [tamanho]="16" />
                      </button>
                      <button *ngIf="podeAlterar && item.situacao === pendente" type="button" class="lst-acao" title="Retirar" aria-label="Retirar" (click)="goRetirar(item)" (dblclick)="$event.stopPropagation()">
                        <app-icone nome="upload" [tamanho]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            </ng-container>
            <ng-template #lstEmpty>
              <app-lst-indicador-carregamento
                *ngIf="indicadorAreaVazia"
                modo="vazio"
                [visivel]="loading"
                [mensagem]="mensagemAreaCarregamento" />
              <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" *ngIf="!loading && erroCarregamento" role="alert">
                <app-icone nome="alert-circle" [tamanho]="28" />
                <p class="lst-vazio__titulo">Falha ao carregar</p>
                <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
              </div>
              <p class="lst-vazio" *ngIf="!loading && !erroCarregamento">{{ mensagemListaVazia }}</p>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <app-paginacao modo="sge" rotulo="encomendas" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading" />
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
  .lst-cabecalho__acoes-extra { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .lst-badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
  .lst-badge--sucesso { background: #dcfce7; color: #166534; }
  .lst-badge--aviso { background: #fef3c7; color: #92400e; }
`],
})
export class GuardaEncomendaListComponent implements OnInit, EstadoConsultaLista {
  itensPagina: GuardaEncomendaResumo[] = [];
  loading = false;
  erroCarregamento: string | null = null;
  motivoConsulta: MotivoConsultaLista | null = null;
  possuiResultadosAnteriores = false;
  readonly sequenciaConsulta = new SequenciaConsultaListaPaginada();

  get estadoConsulta(): EstadoConsultaLista {
    return this;
  }

  get mensagemAreaCarregamento(): string {
    return rotuloAreaLista(this);
  }

  get atualizandoGrade(): boolean {
    return gradeListaEmAtualizacao(this);
  }

  get indicadorSobreGrade(): boolean {
    return indicadorListaModoSobreposicao(this);
  }

  get indicadorAreaVazia(): boolean {
    return indicadorListaModoVazio(this);
  }

  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  filtrosRecolhidos = false;
  filtroCodigo = '';
  filtroUnidade?: number;
  filtroDestinatario?: number;
  filtroSituacao: number | string = SITUACAO_ENCOMENDA.pendente;
  contagemPendentes = 0;
  totalCount = 0;

  fkUnidade: ComboboxOption[] = [];
  fkDestinatario: ComboboxOption[] = [];
  carregandoFiltroDestinatario = false;
  readonly COMBO_DEPENDENTE_ROTULOS = COMBO_DEPENDENTE_ROTULOS;
  private readonly seqFiltroDestinatario = new SequenciaCarregamentoOpcoes();
  readonly fkSituacao: ComboboxOption[] = [
    { value: SITUACAO_ENCOMENDA.pendente, label: 'Pendentes' },
    { value: SITUACAO_ENCOMENDA.retirado, label: 'Retiradas' },
    { value: FILTRO_SITUACAO_TODAS, label: 'Todas' },
  ];

  private mapUnidade = new Map<number, string>();
  private mapDestinatario = new Map<number, string>();

  readonly permissionKey = 'GUARDAENCOMENDA';
  readonly rotuloSituacao = rotuloSituacaoEncomenda;
  readonly pendente = SITUACAO_ENCOMENDA.pendente;
  readonly retirado = SITUACAO_ENCOMENDA.retirado;

  get mensagemListaVazia(): string {
    if (this.filtroSituacao === SITUACAO_ENCOMENDA.retirado) {
      return 'Nenhuma encomenda retirada encontrada.';
    }
    if (this.filtroSituacao === FILTRO_SITUACAO_TODAS) {
      return 'Nenhuma encomenda encontrada.';
    }
    return 'Nenhuma encomenda pendente encontrada.';
  }

  constructor(
    private readonly service: GuardaEncomendaService,
    private readonly router: Router,
    private readonly permissions: PermissionService,
    private readonly unidadeService: UnidadeService,
  ) {}

  get podeIncluir(): boolean { return this.permissions.can(this.permissionKey, 'Incluir'); }
  get podeAlterar(): boolean { return this.permissions.can(this.permissionKey, 'Alterar'); }

  ngOnInit(): void {
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      const opcoes: ComboboxOption[] = [];
      for (const u of r.items) {
        const op = opcaoComboboxUnidade(u);
        if (!op) continue;
        this.mapUnidade.set(op.value as number, op.label);
        opcoes.push({ value: op.value, label: op.label });
      }
      this.fkUnidade = opcoes;
    });
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
    this.carregarContagemPendentes();
  }

  aoMudarUnidade(): void {
    this.filtroDestinatario = undefined;
    this.fkDestinatario = [];
    this.mapDestinatario.clear();
    if (this.filtroUnidade != null) {
      this.carregarDestinatariosUnidade(this.filtroUnidade);
    } else {
      this.seqFiltroDestinatario.cancelarPendentes();
      this.carregandoFiltroDestinatario = false;
    }
  }

  private situacaoApi(): number | null {
    if (this.filtroSituacao === FILTRO_SITUACAO_TODAS) return null;
    return Number(this.filtroSituacao);
  }

  private carregarDestinatariosUnidade(idUnidade: number): void {
    const seq = this.seqFiltroDestinatario.proxima();
    this.carregandoFiltroDestinatario = true;
    this.service.moradoresPorUnidade(idUnidade).subscribe({
      next: moradores => {
        if (this.seqFiltroDestinatario.obsoleta(seq)) return;
        this.mapDestinatario.clear();
        const opcoes: ComboboxOption[] = [];
        for (const m of moradores) {
          if (m.idVinculo == null) continue;
          const label = m.nome?.trim() || String(m.idVinculo);
          this.mapDestinatario.set(m.idVinculo, label);
          opcoes.push({ value: m.idVinculo, label });
        }
        opcoes.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
        this.fkDestinatario = opcoes;
        this.carregandoFiltroDestinatario = false;
      },
      error: () => {
        if (this.seqFiltroDestinatario.obsoleta(seq)) return;
        this.carregandoFiltroDestinatario = false;
        this.fkDestinatario = [];
      },
    });
  }

  private preencherDestinatariosNaPagina(itens: GuardaEncomendaResumo[]): void {
    const porUnidade = new Map<number, Set<number>>();
    for (const e of itens) {
      if (e.idUnidade == null || e.idVinculoDestinatario == null) continue;
      let set = porUnidade.get(e.idUnidade);
      if (!set) { set = new Set(); porUnidade.set(e.idUnidade, set); }
      set.add(e.idVinculoDestinatario);
    }
    porUnidade.forEach((vinculos, idUnidade) => {
      this.service.moradoresPorUnidade(idUnidade).subscribe({
        next: moradores => {
          moradores.forEach(m => {
            if (m.idVinculo != null && vinculos.has(m.idVinculo) && m.nome) {
              this.mapDestinatario.set(m.idVinculo, m.nome);
            }
          });
        },
      });
    });
  }

  rotuloUnidade(id?: number): string {
    if (id == null) return '—';
    return this.mapUnidade.get(id) ?? String(id);
  }

  rotuloDestinatario(id?: number): string {
    if (id == null) return '—';
    return this.mapDestinatario.get(id) ?? String(id);
  }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filtroCodigo = '';
    this.filtroUnidade = undefined;
    this.filtroDestinatario = undefined;
    this.filtroSituacao = SITUACAO_ENCOMENDA.pendente;
    this.aoMudarUnidade();
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    this.service.listarPaginado({
      page: paginaPedido,
      pageSize: tamanhoPedido,
      situacao: this.situacaoApi(),
      idUnidade: this.filtroUnidade,
      idVinculoDestinatario: this.filtroDestinatario,
      codigo: this.filtroCodigo,
    }).subscribe({
      next: r => {
        if (!this.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
        this.itensPagina = r.items ?? [];
        this.totalCount = r.totalCount ?? 0;
        this.page = r.page ?? paginaPedido;
        this.pageSize = r.pageSize ?? tamanhoPedido;
        this.preencherDestinatariosNaPagina(this.itensPagina);
        finalizarConsultaListaSucesso(this);
        this.carregarContagemPendentes();
      },
      error: e => {
        if (!this.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
        finalizarConsultaListaErro(this, e);
      },
    });
  }

  private carregarContagemPendentes(): void {
    this.service.obterContagensPortaria().subscribe({
      next: c => { this.contagemPendentes = c.pendentes ?? 0; },
    });
  }

  aplicarTamanhoPagina(novo: number): void {
    const ctx = {
      pagina: this.page,
      total: this.totalCount,
      tamanhoPagina: this.pageSize,
      itens: this.itensPagina,
      carregar: (tamanho: number) => this.loadPage(this.page, tamanho, 'redimensionar'),
    };
    const agendou = ajustarTamanhoPaginaLista(ctx, novo);
    if (!agendou) {
      this.page = ctx.pagina;
      this.pageSize = ctx.tamanhoPagina;
    }
  }

  goReceber(): void { this.router.navigate(['/guardaencomenda', 'receber']); }
  goDetalhe(item: GuardaEncomendaResumo): void {
    if (this.loading) return;
    this.router.navigate(['/guardaencomenda', item.idGuardaEncomenda]);
  }
  goRetirar(item: GuardaEncomendaResumo): void {
    this.router.navigate(['/guardaencomenda', item.idGuardaEncomenda, 'retirar']);
  }
}