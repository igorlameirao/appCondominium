import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Icone } from '../../shared/icone';
import { ListaSgeViewport } from '../../shared/lista-sge/lista-sge-viewport.directive';
import { Paginacao } from '../../shared/paginacao';
import {
  TAMANHO_PAGINA_LISTA_PADRAO,
  SequenciaConsultaListaPaginada,
  ajustarTamanhoPaginaLista,
  agendarPrimeiraCargaLista,
} from '../../shared/lista-sge/lista-sge-pagina.util';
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
import {
  processarErroConsultaPaginada,
  processarSucessoConsultaPaginada,
} from '../../shared/lista-sge/lista-sge-consulta-paginada.util';
import { LstAcoesFiltroComponent } from '../../shared/lista-sge/lst-acoes-filtro.component';
import { LstIndicadorCarregamentoComponent } from '../../shared/lista-sge/lst-indicador-carregamento.component';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import { ChamadosService } from './chamados.service';
import { ChamadoResumo } from './chamado.model';
import {
  FILTRO_SITUACAO_TODAS,
  OPCOES_SITUACAO_FILTRO,
  classeBadgeSituacaoChamado,
  rotuloSituacaoChamado,
  rotuloVisibilidadeChamado,
} from './chamado.constants';
import { CHAMADO_SITUACAO_BADGE_STYLES } from './chamado-situacao-badge.styles';
import { buscarPessoasFiltroSolicitanteChamado } from './chamado-solicitante-filtro-busca.util';
import { CategoriaChamadoService } from '../categoriachamado/categoriachamado.service';
import { BlocoService } from '../bloco/bloco.service';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { PermissionService } from '../../core/services/permission.service';
import { PagedResult } from '../../core/models/paged-result';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';

