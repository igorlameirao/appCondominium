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
  respostaListaPaginadaCoerente,
} from '../../shared/lista-sge/lista-sge-pagina.util';
import {
  iniciarCarregamentoLista,
  finalizarCarregamentoListaSucesso,
  finalizarCarregamentoListaErro,
} from '../../shared/lista-sge/lista-sge-erro.util';
import { PagedResult } from '../../core/models/paged-result';
import { CategoriaChamadoService } from './categoriachamado.service';
import { CategoriaChamado } from './categoriachamado.model';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmarExclusaoComponent } from '../../shared/confirmar-exclusao/confirmar-exclusao.component';
import { LstSituacaoCadastralComponent } from '../../shared/lst-situacao-cadastral/lst-situacao-cadastral.component';
@Component({
  selector: 'app-categoriachamado-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListaSgeViewport,
    Paginacao,
    ConfirmarExclusaoComponent,
    LstSituacaoCadastralComponent,
  ],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Categorias de chamado</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Categorias de chamado</h1>
              <p class="lst-subtitulo">Classifique os tipos de solicitação abertos pelos moradores</p>
            </div>
            <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goNovo()">Nova categoria</button>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-categoriachamado">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-categoriachamado" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade">
                <div class="form-group">
                  <label for="lst-filtro-nome-cat">Busca</label>
                  <input id="lst-filtro-nome-cat" type="search" [(ngModel)]="filterText" (keyup.enter)="applyFilter()" placeholder="Mín. 3 caracteres" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-ativo-cat">Situação</label>
                  <select id="lst-filtro-ativo-cat" [(ngModel)]="filtroAtivo">
                    <option value="__todas__">Todas</option>
                    <option value="1">Ativo</option>
                    <option value="0">Inativo</option>
                  </select>
                </div>
              </div>
              <div class="lst-filtros__acoes">
                <button type="button" class="btn-filtrar" (click)="applyFilter()">Filtrar</button>
                <button type="button" class="btn-limpar" (click)="clearFilter()">Limpar</button>
              </div>
            </div>
          </div>
          <div class="lst-tabela__scroll" [class.is-loading]="loading">
            <table class="lst-grade" *ngIf="paged?.items?.length && !erroCarregamento; else lstEmpty">
              <thead>
                <tr>
                  <th scope="col" class="lst-col--conteudo">Nome</th>
                  <th scope="col">Ordem</th>
                  <th scope="col" class="lst-col--situacao">Situação</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="goEdit(item)">
                  <td class="lst-col--conteudo">{{ item.nome }}</td>
                  <td>{{ item.ordem }}</td>
                  <td class="lst-col--situacao"><app-lst-situacao-cadastral [valor]="item.ativo" /></td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" aria-label="Ações">
                      <button *ngIf="podeExcluir" type="button" class="lst-acao lst-acao--excluir" title="Excluir" aria-label="Excluir" (click)="solicitarExclusao(item)" (dblclick)="$event.stopPropagation()">
                        <app-icone nome="trash" [tamanho]="16" />
                      </button>
                      <button type="button" class="lst-acao lst-acao--editar" title="Editar" aria-label="Editar" (click)="goEdit(item)" (dblclick)="$event.stopPropagation()">
                        <app-icone nome="pencil" [tamanho]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <ng-template #lstEmpty>
              <p class="lst-vazio" *ngIf="loading">Carregando...</p>
              <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" *ngIf="!loading && erroCarregamento" role="alert">
                <app-icone nome="alert-circle" [tamanho]="28" />
                <p class="lst-vazio__titulo">Falha ao carregar</p>
                <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
              </div>
              <p class="lst-vazio" *ngIf="!loading && !erroCarregamento">Nenhum registro encontrado.</p>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <app-paginacao modo="sge" rotulo="categorias" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event)" />
          </div>
        </section>
      </div>
      <app-confirmar-exclusao [aberto]="confirmarExclusao" [excluindo]="excluindo" (cancelar)="cancelarExclusao()" (confirmar)="confirmarExclusaoMetodo()" />
    </div>
  `,
})
export class CategoriaChamadoListComponent implements OnInit {
  paged: PagedResult<CategoriaChamado> | null = null;
  loading = false;
  erroCarregamento: string | null = null;
  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  filtrosRecolhidos = false;
  filterText = '';
  filtroAtivo: string = '__todas__';
  readonly permissionKey = 'CATEGORIACHAMADO';
  confirmarExclusao = false;
  excluindo = false;
  itemExcluir: CategoriaChamado | null = null;
  private readonly sequenciaConsulta = new SequenciaConsultaListaPaginada();

  constructor(
    private service: CategoriaChamadoService,
    private router: Router,
    private permissions: PermissionService,
    private toast: ToastService,
  ) {}

  get totalCount(): number {
    return this.paged?.totalCount ?? 0;
  }

  get podeIncluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Incluir');
  }

  get podeExcluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Excluir');
  }

  ngOnInit(): void {
    agendarPrimeiraCargaLista(() => this.loadPage(1));
  }

  applyFilter(): void {
    this.page = 1;
    this.loadPage(1);
  }

  clearFilter(): void {
    this.filterText = '';
    this.filtroAtivo = '__todas__';
    this.page = 1;
    this.loadPage(1);
  }

  loadPage(p: number, tamanhoPagina?: number): void {
    this.page = p;
    const size = tamanhoPagina ?? this.pageSize;
    if (size !== this.pageSize) {
      this.pageSize = size;
    }
    const pedido = this.sequenciaConsulta.iniciar(this.page, size);
    iniciarCarregamentoLista(this);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    const ativo = this.filtroAtivo === '__todas__' ? null : this.filtroAtivo === '1';
    this.service.getPaged(this.page, size, f, ativo).subscribe({
      next: r => {
        if (!this.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
        if (!respostaListaPaginadaCoerente(pedido, r)) return;
        this.paged = r;
        finalizarCarregamentoListaSucesso(this);
      },
      error: e => {
        if (!this.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
        finalizarCarregamentoListaErro(this, e);
      },
    });
  }

  aplicarTamanhoPagina(novo: number): void {
    const ctx = {
      pagina: this.page,
      total: this.totalCount,
      tamanhoPagina: this.pageSize,
      itens: this.paged?.items ?? [],
      carregar: (tamanho: number) => this.loadPage(this.page, tamanho),
    };
    ajustarTamanhoPaginaLista(ctx, novo);
    this.page = ctx.pagina;
    this.pageSize = ctx.tamanhoPagina;
  }

  goNovo(): void {
    this.router.navigate(['/categoriachamado', 'novo']);
  }

  goEdit(item: CategoriaChamado): void {
    this.router.navigate(['/categoriachamado', item.idCategoriaChamado]);
  }

  solicitarExclusao(item: CategoriaChamado): void {
    this.itemExcluir = item;
    this.confirmarExclusao = true;
  }

  cancelarExclusao(): void {
    if (this.excluindo) return;
    this.confirmarExclusao = false;
    this.itemExcluir = null;
  }

  confirmarExclusaoMetodo(): void {
    const item = this.itemExcluir;
    if (this.excluindo || !item?.idCategoriaChamado) return;
    this.excluindo = true;
    this.service.delete(item.idCategoriaChamado).subscribe({
      next: () => {
        this.excluindo = false;
        this.confirmarExclusao = false;
        this.itemExcluir = null;
        this.loadPage(this.page);
      },
      error: () => {
        this.excluindo = false;
        this.toast.showError('Não foi possível excluir. A categoria pode estar em uso.');
      },
    });
  }
}