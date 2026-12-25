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
import { VeiculoModeloService } from './veiculomodelo.service';
import { VeiculoModelo } from './veiculomodelo.model';
import { VeiculoFabricanteService } from '../veiculofabricante/veiculofabricante.service';
import { VeiculoTipoService } from '../veiculotipo/veiculotipo.service';
import { VeiculoTipo } from '../veiculotipo/veiculotipo.model';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmarExclusaoComponent } from '../../shared/confirmar-exclusao/confirmar-exclusao.component';
import { LstSituacaoCadastralComponent } from '../../shared/lst-situacao-cadastral/lst-situacao-cadastral.component';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';

@Component({
  selector: 'app-veiculomodelo-list',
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
    ComboboxCustomizadaComponent,
    LstAcoesFiltroComponent,
    LstIndicadorCarregamentoComponent,
  ],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page lst-page--veiculomodelo">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Modelo de veículo</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Modelo de veículo</h1>
              <p class="lst-subtitulo">Modelos vinculados a fabricante e tipo no catálogo global</p>
            </div>
            <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goNovo()">Novo modelo</button>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-veiculomodelo">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-veiculomodelo" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade lst-filtros__grade--veiculomodelo">
                <div class="form-group lst-filtros__busca-vm">
                  <label for="lst-filtro-nome-vm">Busca</label>
                  <input id="lst-filtro-nome-vm" type="search" [(ngModel)]="filterText" (keyup.enter)="applyFilter()" placeholder="Mín. 3 caracteres" />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-fab-vm">Fabricante</label>
                  <app-combobox-customizada
                    inputId="lst-filtro-fab-vm"
                    [options]="opcoesFabricante"
                    [(value)]="filtroFabricante"
                    [allowClear]="true"
                    placeholder="Todos"
                    ariaLabel="Fabricante"
                  />
                </div>
                <div class="form-group">
                  <label for="lst-filtro-tipo-vm">Tipo</label>
                  <select id="lst-filtro-tipo-vm" [(ngModel)]="filtroTipo">
                    <option [ngValue]="null">Todos</option>
                    <option *ngFor="let t of tipos" [ngValue]="t.idVeiculoTipo">{{ t.nome }}</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="lst-filtro-ativo-vm">Situação</label>
                  <select id="lst-filtro-ativo-vm" [(ngModel)]="filtroAtivo">
                    <option value="__todas__">Todas</option>
                    <option value="1">Ativo</option>
                    <option value="0">Inativo</option>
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
              <colgroup>
                <col class="lst-col--vm-nome" />
                <col class="lst-col--vm-fabricante" />
                <col class="lst-col--vm-tipo" />
                <col class="lst-col--vm-situacao" />
                <col class="lst-col--vm-acoes" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" class="lst-col--vm-nome">Nome</th>
                  <th scope="col" class="lst-col--vm-fabricante">Fabricante</th>
                  <th scope="col" class="lst-col--vm-tipo">Tipo</th>
                  <th scope="col" class="lst-col--vm-situacao lst-col--situacao">Situação</th>
                  <th scope="col" class="lst-grade__acoes lst-col--vm-acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="goEdit(item)">
                  <td class="lst-col--vm-nome">
                    <span class="lst-celula-truncada" [title]="item.nome">{{ item.nome }}</span>
                  </td>
                  <td class="lst-col--vm-fabricante">
                    <span class="lst-celula-truncada" [title]="item.veiculoFabricanteNome">{{ item.veiculoFabricanteNome }}</span>
                  </td>
                  <td class="lst-col--vm-tipo">
                    <span class="lst-celula-truncada" [title]="item.veiculoTipoNome">{{ item.veiculoTipoNome }}</span>
                  </td>
                  <td class="lst-col--vm-situacao lst-col--situacao"><app-lst-situacao-cadastral [valor]="item.ativo" /></td>
                  <td class="lst-grade__acoes lst-col--vm-acoes">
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
            <app-paginacao modo="sge" rotulo="modelos" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading" />
          </div>
        </section>
      </div>
      <app-confirmar-exclusao [aberto]="confirmarExclusao" [excluindo]="excluindo" (cancelar)="cancelarExclusao()" (confirmar)="confirmarExclusaoMetodo()" />
    </div>
  `,
  styles: [
    `
      .lst-filtros__grade--veiculomodelo {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
        gap: 1rem;
        align-items: end;
        width: 100%;
      }
      /* Contrato lst-filtros__grade > .form-group (max-width 18rem) limita o input dentro da célula 2fr. */
      .lst-filtros__grade--veiculomodelo > .form-group {
        flex: unset;
        width: 100%;
        max-width: none;
        min-width: 0;
      }
      @media (max-width: 900px) {
        .lst-filtros__grade--veiculomodelo {
          grid-template-columns: 1fr;
        }
      }
      /* Grade estrutural (paridade fila-email): colgroup + table-layout fixed; sem lst-col--conteudo. */
      .lst-page--veiculomodelo .lst-cabecalho,
      .lst-page--veiculomodelo .lst-painel,
      .lst-page--veiculomodelo .lst-tabela__scroll {
        width: 100%;
        max-width: 100%;
        min-width: 0;
      }
      .lst-page--veiculomodelo .lst-grade {
        table-layout: fixed;
        width: 100%;
        min-width: 0;
      }
      .lst-page--veiculomodelo .lst-grade col.lst-col--vm-nome {
        width: 40%;
      }
      .lst-page--veiculomodelo .lst-grade col.lst-col--vm-fabricante {
        width: 25%;
      }
      .lst-page--veiculomodelo .lst-grade col.lst-col--vm-tipo {
        width: 15%;
      }
      .lst-page--veiculomodelo .lst-grade col.lst-col--vm-situacao {
        width: 10%;
      }
      .lst-page--veiculomodelo .lst-grade col.lst-col--vm-acoes {
        width: 10%;
      }
      .lst-page--veiculomodelo .lst-grade th.lst-col--vm-nome,
      .lst-page--veiculomodelo .lst-grade td.lst-col--vm-nome,
      .lst-page--veiculomodelo .lst-grade th.lst-col--vm-fabricante,
      .lst-page--veiculomodelo .lst-grade td.lst-col--vm-fabricante,
      .lst-page--veiculomodelo .lst-grade th.lst-col--vm-tipo,
      .lst-page--veiculomodelo .lst-grade td.lst-col--vm-tipo,
      .lst-page--veiculomodelo .lst-grade th.lst-col--vm-situacao,
      .lst-page--veiculomodelo .lst-grade td.lst-col--vm-situacao,
      .lst-page--veiculomodelo .lst-grade th.lst-col--vm-acoes,
      .lst-page--veiculomodelo .lst-grade td.lst-col--vm-acoes {
        width: auto;
        max-width: none;
        overflow: hidden;
      }
      .lst-page--veiculomodelo .lst-grade th.lst-col--vm-acoes,
      .lst-page--veiculomodelo .lst-grade td.lst-col--vm-acoes {
        white-space: nowrap;
      }
      .lst-page--veiculomodelo .lst-celula-truncada {
        display: block;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ],
})
export class VeiculoModeloListComponent implements OnInit, EstadoConsultaLista {
  paged: PagedResult<VeiculoModelo> | null = null;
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
  filterText = '';
  filtroFabricante: number | null = null;
  filtroTipo: number | null = null;
  filtroAtivo: string = '__todas__';
  opcoesFabricante: ComboboxOption[] = [];
  tipos: VeiculoTipo[] = [];
  readonly permissionKey = 'VEICULOMODELO';
  confirmarExclusao = false;
  excluindo = false;
  itemExcluir: VeiculoModelo | null = null;