@Component({
  selector: 'app-chamados-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListaSgeViewport,
    Paginacao,
    ComboboxCustomizadaComponent,
    CampoDataComponent,
    ApiUtcDatePipe,
    LstAcoesFiltroComponent,
    LstIndicadorCarregamentoComponent,
  ],
  styleUrl: './chamados-list.component.css',
  styles: [CHAMADO_SITUACAO_BADGE_STYLES],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page lst-page--chamados-admin">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Chamados</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Chamados</h1>
              <p class="lst-subtitulo">Atendimento e acompanhamento de solicitações dos moradores</p>
            </div>
            <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goNovo()">Novo chamado</button>
          </div>
        </header>
        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-chamado">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo lst-filtros__corpo--chamados" id="lst-filtros-chamado" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade lst-filtros__grade--chamados-l1">
                <div class="form-group">
                  <label for="lst-ch-protocolo">Protocolo</label>
                  <input id="lst-ch-protocolo" type="search" [(ngModel)]="filtroProtocolo" (keyup.enter)="applyFilter()" />
                </div>
                <div class="form-group lst-ch-solicitante-filtro">
                  <label for="lst-ch-solicitante">Solicitante</label>
                  <app-combobox-customizada
                    inputId="lst-ch-solicitante"
                    [(value)]="filtroSolicitante"
                    (valueChange)="aoMudarSolicitante($event)"
                    [options]="fkSolicitante"
                    [remoteTotalCount]="solicitanteBuscaTotalCount"
                    (searchChange)="aoPesquisarSolicitante($event)"
                    [displayLabel]="rotuloSolicitanteSelecionado"
                    [remoteSearch]="true"
                    [remoteLoading]="solicitanteBuscaCarregando"
                    [remoteSearchError]="solicitanteBuscaErro"
                    [minSearchLength]="3"
                    [allowClear]="true"
                    placeholder="Pesquise por nome"
                    loadingMessage="Pesquisando solicitantes..."
                    searchErrorMessage="Não foi possível buscar solicitantes. Tente novamente."
                    emptyMessage="Nenhum solicitante encontrado para esta pesquisa."
                    minLengthMessage="Digite pelo menos 3 caracteres para pesquisar."
                    ariaLabel="Solicitante" />
                </div>
                <div class="form-group">
                  <label for="lst-ch-categoria">Categoria</label>
                  <app-combobox-customizada inputId="lst-ch-categoria" [options]="fkCategoria" [(value)]="filtroCategoria" [allowClear]="true" ariaLabel="Categoria" />
                </div>
                <div class="form-group">
                  <label for="lst-ch-situacao">Situação</label>
                  <select id="lst-ch-situacao" [(ngModel)]="filtroSituacao" name="filtroSituacao">
                    <option *ngFor="let o of fkSituacao" [ngValue]="o.value">{{ o.label }}</option>
                  </select>
                </div>
              </div>
              <div class="lst-filtros__grade lst-filtros__grade--chamados-l2">
                <div class="form-group">
                  <label for="lst-ch-bloco">Bloco</label>
                  <app-combobox-customizada inputId="lst-ch-bloco" [options]="fkBloco" [(value)]="filtroBloco" (valueChange)="aoMudarBloco()" [allowClear]="true" ariaLabel="Bloco" />
                </div>
                <div class="form-group">
                  <label for="lst-ch-unidade">Unidade</label>
                  <app-combobox-customizada inputId="lst-ch-unidade" [options]="fkUnidade" [(value)]="filtroUnidade" [allowClear]="true" ariaLabel="Unidade" />
                </div>
                <div class="form-group">
                  <label for="lst-ch-de">Período de</label>
                  <app-campo-data id="lst-ch-de" [(ngModel)]="filtroPeriodoDe" name="periodoDe" [feedbackVisual]="true" />
                </div>
                <div class="form-group">
                  <label for="lst-ch-ate">Período até</label>
                  <app-campo-data id="lst-ch-ate" [(ngModel)]="filtroPeriodoAte" name="periodoAte" [feedbackVisual]="true" />
                </div>
                <div class="form-group">
                  <label for="lst-ch-reabertura">Reabertura pendente</label>
                  <select id="lst-ch-reabertura" [(ngModel)]="filtroReabertura" name="filtroReabertura">
                    <option *ngFor="let o of fkReabertura" [ngValue]="o.value">{{ o.label }}</option>
                  </select>
                </div>
                <app-lst-acoes-filtro
                  [estado]="estadoConsulta"
                  (filtrar)="applyFilter()"
                  (limpar)="clearFilter()" />
              </div>
            </div>
          </div>
          <div class="lst-tabela__scroll" [class.is-atualizando-grade]="atualizandoGrade">
            <ng-container *ngIf="!erroCarregamento; else lstErro">
              <app-lst-indicador-carregamento
                *ngIf="indicadorSobreGrade"
                modo="sobreposicao"
                [visivel]="loading"
                [mensagem]="mensagemAreaCarregamento" />
              <!-- Grade estrutural sempre presente: largura/cabeçalho não dependem dos registros. -->
              <table class="lst-grade">
                <thead>
                  <tr>
                    <th scope="col">Protocolo</th>
                    <th scope="col" class="lst-col--conteudo">Assunto</th>
                    <th scope="col" class="lst-col--solicitante">Solicitante</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Abertura</th>
                    <th scope="col">Visibilidade</th>
                    <th scope="col" class="lst-col--situacao">Situação</th>
                    <th scope="col" class="lst-grade__acoes">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of paged?.items ?? []" class="row-click" (dblclick)="goDetalhe(item, $event)">
                    <td>{{ item.protocolo }}</td>
                    <td class="lst-col--conteudo">
                      <span class="chamados-list__celula-truncada" [title]="item.assunto">{{ item.assunto }}</span>
                    </td>
                    <td class="lst-col--solicitante">
                      <span class="chamados-list__celula-truncada" [title]="item.solicitanteNome || ''">{{ item.solicitanteNome || '—' }}</span>
                    </td>
                    <td>
                      <span class="chamados-list__celula-truncada" [title]="item.categoriaNome || ''">{{ item.categoriaNome }}</span>
                    </td>
                    <td>{{ item.dataHoraAbertura | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</td>
                    <td>{{ rotuloVisibilidade(item.visibilidade) }}</td>
                    <td class="lst-col--situacao">
                      <div class="ch-sit-col">
                        <span class="lst-badge" [ngClass]="classeSituacao(item.situacao)">{{ rotuloSituacao(item.situacao) }}</span>
                        <span *ngIf="item.reaberturaPendente" class="ch-sit-complemento">Reabertura pendente</span>
                      </div>
                    </td>
                    <td class="lst-grade__acoes">
                      <div class="lst-acoes" role="group" aria-label="Ações">
                        <button type="button" class="lst-acao lst-acao--editar" title="Atender" aria-label="Atender" (click)="goDetalhe(item, $event)" (dblclick)="$event.stopPropagation()">
                          <app-icone nome="eye" [tamanho]="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
              <app-lst-indicador-carregamento
                *ngIf="indicadorAreaVazia"
                modo="vazio"
                [visivel]="loading"
                [mensagem]="mensagemAreaCarregamento" />
              <p class="lst-vazio" *ngIf="!loading && !(paged?.items?.length)">Nenhum chamado encontrado.</p>
            </ng-container>
            <ng-template #lstErro>
              <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" role="alert">
                <app-icone nome="alert-circle" [tamanho]="28" />
                <p class="lst-vazio__titulo">Falha ao carregar</p>
                <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
              </div>
            </ng-template>
          </div>
          <div class="lst-rodape" *ngIf="paged !== null">
            <app-paginacao modo="sge" rotulo="chamados" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" [consultaEmAndamento]="loading" (paginaChange)="loadPage($event, undefined, 'paginar')" />
          </div>
        </section>
      </div>
    </div>
  `,
})
export class ChamadosListComponent implements OnInit, OnDestroy, EstadoConsultaLista {
  paged: PagedResult<ChamadoResumo> | null = null;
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
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  filtrosRecolhidos = false;
  private idChamadoNavegando?: number;
  filtroProtocolo = '';
  filtroSolicitante?: number;
  rotuloSolicitanteSelecionado = '';
  fkSolicitante: ComboboxOption[] = [];
  solicitanteBuscaTotalCount: number | null = null;
  solicitanteBuscaCarregando = false;
  solicitanteBuscaErro = false;
  private solicitanteBuscaSeq = 0;
  private solicitanteBuscaSub?: Subscription;
  private readonly rotulosPorPessoa = new Map<string, string>();
  filtroCategoria?: number;
  filtroSituacao: number | string = FILTRO_SITUACAO_TODAS;
  filtroBloco?: number;
  filtroUnidade?: number;
  filtroPeriodoDe = '';
  filtroPeriodoAte = '';
  filtroReabertura: string = '__todas__';
  fkCategoria: ComboboxOption[] = [];
  fkBloco: ComboboxOption[] = [];
  fkUnidade: ComboboxOption[] = [];
  readonly fkSituacao = OPCOES_SITUACAO_FILTRO.map(o => ({ value: o.value, label: o.label }));
  readonly fkReabertura = [
    { value: '__todas__', label: 'Todas' },
    { value: '1', label: 'Somente pendentes' },
    { value: '0', label: 'Sem pendência' },
  ];
  private todasUnidades: ComboboxOption[] = [];
  private todasUnidadesBloco = new Map<number, number>();
  readonly sequenciaConsulta = new SequenciaConsultaListaPaginada();
  readonly rotuloSituacao = rotuloSituacaoChamado;
  readonly rotuloVisibilidade = rotuloVisibilidadeChamado;
  readonly classeSituacao = classeBadgeSituacaoChamado;

  constructor(
    private service: ChamadosService,
    private categoriaService: CategoriaChamadoService,
    private blocoService: BlocoService,
    private unidadeService: UnidadeService,
    private router: Router,
    private permissions: PermissionService,
  ) {}

  get totalCount(): number {
    return this.paged?.totalCount ?? 0;
  }

  get podeIncluir(): boolean {
    return this.permissions.can('CHAMADO', 'Incluir');
  }

  ngOnInit(): void {
    this.carregarCombos();
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  ngOnDestroy(): void {
    this.solicitanteBuscaSub?.unsubscribe();
  }

  private carregarCombos(): void {
    this.categoriaService.getPaged(1, 100, undefined, true).subscribe({
      next: r =>
        (this.fkCategoria = (r.items ?? []).map(c => ({
          value: c.idCategoriaChamado!,
          label: c.nome ?? String(c.idCategoriaChamado),
        }))),
    });
    this.blocoService.getPaged(1, 200).subscribe({
      next: r =>
        (this.fkBloco = (r.items ?? []).map(b => ({
          value: b.idBloco!,
          label: b.descricao ?? String(b.idBloco),
        }))),
    });
    this.unidadeService.getPaged(1, 500).subscribe({
      next: r => {
        const opcoes: ComboboxOption[] = [];
        this.todasUnidadesBloco.clear();
        for (const u of r.items ?? []) {
          const op = opcaoComboboxUnidade(u);
          if (!op) continue;
          if (u.idUnidade != null && u.idBloco != null) {
            this.todasUnidadesBloco.set(u.idUnidade, u.idBloco);
          }
          opcoes.push({ value: op.value, label: op.label });
        }
        this.todasUnidades = opcoes;
        this.atualizarUnidadesFiltro();
      },
    });
  }

  aoPesquisarSolicitante(termo: string): void {
    const f = termo.trim();
    this.solicitanteBuscaSub?.unsubscribe();
    if (f.length < 3) {
      this.solicitanteBuscaSeq++;
      this.solicitanteBuscaCarregando = false;
      this.solicitanteBuscaErro = false;
      this.fkSolicitante = [];
      this.solicitanteBuscaTotalCount = null;
      return;
    }
    const seq = ++this.solicitanteBuscaSeq;
    this.solicitanteBuscaCarregando = true;
    this.solicitanteBuscaErro = false;
    this.fkSolicitante = [];
    this.solicitanteBuscaTotalCount = null;
    this.solicitanteBuscaSub = buscarPessoasFiltroSolicitanteChamado(this.service, f).subscribe({
      next: resultado => {
        if (seq !== this.solicitanteBuscaSeq) return;
        this.solicitanteBuscaCarregando = false;
        this.solicitanteBuscaErro = false;
        for (const item of resultado.items) {
          const nome = item.label.split('\n')[0]?.trim() || item.label;
          this.rotulosPorPessoa.set(item.id, nome);
        }
        this.fkSolicitante = resultado.items.map(item => {
          const id = item.id.trim();
          const value = /^\d+$/.test(id) ? Number(id) : id;
          return { value, label: item.label };
        });
        this.solicitanteBuscaTotalCount = resultado.totalCount;
        if (this.filtroSolicitante != null) {
          this.rotuloSolicitanteSelecionado =
            this.rotulosPorPessoa.get(String(this.filtroSolicitante)) ?? this.rotuloSolicitanteSelecionado;
        }
      },
      error: () => {
        if (seq !== this.solicitanteBuscaSeq) return;
        this.solicitanteBuscaCarregando = false;
        this.solicitanteBuscaErro = true;
        this.fkSolicitante = [];
        this.solicitanteBuscaTotalCount = null;
      },
    });
  }

  aoMudarSolicitante(valor: number | string | null | undefined): void {
    if (valor == null || valor === '') {
      this.filtroSolicitante = undefined;
      this.rotuloSolicitanteSelecionado = '';
      return;
    }
    const id = typeof valor === 'number' ? valor : Number(valor);
    this.filtroSolicitante = Number.isFinite(id) ? id : undefined;
    this.rotuloSolicitanteSelecionado =
      this.filtroSolicitante != null
        ? this.rotulosPorPessoa.get(String(this.filtroSolicitante)) ?? this.rotuloSolicitanteSelecionado
        : '';
  }

  aoMudarBloco(): void {
    this.filtroUnidade = undefined;
    this.atualizarUnidadesFiltro();
  }

  private atualizarUnidadesFiltro(): void {
    const idBloco = this.filtroBloco;
    if (!idBloco) {
      this.fkUnidade = [...this.todasUnidades];
      return;
    }
    this.fkUnidade = this.todasUnidades.filter(op => this.todasUnidadesBloco.get(op.value as number) === idBloco);
  }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filtroProtocolo = '';
    this.filtroSolicitante = undefined;
    this.rotuloSolicitanteSelecionado = '';
    this.fkSolicitante = [];
    this.solicitanteBuscaTotalCount = null;
    this.solicitanteBuscaCarregando = false;
    this.solicitanteBuscaErro = false;
    this.filtroCategoria = undefined;
    this.filtroSituacao = FILTRO_SITUACAO_TODAS;
    this.filtroBloco = undefined;
    this.filtroUnidade = undefined;
    this.filtroPeriodoDe = '';
    this.filtroPeriodoAte = '';
    this.filtroReabertura = '__todas__';
    this.atualizarUnidadesFiltro();
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const situacao = this.filtroSituacao === FILTRO_SITUACAO_TODAS ? null : Number(this.filtroSituacao);
    const reab = this.filtroReabertura === '__todas__' ? null : this.filtroReabertura === '1';
    this.service
      .listarAdmin({
        page: paginaPedido,
        pageSize: tamanhoPedido,
        protocolo: this.filtroProtocolo.trim() || null,
        idPessoaAutor: this.filtroSolicitante ?? null,
        idCategoriaChamado: this.filtroCategoria ?? null,
        situacao,
        periodoDe: this.filtroPeriodoDe || null,
        periodoAte: this.filtroPeriodoAte || null,
        idBloco: this.filtroBloco ?? null,
        idUnidade: this.filtroUnidade ?? null,
        reaberturaPendente: reab,
      })
      .subscribe({
        next: r => processarSucessoConsultaPaginada(this, pedido, r),
        error: e => processarErroConsultaPaginada(this, pedido, e),
      });
  }

  aplicarTamanhoPagina(novo: number): void {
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

  goNovo(): void {
    this.router.navigate(['/chamado', 'novo']);
  }

  goDetalhe(item: ChamadoResumo, event?: Event): void {
    if (this.loading) return;
    event?.stopPropagation();
    const id = item.idChamado;
    if (id == null || this.idChamadoNavegando === id) return;
    this.idChamadoNavegando = id;
    void this.router.navigate(['/chamado', id]).finally(() => {
      if (this.idChamadoNavegando === id) this.idChamadoNavegando = undefined;
    });
  }
}
