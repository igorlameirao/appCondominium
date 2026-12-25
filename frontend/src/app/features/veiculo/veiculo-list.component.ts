import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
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
  processarErroConsultaPaginada,
  processarSucessoConsultaPaginada,
} from '../../shared/lista-sge/lista-sge-consulta-paginada.util';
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
import { PagedResult } from '../../core/models/paged-result';
import { VeiculoService } from './veiculo.service';
import { VeiculoLista } from './veiculo.model';
import { PermissionService } from '../../core/services/permission.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { rotuloCorVeiculo } from './veiculo.constants';
import { descricaoModeloVeiculo } from './veiculo-exibicao.util';
import { LstSituacaoCadastralComponent } from '../../shared/lst-situacao-cadastral/lst-situacao-cadastral.component';
@Component({
  selector: 'app-veiculo-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListaSgeViewport,
    Paginacao,
    ComboboxCustomizadaComponent,
    LstSituacaoCadastralComponent,
    LstAcoesFiltroComponent,
    LstIndicadorCarregamentoComponent,
  ],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Veículos</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Veículos do condomínio</h1>
              <p class="lst-subtitulo">Visualize e gerencie os veículos cadastrados no condomínio</p>
            </div>
            <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goNovo()">Novo veículo</button>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-veiculo">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-veiculo" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade">
                <div class="form-group">
                  <label for="lst-filtro-placa">Placa</label>
                  <input id="lst-filtro-placa" type="search" [(ngModel)]="filtroPlaca" (ngModelChange)="filtroPlaca = ($event ?? '').toLocaleUpperCase('pt-BR')" (keyup.enter)="applyFilter()" placeholder="ABC1D23" autocapitalize="characters" spellcheck="false" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-unidade-v">Unidade</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-unidade-v"
                    [options]="fkUnidade"
                    [(value)]="filtroUnidade"
                    [allowClear]="true"
                    ariaLabel="Unidade" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-ativo-v">Situação</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-ativo-v"
                    [options]="fkSituacao"
                    [(value)]="filtroAtivo"
                    ariaLabel="Situação" />
                </div>
              </div>
              <div class="lst-filtros__acoes">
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
              <thead>
                <tr>
                  <th scope="col" class="lst-col--conteudo">Placa</th>
                  <th scope="col">Unidade</th>
                  <th scope="col">Modelo</th>
                  <th scope="col">Cor</th>
                  <th scope="col" class="lst-col--situacao">Situação</th>
                  <th scope="col">Presente</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="goEdit(item)">
                  <td class="lst-col--conteudo">{{ item.placa }}</td>
                  <td>{{ item.unidadeRotulo || '—' }}</td>
                  <td>{{ descricaoModelo(item) }}</td>
                  <td>{{ rotuloCor(item.cor) }}</td>
                  <td class="lst-col--situacao"><app-lst-situacao-cadastral [valor]="item.ativo" /></td>
                  <td>
                    <span class="lst-badge" [class.lst-badge--sucesso]="item.presente" [class.lst-badge--aviso]="!item.presente">
                      {{ item.presente ? 'Sim' : 'Não' }}
                    </span>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" aria-label="Ações">
                      <button type="button" class="lst-acao lst-acao--editar" title="Editar" aria-label="Editar" (click)="goEdit(item)" (dblclick)="$event.stopPropagation()">
                        <app-icone nome="pencil" [tamanho]="16" />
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
              <div class="lst-vazio lst-vazio--bloco" *ngIf="!loading && !erroCarregamento" role="status">
                <app-icone nome="car" [tamanho]="28" />
                <p class="lst-vazio__titulo">{{ textoVazio }}</p>
                <p class="lst-vazio__texto" *ngIf="!semFiltrosAtivos && totalCount === 0">Ajuste os filtros ou limpe a busca para ver outros resultados.</p>
              </div>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <app-paginacao
              modo="sge"
              rotulo="veículos"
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
export class VeiculoListComponent implements OnInit, EstadoConsultaLista {
  paged: PagedResult<VeiculoLista> | null = null;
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
  filtroPlaca = '';
  filtroUnidade: number | null = null;
  filtroAtivo: string | number = '__todas__';
  fkUnidade: ComboboxOption[] = [];
  readonly fkSituacao: ComboboxOption[] = [
    { value: '__todas__', label: 'Todas' },
    { value: '1', label: 'Ativo' },
    { value: '0', label: 'Inativo' },
  ];
  readonly permissionKey = 'VEICULO';
  readonly sequenciaConsulta = new SequenciaConsultaListaPaginada();

  constructor(
    private service: VeiculoService,
    private unidadeService: UnidadeService,
    private router: Router,
    private permissions: PermissionService,
  ) {}

  rotuloCor = rotuloCorVeiculo;
  readonly descricaoModelo = descricaoModeloVeiculo;

  get totalCount(): number {
    return this.paged?.totalCount ?? 0;
  }

  get semFiltrosAtivos(): boolean {
    return !this.filtroPlaca.trim() && this.filtroUnidade == null && this.filtroAtivo === '__todas__';
  }

  get textoVazio(): string {
    return this.semFiltrosAtivos && this.totalCount === 0
      ? 'Nenhum veículo cadastrado.'
      : 'Nenhum registro encontrado.';
  }

  get podeIncluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Incluir');
  }

  ngOnInit(): void {
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      const opcoes: ComboboxOption[] = [];
      for (const u of r.items) {
        const op = opcaoComboboxUnidade(u);
        if (!op) continue;
        opcoes.push({ value: op.value, label: op.label });
      }
      this.fkUnidade = opcoes;
    });
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filtroPlaca = '';
    this.filtroUnidade = null;
    this.filtroAtivo = '__todas__';
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const placa = this.filtroPlaca.trim() || undefined;
    const ativo = this.filtroAtivo === '__todas__' || this.filtroAtivo == null
      ? null
      : String(this.filtroAtivo) === '1';
    this.service.getPaged(paginaPedido, tamanhoPedido, { placa, idUnidade: this.filtroUnidade, ativo }).subscribe({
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
    this.router.navigate(['/veiculo', 'novo']);
  }

  goEdit(item: VeiculoLista): void {
    if (this.loading) return;
    this.router.navigate(['/veiculo', item.idVeiculo]);
  }
}