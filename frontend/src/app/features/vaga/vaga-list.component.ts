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
import { VagaService } from './vaga.service';
import { Vaga } from '../veiculo/veiculo.model';
import { PermissionService } from '../../core/services/permission.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { rotuloVagaStatus, VAGA_STATUS_OPCOES } from '../veiculo/veiculo.constants';

@Component({
  selector: 'app-vaga-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Icone, ListaSgeViewport, Paginacao, ComboboxCustomizadaComponent, LstAcoesFiltroComponent, LstIndicadorCarregamentoComponent],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Vagas</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Vagas</h1>
              <p class="lst-subtitulo">Cadastro de vagas de garagem do condomínio</p>
            </div>
            <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goNovo()">Nova vaga</button>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-vaga">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-vaga" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade">
                <div class="form-group">
                  <label for="lst-filtro-codigo-vaga">Código</label>
                  <input id="lst-filtro-codigo-vaga" type="search" [(ngModel)]="filtroCodigo" (keyup.enter)="applyFilter()" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-unidade-vaga">Unidade</label>
                  <app-combobox-customizada inputId="lst-filtro-unidade-vaga" [options]="fkUnidade" [(value)]="filtroUnidade" [allowClear]="true" ariaLabel="Unidade" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-status-vaga">Status</label>
                  <select id="lst-filtro-status-vaga" [(ngModel)]="filtroStatus">
                    <option [ngValue]="null">Todos</option>
                    <option *ngFor="let s of statusOpcoes" [ngValue]="s.value">{{ s.label }}</option>
                  </select>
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
            <table class="lst-grade">
              <thead>
                <tr>
                  <th scope="col" class="lst-col--conteudo">Código</th>
                  <th scope="col">Unidade</th>
                  <th scope="col" class="lst-col--situacao">Status</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="goEdit(item)">
                  <td class="lst-col--conteudo">{{ item.codigoVaga }}</td>
                  <td>{{ item.unidadeRotulo || '—' }}</td>
                  <td class="lst-col--situacao">
                    <span class="lst-badge" [class.lst-badge--sucesso]="item.status === 1" [class.lst-badge--perigo]="item.status === 2" [class.lst-badge--aviso]="item.status === 3">
                      {{ rotuloStatus(item.status) }}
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
              <div class="lst-vazio" role="status" *ngIf="loading">Carregando...</div>
              <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" *ngIf="!loading && erroCarregamento" role="alert">
                <app-icone nome="alert-circle" [tamanho]="28" />
                <p class="lst-vazio__titulo">Falha ao carregar</p>
                <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
              </div>
              <p class="lst-vazio" *ngIf="!loading && !erroCarregamento">Nenhum registro encontrado.</p>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <app-paginacao modo="sge" rotulo="vagas" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading" />
          </div>
        </section>
      </div>
    </div>
  `,
})
export class VagaListComponent implements OnInit, EstadoConsultaLista {
  paged: PagedResult<Vaga> | null = null;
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
  filtroUnidade: number | null = null;
  filtroStatus: number | null = null;
  fkUnidade: ComboboxOption[] = [];
  readonly statusOpcoes = VAGA_STATUS_OPCOES;
  readonly permissionKey = 'VAGA';

  constructor(
    private service: VagaService,
    private unidadeService: UnidadeService,
    private router: Router,
    private permissions: PermissionService,
  ) {}

  rotuloStatus = rotuloVagaStatus;

  get totalCount(): number {
    return this.paged?.totalCount ?? 0;
  }

  get podeIncluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Incluir');
  }

  ngOnInit(): void {
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.fkUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => !!o)
        .map(o => ({ value: o.value, label: o.label }));
    });
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filtroCodigo = '';
    this.filtroUnidade = null;
    this.filtroStatus = null;
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
        const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const codigo = this.filtroCodigo.trim() || undefined;
    this.service.getPaged(paginaPedido, tamanhoPedido, { codigo, idUnidade: this.filtroUnidade, status: this.filtroStatus }).subscribe({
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
    this.router.navigate(['/vaga', 'novo']);
  }

  goEdit(item: Vaga): void {
    if (this.loading) return;
    this.router.navigate(['/vaga', item.idVaga]);
  }
}