  constructor(
    private service: VeiculoModeloService,
    private fabricanteService: VeiculoFabricanteService,
    private tipoService: VeiculoTipoService,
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
    this.fabricanteService.listarAtivos().subscribe({
      next: r => {
        this.opcoesFabricante = (r ?? []).map(f => ({
          value: f.idVeiculoFabricante!,
          label: f.nome ?? '',
        }));
      },
    });
    this.tipoService.listarAtivos().subscribe({
      next: r => {
        this.tipos = r ?? [];
      },
    });
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filterText = '';
    this.filtroFabricante = null;
    this.filtroTipo = null;
    this.filtroAtivo = '__todas__';
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
        const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    const ativo = this.filtroAtivo === '__todas__' ? null : this.filtroAtivo === '1';
    this.service.getPaged(paginaPedido, tamanhoPedido, f, this.filtroFabricante ?? null, this.filtroTipo, ativo).subscribe({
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
    this.router.navigate(['/veiculomodelo', 'novo']);
  }

  goEdit(item: VeiculoModelo): void {
    if (this.loading) return;
    this.router.navigate(['/veiculomodelo', item.idVeiculoModelo]);
  }

  solicitarExclusao(item: VeiculoModelo): void {
    if (this.loading) return;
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
    if (this.excluindo || !item?.idVeiculoModelo) return;
    this.excluindo = true;
    this.service.delete(item.idVeiculoModelo).subscribe({
      next: () => {
        this.excluindo = false;
        this.confirmarExclusao = false;
        this.itemExcluir = null;
        this.loadPage(this.page);
      },
      error: () => {
        this.excluindo = false;
        this.toast.showError('Não foi possível excluir o modelo.');
      },
    });
  }
}