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
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PagedResult } from '../../core/models/paged-result';
import { ConfiguracaoCondominioService } from './configuracaocondominio.service';
import { ConfiguracaoCondominio } from './configuracaocondominio.model';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmarExclusaoComponent } from '../../shared/confirmar-exclusao/confirmar-exclusao.component';
import { LookupService } from '../../core/services/lookup.service';
import { parseCorHex } from '../../shared/cor-hex/cor-hex.util';
import { forkJoin, of, map, catchError } from 'rxjs';

@Component({
  selector: 'app-configuracaocondominio-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Icone, ListaSgeViewport, Paginacao, ConfirmarExclusaoComponent, LstAcoesFiltroComponent, LstIndicadorCarregamentoComponent],
  styles: [
    `
      .lst-config-cor {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .lst-config-cor__amostra {
        flex-shrink: 0;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        border: 1px solid #cbd5e1;
        box-sizing: border-box;
      }
      .lst-config-cor__hex {
        font-size: 0.875rem;
        color: #334155;
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Configuração do Condomínio</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Configuração do Condomínio</h1>
              <p class="lst-subtitulo">Visualize e gerencie as configurações do condomínio no AppCondominium</p>
            </div>
            <button type="button" class="btn-novo" (click)="goNovo()">Nova configuração</button>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-painel">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>

            <div class="lst-filtros__corpo" id="lst-filtros-painel" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade">
                <div class="form-group">
                  <label for="lst-filtro-texto">Busca</label>
                  <input id="lst-filtro-texto" type="search" [(ngModel)]="filterText" (keyup.enter)="applyFilter()" placeholder="Nome do condomínio (mín. 3 caracteres)" />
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
                  <th scope="col" class="lst-col--conteudo">Condomínio</th>
                  <th scope="col">Cor padrão</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="goEdit(item)">
                  <td class="lst-col--conteudo">{{ nomeCondominio(item) }}</td>
                  <td>
                    <span class="lst-config-cor" *ngIf="corHex(item); else semCor">
                      <span class="lst-config-cor__amostra" [style.background]="corHex(item)" [attr.aria-label]="'Cor ' + corHex(item)"></span>
                      <span class="lst-config-cor__hex">{{ corHex(item) }}</span>
                    </span>
                    <ng-template #semCor>—</ng-template>
                  </td>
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
            <app-paginacao modo="sge" rotulo="configurações" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading" />
          </div>
        </section>
      </div>
    <app-confirmar-exclusao [aberto]="confirmarExclusao" [excluindo]="excluindo" (cancelar)="cancelarExclusao()" (confirmar)="confirmarExclusaoMetodo()" />

    </div>
  `,
})
export class ConfiguracaoCondominioListComponent implements OnInit, EstadoConsultaLista {
  paged: PagedResult<ConfiguracaoCondominio> | null = null;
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
  private nomesCondominio = new Map<number, string>();

  get totalCount(): number { return this.paged?.totalCount ?? 0; }
  get totalPages(): number { return this.paged?.totalPages ?? 0; }

  constructor(
    private service: ConfiguracaoCondominioService,
    private router: Router,
    private permissions: PermissionService,
    private toast: ToastService,
    private lookup: LookupService
  ) {}
  readonly permissionKey = 'CONFIGURACAOCONDOMINIO';
  confirmarExclusao = false;
  excluindo = false;
  itemExcluir: ConfiguracaoCondominio | null = null;

  get podeExcluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Excluir');
  }

  nomeCondominio(item: ConfiguracaoCondominio): string {
    const id = item.idCondominio;
    if (id == null) return '—';
    return item.nomeCondominio || this.nomesCondominio.get(Number(id)) || '—';
  }

  corHex(item: ConfiguracaoCondominio): string | null {
    return parseCorHex(item.corPadrao);
  }

  solicitarExclusao(item: ConfiguracaoCondominio): void {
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
    if (this.excluindo || !item) return;
    this.excluindo = true;
    this.service.delete(item.idConfiguracao!).subscribe({
      next: () => {
        this.excluindo = false;
        this.confirmarExclusao = false;
        this.itemExcluir = null;
        this.loadPage(this.page);
      },
      error: () => {
        this.excluindo = false;
        this.toast.showError('Não foi possível excluir. Tente novamente.');
      },
    });
  }

  ngOnInit(): void { agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial')); }

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }
  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filterText = '';
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    this.service.getPaged(paginaPedido, tamanhoPedido, f).subscribe({
      next: r => {
        this.enriquecerNomesCondominio(r.items ?? []).subscribe({
          next: items => processarSucessoConsultaPaginada(this, pedido, { ...r, items }),
          error: () => processarSucessoConsultaPaginada(this, pedido, r),
        });
      },
      error: e => processarErroConsultaPaginada(this, pedido, e),
    });
  }

  private enriquecerNomesCondominio(items: ConfiguracaoCondominio[]) {
    const ids = [...new Set(items.map(i => i.idCondominio).filter((id): id is number => id != null))];
    if (!ids.length) return of(items);

    return forkJoin(
      ids.map(id =>
        this.lookup.condominioResumo(id).pipe(
          map(r => ({ id, nome: r.nome ?? '' })),
          catchError(() => of({ id, nome: '' }))
        )
      )
    ).pipe(
      map(resumos => {
        resumos.forEach(r => {
          if (r.nome) this.nomesCondominio.set(Number(r.id), r.nome);
        });
        return items.map(item => {
          const id = item.idCondominio;
          const nome = id != null ? this.nomesCondominio.get(Number(id)) : undefined;
          return nome ? { ...item, nomeCondominio: nome } : item;
        });
      })
    );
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

  goNovo(): void { this.router.navigate(['/configuracaocondominio', 'novo']); }
  goEdit(item: ConfiguracaoCondominio): void {
    if (this.loading) return;
    this.router.navigate(['/configuracaocondominio', item.idConfiguracao]);
  }
}