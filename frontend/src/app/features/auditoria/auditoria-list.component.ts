import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Icone } from '../../shared/icone';
import { ListaSgeViewport } from '../../shared/lista-sge/lista-sge-viewport.directive';
import { Paginacao } from '../../shared/paginacao';
import {
  SequenciaConsultaListaPaginada,
  ajustarTamanhoPaginaLista,
  agendarPrimeiraCargaLista,
} from '../../shared/lista-sge/lista-sge-pagina.util';
import {
  processarErroConsultaPaginada,
  processarSucessoConsultaPaginada,
} from '../../shared/lista-sge/lista-sge-consulta-paginada.util';
import {
  precisaRecarregarPaginaAuditoriaAposCapacidadeViewport,
  tamanhoPaginaInicialAuditoria,
} from './auditoria-list-pagina.util';
import {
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
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { PagedResult } from '../../core/models/paged-result';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';
import { CampoDataHoraComponent } from '../../shared/campo-data-hora/campo-data-hora.component';
import { AuditoriaService } from './auditoria.service';
import { buscarResponsaveisFiltroAuditoria } from './auditoria-responsavel-filtro-busca.util';
import {
  AuditoriaFiltros,
  AuditoriaListaItem,
  exibirIdRegistro,
  tooltipIdRegistro,
  labelAcao,
  labelEntidade,
  labelModulo,
  labelOrigem,
  labelResponsavelLista,
  labelTipoOperacao,
} from './auditoria.model';

@Component({
  selector: 'app-auditoria-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListaSgeViewport,
    Paginacao,
    DatePipe,
    ApiUtcDatePipe,
    CampoDataHoraComponent,
    ComboboxCustomizadaComponent,
    LstAcoesFiltroComponent,
    LstIndicadorCarregamentoComponent,
  ],
  styleUrl: './auditoria-list.component.css',
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page lst-page--auditoria">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Auditoria</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Auditoria</h1>
              <p class="lst-subtitulo">Histórico de operações realizadas no sistema</p>
            </div>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-auditoria">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo lst-filtros__corpo--auditoria" id="lst-filtros-auditoria" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade lst-filtros__grade--auditoria-l1">
                <div class="form-group">
                  <label for="aud-filtro-inicio">Início</label>
                  <app-campo-data-hora id="aud-filtro-inicio" name="filtroInicio" [(ngModel)]="filtroInicio" [feedbackVisual]="true" />
                </div>
                <div class="form-group">
                  <label for="aud-filtro-fim">Fim</label>
                  <app-campo-data-hora id="aud-filtro-fim" name="filtroFim" [(ngModel)]="filtroFim" [feedbackVisual]="true" />
                </div>
                <div class="form-group">
                  <label for="aud-filtro-modulo">Módulo</label>
                  <select id="aud-filtro-modulo" [(ngModel)]="filtroModulo">
                    <option value="">Todos</option>
                    <option value="Condominio">Condomínio</option>
                    <option value="Pessoas">Pessoas</option>
                    <option value="Permissoes">Permissões</option>
                    <option value="Veiculos">Veículos</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="aud-filtro-tipo">Tipo de operação</label>
                  <select id="aud-filtro-tipo" [(ngModel)]="filtroTipoOperacao">
                    <option [ngValue]="null">Todos</option>
                    <option [ngValue]="1">Inclusão</option>
                    <option [ngValue]="2">Alteração</option>
                    <option [ngValue]="3">Exclusão</option>
                    <option [ngValue]="4">Ação de negócio</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="aud-filtro-origem">Origem declarada</label>
                  <select id="aud-filtro-origem" [(ngModel)]="filtroOrigem">
                    <option [ngValue]="null">Todas</option>
                    <option [ngValue]="1">Web</option>
                    <option [ngValue]="2">App</option>
                    <option [ngValue]="3">Api</option>
                    <option [ngValue]="4">Processo interno</option>
                  </select>
                </div>
              </div>
              <div class="lst-filtros__grade lst-filtros__grade--auditoria-l2">
                <div class="form-group">
                  <label for="aud-filtro-entidade">Entidade</label>
                  <input id="aud-filtro-entidade" type="text" [(ngModel)]="filtroEntidade" />
                </div>
                <div class="form-group">
                  <label for="aud-filtro-registro">ID do registro</label>
                  <input id="aud-filtro-registro" type="text" [(ngModel)]="filtroEntidadeId" />
                </div>
                <div class="form-group">
                  <label for="aud-filtro-acao">Ação</label>
                  <input id="aud-filtro-acao" type="text" [(ngModel)]="filtroAcao" />
                </div>
                <div class="form-group">
                  <label for="aud-filtro-responsavel">Responsável</label>
                  <app-combobox-customizada
                    inputId="aud-filtro-responsavel"
                    [(value)]="filtroPessoa"
                    (valueChange)="aoMudarResponsavel($event)"
                    [options]="fkResponsavel"
                    [remoteTotalCount]="responsavelBuscaTotalCount"
                    (searchChange)="aoPesquisarResponsavel($event)"
                    [displayLabel]="rotuloResponsavelSelecionado"
                    [remoteSearch]="true"
                    [remoteLoading]="responsavelBuscaCarregando"
                    [remoteSearchError]="responsavelBuscaErro"
                    [minSearchLength]="3"
                    [allowClear]="true"
                    placeholder="Pesquise por nome"
                    loadingMessage="Pesquisando..."
                    searchErrorMessage="Não foi possível buscar responsáveis. Tente novamente."
                    emptyMessage="Nenhuma pessoa encontrada para esta pesquisa."
                    minLengthMessage="Digite pelo menos 3 caracteres para pesquisar."
                    ariaLabel="Responsável" />
                </div>
                <app-lst-acoes-filtro
                  [estado]="estadoConsulta"
                  (filtrar)="applyFilter()"
                  (limpar)="clearFilter()" />
              </div>
            </div>
          </div>
          <div class="lst-tabela__scroll" [class.is-atualizando-grade]="atualizandoGrade">
            <ng-container *ngIf="paged?.items?.length && !erroCarregamento; else lstEmpty">
            <app-lst-indicador-carregamento
              *ngIf="indicadorSobreGrade"
              modo="sobreposicao"
              [visivel]="loading"
              [mensagem]="mensagemAreaCarregamento" />
            <table class="lst-grade">
              <colgroup>
                <col class="lst-col--aud-data" />
                <col class="lst-col--aud-modulo" />
                <col class="lst-col--aud-entidade" />
                <col class="lst-col--aud-registro" />
                <col class="lst-col--aud-tipo" />
                <col class="lst-col--aud-acao" />
                <col class="lst-col--aud-responsavel" />
                <col class="lst-col--aud-origem" />
                <col class="lst-col--aud-acoes" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" class="lst-col--aud-data">Data/hora</th>
                  <th scope="col">Módulo</th>
                  <th scope="col">Entidade</th>
                  <th scope="col">ID do registro</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Ação</th>
                  <th scope="col">Responsável</th>
                  <th scope="col">Origem</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="abrir(item)">
                  <td class="lst-col--aud-data" [title]="(item.dataHora | apiUtcDate | date:'dd/MM/yyyy HH:mm:ss') || ''">{{ item.dataHora | apiUtcDate | date:'dd/MM/yyyy HH:mm:ss' }}</td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="labelModulo(item.modulo)">{{ labelModulo(item.modulo) }}</span>
                  </td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="labelEntidade(item.entidade)">{{ labelEntidade(item.entidade) }}</span>
                  </td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="tooltipIdRegistro(item)">{{ exibirIdRegistro(item) }}</span>
                  </td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="labelTipoOperacao(item.tipoOperacao)">{{ labelTipoOperacao(item.tipoOperacao) }}</span>
                  </td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="labelAcao(item.acao)">{{ labelAcao(item.acao) }}</span>
                  </td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="labelResponsavelLista(item)">{{ labelResponsavelLista(item) }}</span>
                  </td>
                  <td>
                    <span class="auditoria-list__celula-truncada" [title]="labelOrigem(item.origem)">{{ labelOrigem(item.origem) }}</span>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" aria-label="Ações">
                      <button type="button" class="lst-acao lst-acao--editar" title="Visualizar" aria-label="Visualizar" (click)="abrir(item)" (dblclick)="$event.stopPropagation()">
                        <app-icone nome="eye" [tamanho]="16" />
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
              <p class="lst-vazio" *ngIf="!loading && !erroCarregamento">Nenhum registro encontrado.</p>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <app-paginacao
              modo="sge"
              rotulo="registros"
              [pagina]="page"
              [total]="totalCount"
              [tamanho]="pageSize"
              [consultaEmAndamento]="loading"
              (paginaChange)="loadPage($event, undefined, 'paginar')" />
          </div>
        </section>
      </div>
    </div>
  `,
})
export class AuditoriaListComponent implements OnInit, OnDestroy, EstadoConsultaLista {
  paged: PagedResult<AuditoriaListaItem> | null = null;
  loading = false;
  erroCarregamento: string | null = null;
  motivoConsulta: MotivoConsultaLista | null = null;
  possuiResultadosAnteriores = false;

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
  pageSize = tamanhoPaginaInicialAuditoria(false);
  filtrosRecolhidos = false;
  filtroInicio = '';
  filtroFim = '';
  filtroModulo = '';
  filtroTipoOperacao: number | null = null;
  filtroEntidade = '';
  filtroEntidadeId = '';
  filtroAcao = '';
  filtroPessoa: number | null = null;
  filtroOrigem: number | null = null;
  fkResponsavel: ComboboxOption[] = [];
  responsavelBuscaTotalCount: number | null = null;
  responsavelBuscaCarregando = false;
  responsavelBuscaErro = false;
  rotuloResponsavelSelecionado = '';
  private readonly rotulosPorPessoa = new Map<string, string>();
  private responsavelBuscaSub?: Subscription;
  private responsavelBuscaSeq = 0;
  readonly labelResponsavelLista = labelResponsavelLista;
  readonly labelOrigem = labelOrigem;
  readonly labelTipoOperacao = labelTipoOperacao;
  readonly labelEntidade = labelEntidade;
  readonly labelAcao = labelAcao;
  readonly labelModulo = labelModulo;
  readonly exibirIdRegistro = exibirIdRegistro;
  readonly tooltipIdRegistro = tooltipIdRegistro;
  readonly sequenciaConsulta = new SequenciaConsultaListaPaginada();

  constructor(
    private service: AuditoriaService,
    private router: Router,
  ) {}

  get totalCount(): number {
    return this.paged?.totalCount ?? 0;
  }

  ngOnInit(): void {
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  ngOnDestroy(): void {
    this.responsavelBuscaSub?.unsubscribe();
  }

  aoPesquisarResponsavel(termo: string): void {
    const f = termo.trim();
    this.responsavelBuscaSub?.unsubscribe();
    if (f.length < 3) {
      this.responsavelBuscaSeq++;
      this.responsavelBuscaCarregando = false;
      this.responsavelBuscaErro = false;
      this.fkResponsavel = [];
      this.responsavelBuscaTotalCount = null;
      return;
    }
    const seq = ++this.responsavelBuscaSeq;
    this.responsavelBuscaCarregando = true;
    this.responsavelBuscaErro = false;
    this.fkResponsavel = [];
    this.responsavelBuscaTotalCount = null;
    this.responsavelBuscaSub = buscarResponsaveisFiltroAuditoria(this.service, f).subscribe({
      next: resultado => {
        if (seq !== this.responsavelBuscaSeq) return;
        this.responsavelBuscaCarregando = false;
        this.responsavelBuscaErro = false;
        for (const item of resultado.items) {
          const nome = String(item.label).trim();
          this.rotulosPorPessoa.set(String(item.value), nome);
        }
        this.fkResponsavel = resultado.items;
        this.responsavelBuscaTotalCount = resultado.totalCount;
        if (this.filtroPessoa != null) {
          this.rotuloResponsavelSelecionado =
            this.rotulosPorPessoa.get(String(this.filtroPessoa)) ?? this.rotuloResponsavelSelecionado;
        }
      },
      error: () => {
        if (seq !== this.responsavelBuscaSeq) return;
        this.responsavelBuscaCarregando = false;
        this.responsavelBuscaErro = true;
        this.fkResponsavel = [];
        this.responsavelBuscaTotalCount = null;
      },
    });
  }

  aoMudarResponsavel(valor: number | string | null | undefined): void {
    if (valor == null || valor === '') {
      this.filtroPessoa = null;
      this.rotuloResponsavelSelecionado = '';
      return;
    }
    const id = typeof valor === 'number' ? valor : Number(valor);
    this.filtroPessoa = Number.isFinite(id) ? id : null;
    this.rotuloResponsavelSelecionado =
      this.filtroPessoa != null
        ? this.rotulosPorPessoa.get(String(this.filtroPessoa)) ?? this.rotuloResponsavelSelecionado
        : '';
  }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filtroInicio = '';
    this.filtroFim = '';
    this.filtroModulo = '';
    this.filtroTipoOperacao = null;
    this.filtroEntidade = '';
    this.filtroEntidadeId = '';
    this.filtroAcao = '';
    this.filtroPessoa = null;
    this.filtroOrigem = null;
    this.fkResponsavel = [];
    this.responsavelBuscaTotalCount = null;
    this.rotuloResponsavelSelecionado = '';
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    this.service.getPaged(paginaPedido, tamanhoPedido, this.filtrosAtuais()).subscribe({
      next: r => processarSucessoConsultaPaginada(this, pedido, r),
      error: e => processarErroConsultaPaginada(this, pedido, e),
    });
  }

  aplicarTamanhoPagina(novo: number): void {
    const itensCarregados = this.paged?.items?.length ?? 0;
    if (
      !precisaRecarregarPaginaAuditoriaAposCapacidadeViewport({
        tamanhoAnterior: this.pageSize,
        novaCapacidade: novo,
        itensCarregados,
        totalRegistros: this.totalCount,
      })
    ) {
      this.pageSize = novo;
      return;
    }
    const ctx = {
      pagina: this.page,
      total: this.totalCount,
      tamanhoPagina: this.pageSize,
      itens: this.paged?.items ?? [],
      carregar: (tamanho: number) => this.loadPage(this.page, tamanho, 'redimensionar'),
    };
    const agendou = ajustarTamanhoPaginaLista(ctx, novo);
    if (!agendou) {
      this.page = ctx.pagina;
      this.pageSize = ctx.tamanhoPagina;
    }
  }

  abrir(item: AuditoriaListaItem): void {
    if (this.loading) return;
    this.router.navigate(['/auditoria', item.idAuditoria]);
  }

  private filtrosAtuais(): AuditoriaFiltros {
    return {
      dataInicio: this.filtroInicio || undefined,
      dataFim: this.filtroFim || undefined,
      modulo: this.filtroModulo || undefined,
      tipoOperacao: this.filtroTipoOperacao,
      entidade: this.filtroEntidade || undefined,
      entidadeId: this.filtroEntidadeId || undefined,
      acao: this.filtroAcao || undefined,
      idPessoaAtor: this.filtroPessoa,
      origem: this.filtroOrigem,
    };
  }
}