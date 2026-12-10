import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { LIST_CARD_HUG_LAYOUT_STYLES } from '../../shared/list-card-hug-layout.styles';
import { ListaSgeViewport } from '../../shared/lista-sge/lista-sge-viewport.directive';
import { Paginacao } from '../../shared/paginacao';
import {
  TAMANHO_PAGINA_LISTA_PADRAO,
  agendarPrimeiraCargaLista,
  ajustarTamanhoPaginaLista,
} from '../../shared/lista-sge/lista-sge-pagina.util';
import {
  finalizarCarregamentoListaErro,
  finalizarCarregamentoListaSucesso,
  iniciarCarregamentoLista,
} from '../../shared/lista-sge/lista-sge-erro.util';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';
import { AppBannerService } from './app-banner.service';
import { AppBannerListItem, APP_BANNER_FORMATO, APP_BANNER_SITUACAO } from './app-banner.model';
import { AppBannerListThumbComponent } from './app-banner-list-thumb.component';
import { AppBannerSituacaoConfirmComponent } from './app-banner-situacao-confirm.component';
import {
  podeDesativarBanner,
  podeReativarBanner,
  situacaoBannerDestinoDesativar,
  situacaoBannerDestinoReativar,
} from './app-banner-situacao.util';
import {
  APP_BANNER_SITUACAO_OPCOES,
  classeBadgeSituacaoBanner,
  rotuloSituacaoBanner,
} from './app-banner.constants';

@Component({
  selector: 'app-app-banner-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListaSgeViewport,
    Paginacao,
    DragDropModule,
    ApiUtcDatePipe,
    AppBannerListThumbComponent,
    AppBannerSituacaoConfirmComponent,
  ],
  styles: [
    LIST_CARD_HUG_LAYOUT_STYLES,
    `
    .lst-acao--pausar { color: #d97706; }
    .lst-acao--pausar:hover { background: #fffbeb; }
    .lst-acao--reativar { color: #059669; }
    .lst-acao--reativar:hover { background: #ecfdf5; }
    .lst-filtros__grade--app-banner { flex-wrap: nowrap; gap: 12px; }
    .lst-filtros__grade--app-banner > .form-group--busca { flex: 1.4 1 10rem; max-width: none; }
    .lst-filtros__grade--app-banner > .form-group--situacao { flex: 0 1 9.5rem; max-width: 11rem; }
    .lst-filtros__grade--app-banner > .ab-filtro-arquivados { flex: 0 1 11.5rem; max-width: 13rem; }
    .lst-filtros__grade--app-banner > .btn-filtrar,
    .lst-filtros__grade--app-banner > .btn-limpar {
      flex: 0 0 auto; width: auto; min-width: 5.5rem; height: var(--cad-campo-altura, 38px);
      align-self: flex-end;
    }
    .ab-filtro-arquivados { margin-bottom: 0; min-width: 0; }
    .ab-filtro-arquivados__label {
      display: block; margin-bottom: 8px; font-size: 12.5px; font-weight: 600;
      color: var(--color-text-label, #334155);
    }
    .ab-filtro-arquivados__wrap {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      min-height: var(--cad-campo-altura, 38px); padding: 0 12px;
      border: 1px solid var(--cad-campo-borda, #cbd5e1); border-radius: var(--cad-campo-raio, 6px);
      background: #fff; box-sizing: border-box;
    }
    .ab-filtro-arquivados__text { font-size: 12px; font-weight: 500; color: #0f172a; }
    .ab-ordem-cell { min-width: 88px; }
    .ab-ordem-leitura { font-variant-numeric: tabular-nums; font-weight: 700; color: #0f172a; }
    .ab-ordem-acoes { display: inline-flex; flex-direction: column; gap: 2px; margin-left: 6px; vertical-align: middle; }
    .ab-ordem-acoes .lst-acao { width: 28px; height: 22px; padding: 0; }
    .ab-drag { cursor: grab; color: #64748b; touch-action: none; }
    .cdk-drag-preview { box-shadow: 0 8px 24px rgba(15,23,42,.12); background: #fff; }
    .cdk-drag-placeholder { opacity: 0; }
    .sr-only {
      position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden;
      clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
    }
    .ab-ordem-dica {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin: 12px 0 16px;
      font-size: 13px;
      line-height: 1.4;
      color: var(--cad-muted, #64748b);
      text-align: center;
    }
  .ab-ordem-dica app-icone { flex-shrink: 0; opacity: 0.7; }
    `,
  ],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport
      [tamanhoPagina]="pageSize"
      (tamanhoPaginaChange)="aplicarTamanhoPagina($event)"
      [totalItens]="total"
      [itensNaPagina]="itens.length"
      [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Banners do app</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Banners do aplicativo</h1>
              <p class="lst-subtitulo">Destaques exibidos no carrossel da home do app</p>
            </div>
            <button *ngIf="podeIncluir" type="button" class="btn-novo" (click)="goNovo()">Novo banner</button>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos"
              [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-app-banner">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-app-banner" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade lst-filtros__grade--app-banner">
                <div class="form-group form-group--busca">
                  <label for="ab-filtro-busca">Busca</label>
                  <input id="ab-filtro-busca" type="search" [(ngModel)]="filtroBusca" (keyup.enter)="applyFilter()"
                    placeholder="Mín. 3 caracteres" />
                </div>
                <div class="form-group form-group--situacao">
                  <label for="ab-filtro-situacao">Situação</label>
                  <select id="ab-filtro-situacao" [(ngModel)]="filtroSituacao">
                    <option *ngFor="let o of situacaoOpcoes" [ngValue]="o.valor">{{ o.rotulo }}</option>
                  </select>
                </div>
                <div class="form-group ab-filtro-arquivados">
                  <span class="ab-filtro-arquivados__label" id="ab-filtro-arquivados-lbl">Arquivados</span>
                  <div class="ab-filtro-arquivados__wrap" aria-labelledby="ab-filtro-arquivados-lbl">
                    <span class="ab-filtro-arquivados__text">Incluir</span>
                    <label class="cad-switch ab-filtro-arquivados__switch">
                      <input id="ab-filtro-arquivados" type="checkbox" [(ngModel)]="filtroIncluirArquivados"
                        name="abFiltroArquivados" />
                      <span class="cad-switch-trilha" aria-hidden="true"></span>
                    </label>
                  </div>
                </div>
                <button type="button" class="btn-filtrar" (click)="applyFilter()">Filtrar</button>
                <button type="button" class="btn-limpar" (click)="clearFilter()">Limpar</button>
              </div>
            </div>
          </div>

          <p class="ab-ordem-dica" *ngIf="exibirDicaOrdem" role="note">
            <app-icone nome="info" [tamanho]="16" />
            <span>Arraste os banners para definir a ordem de exibição.</span>
          </p>

          <div class="lst-tabela__scroll" [class.is-loading]="loading">
            <table class="lst-grade" *ngIf="itens.length && !erroCarregamento; else lstEmpty">
              <thead>
                <tr>
                  <th scope="col" class="lst-col--icone" *ngIf="podeEditar && exibirControlesOrdenacao"><span class="sr-only">Ordenar</span></th>
                  <th scope="col">Ordem</th>
                  <th scope="col">Miniatura</th>
                  <th scope="col" class="lst-col--conteudo">Título</th>
                  <th scope="col" class="lst-col--situacao">Situação</th>
                  <th scope="col">Início</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody cdkDropList [cdkDropListDisabled]="!podeEditar || salvandoOrdem || !exibirControlesOrdenacao" (cdkDropListDropped)="onDrop($event)">
                <tr *ngFor="let item of itens; trackBy: trackItem" cdkDrag [cdkDragDisabled]="!podeMoverItem(item)">
                  <td class="lst-grade__acoes" *ngIf="podeEditar && exibirControlesOrdenacao">
                    <span class="ab-drag" cdkDragHandle [attr.aria-label]="'Arrastar ' + item.titulo" tabindex="0">
                      <app-icone nome="grip-vertical" [tamanho]="16" aria-hidden="true" />
                    </span>
                  </td>
                  <td class="ab-ordem-cell">
                    <span class="ab-ordem-leitura" aria-hidden="true">{{ rotuloOrdem(item) }}</span>
                    <span class="sr-only">Posição {{ rotuloOrdem(item) }}</span>
                    <span class="ab-ordem-acoes" *ngIf="podeMoverItem(item)">
                      <button type="button" class="lst-acao" title="Subir" [attr.aria-label]="'Subir ' + item.titulo"
                        [disabled]="salvandoOrdem || !podeSubir(item)" (click)="moverOrdem(item, -1)">
                        <app-icone nome="chevron-up" [tamanho]="14" />
                      </button>
                      <button type="button" class="lst-acao" title="Descer" [attr.aria-label]="'Descer ' + item.titulo"
                        [disabled]="salvandoOrdem || !podeDescer(item)" (click)="moverOrdem(item, 1)">
                        <app-icone nome="chevron-down" [tamanho]="14" />
                      </button>
                    </span>
                  </td>
                  <td>
                    <app-app-banner-list-thumb
                      [item]="item"
                      [imagemUrl]="thumbUrl(item)"
                      [alt]="'Miniatura de ' + item.titulo" />
                  </td>
                  <td class="lst-col--conteudo">{{ item.titulo }}</td>
                  <td class="lst-col--situacao">
                    <span class="lst-badge" [ngClass]="classeBadge(item.situacao)">{{ rotuloSituacao(item.situacao) }}</span>
                  </td>
                  <td>{{ item.dataInicio | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" [attr.aria-label]="'Ações — ' + item.titulo">
                      <button *ngIf="podeEditar" type="button" class="lst-acao" title="Editar" (click)="goEdit(item)">
                        <app-icone nome="pencil" [tamanho]="16" />
                      </button>
                      <button *ngIf="podeEditar && podeReativar(item.situacao)" type="button" class="lst-acao lst-acao--reativar" title="Reativar"
                        [attr.aria-label]="'Reativar ' + item.titulo"
                        (click)="solicitarAlteracaoSituacao(item, situacaoDestinoReativar)">
                        <app-icone nome="circle-play" [tamanho]="16" />
                      </button>
                      <button *ngIf="podeEditar && podeDesativarItem(item.situacao)" type="button" class="lst-acao lst-acao--pausar" title="Desativar"
                        [attr.aria-label]="'Desativar ' + item.titulo"
                        (click)="solicitarAlteracaoSituacao(item, situacaoDestinoDesativar)">
                        <app-icone nome="circle-pause" [tamanho]="16" />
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
              <p class="lst-vazio" *ngIf="!loading && !erroCarregamento">Nenhum banner encontrado.</p>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <app-paginacao modo="sge" rotulo="banners" [pagina]="page" [total]="total" [tamanho]="pageSize" (paginaChange)="loadPage($event)" />
          </div>
        </section>
      </div>
      <app-app-banner-situacao-confirm
        [aberto]="confirmarSituacao"
        [tituloBanner]="itemSituacao?.titulo ?? ''"
        [desativar]="situacaoDestino === situacaoInativo"
        [processando]="alterandoSituacao"
        idTitulo="ab-situacao-lista-titulo"
        (cancelar)="cancelarSituacao()"
        (confirmar)="confirmarAlteracaoSituacao()" />
    </div>
  `,
})
export class AppBannerListComponent implements OnInit, OnDestroy {
  readonly permissionKey = 'APPBANNER';
  readonly situacaoOpcoes = APP_BANNER_SITUACAO_OPCOES;
  readonly situacaoInativo = APP_BANNER_SITUACAO.inativo;
  readonly situacaoDestinoReativar = situacaoBannerDestinoReativar();
  readonly situacaoDestinoDesativar = situacaoBannerDestinoDesativar();

  itens: AppBannerListItem[] = [];
  thumbs = new Map<string, string>();
  loading = false;
  erroCarregamento: string | null = null;
  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  total = 0;
  filtrosRecolhidos = false;
  filtroBusca = '';
  filtroSituacao: number | null = null;
  filtroIncluirArquivados = false;
  salvandoOrdem = false;
  confirmarSituacao = false;
  alterandoSituacao = false;
  itemSituacao: AppBannerListItem | null = null;
  situacaoDestino: number | null = null;

  constructor(
    private readonly service: AppBannerService,
    private readonly router: Router,
    private readonly permissions: PermissionService,
    private readonly toast: ToastService,
  ) {}

  ngOnInit(): void {
    agendarPrimeiraCargaLista(() => this.loadPage(1));
  }

  ngOnDestroy(): void {
    this.revogarThumbs();
  }

  get podeIncluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Incluir');
  }

  get podeEditar(): boolean {
    return this.permissions.can(this.permissionKey, 'Alterar');
  }

  get itensOrdenaveis(): AppBannerListItem[] {
    return this.itens.filter(i => i.situacao !== APP_BANNER_SITUACAO.arquivado);
  }

  get exibirControlesOrdenacao(): boolean {
    return this.podeEditar && this.itensOrdenaveis.length >= 2;
  }

  get exibirDicaOrdem(): boolean {
    return this.exibirControlesOrdenacao;
  }

  rotuloSituacao = rotuloSituacaoBanner;
  classeBadge = classeBadgeSituacaoBanner;

  trackItem = (_: number, item: AppBannerListItem) => item.idBanner;

  thumbUrl(item: AppBannerListItem): string | null {
    return this.thumbs.get(this.thumbKey(item)) ?? null;
  }

  applyFilter(): void {
    this.page = 1;
    this.loadPage(1);
  }

  clearFilter(): void {
    this.filtroBusca = '';
    this.filtroSituacao = null;
    this.filtroIncluirArquivados = false;
    this.page = 1;
    this.loadPage(1);
  }

  loadPage(p: number): void {
    this.page = p;
    iniciarCarregamentoLista(this);
    const busca = this.filtroBusca.trim().length >= 3 ? this.filtroBusca.trim() : undefined;
    this.service.listar({
      pagina: this.page,
      tamanhoPagina: this.pageSize,
      busca,
      situacao: this.filtroSituacao,
      incluirArquivados: this.filtroIncluirArquivados,
    }).subscribe({
      next: r => {
        this.itens = [...r.itens];
        this.total = r.total;
        finalizarCarregamentoListaSucesso(this);
        this.revogarThumbs();
        this.carregarThumbs();
      },
      error: e => finalizarCarregamentoListaErro(this, e),
    });
  }

  aplicarTamanhoPagina(novo: number): void {
    const ctx = {
      pagina: this.page,
      total: this.total,
      tamanhoPagina: this.pageSize,
      itens: this.itens,
      carregar: () => this.loadPage(this.page),
    };
    ajustarTamanhoPaginaLista(ctx, novo);
    this.page = ctx.pagina;
    this.pageSize = ctx.tamanhoPagina;
  }

  goNovo(): void {
    this.router.navigate(['/app-banner', 'novo']);
  }

  goEdit(item: AppBannerListItem): void {
    this.router.navigate(['/app-banner', item.idBanner]);
  }

  podeDesativarItem = podeDesativarBanner;
  podeReativar = podeReativarBanner;

  solicitarAlteracaoSituacao(item: AppBannerListItem, situacao: number): void {
    this.itemSituacao = item;
    this.situacaoDestino = situacao;
    this.confirmarSituacao = true;
  }

  cancelarSituacao(): void {
    if (this.alterandoSituacao) return;
    this.confirmarSituacao = false;
    this.itemSituacao = null;
    this.situacaoDestino = null;
  }

  confirmarAlteracaoSituacao(): void {
    const item = this.itemSituacao;
    const situacao = this.situacaoDestino;
    if (!item || situacao == null || this.alterandoSituacao) return;
    this.alterandoSituacao = true;
    this.service.definirSituacao(item.idBanner, situacao).subscribe({
      next: () => {
        this.alterandoSituacao = false;
        this.confirmarSituacao = false;
        this.itemSituacao = null;
        this.situacaoDestino = null;
        this.toast.showSuccess('Situação atualizada.');
        this.loadPage(this.page);
      },
      error: (e: unknown) => {
        this.alterandoSituacao = false;
        const msg =
          (typeof (e as { error?: unknown })?.error === 'string' ? (e as { error: string }).error : null)
          ?? (e as { error?: { message?: string } })?.error?.message
          ?? (e as { message?: string })?.message
          ?? 'Não foi possível alterar a situação.';
        this.toast.showError(msg);
      },
    });
  }

  rotuloOrdem(item: AppBannerListItem): string {
    return String(item.ordemPrioridade).padStart(2, '0');
  }

  podeMoverItem(item: AppBannerListItem): boolean {
    return this.exibirControlesOrdenacao && item.situacao !== APP_BANNER_SITUACAO.arquivado;
  }

  podeSubir(item: AppBannerListItem): boolean {
    if (!this.podeMoverItem(item)) return false;
    const min = Math.min(...this.itensOrdenaveis.map(i => i.ordemPrioridade));
    return item.ordemPrioridade > min;
  }

  podeDescer(item: AppBannerListItem): boolean {
    if (!this.podeMoverItem(item)) return false;
    const max = Math.max(...this.itensOrdenaveis.map(i => i.ordemPrioridade));
    return item.ordemPrioridade < max;
  }

  moverOrdem(item: AppBannerListItem, direcao: -1 | 1): void {
    if (!this.podeMoverItem(item) || this.salvandoOrdem) return;
    this.salvandoOrdem = true;
    this.service.moverOrdem(item.idBanner, direcao).subscribe({
      next: () => {
        this.salvandoOrdem = false;
        this.toast.showSuccess('Ordem atualizada.');
        this.loadPage(this.page);
      },
      error: () => {
        this.salvandoOrdem = false;
        this.toast.showError('Falha ao salvar a ordem.');
        this.loadPage(this.page);
      },
    });
  }

  onDrop(event: CdkDragDrop<AppBannerListItem[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    moveItemInArray(this.itens, event.previousIndex, event.currentIndex);
    this.reindexarOrdemEPersistir();
  }

  private reindexarOrdemEPersistir(): void {
    const ordenaveis = this.itensOrdenaveis;
    if (ordenaveis.length < 2) return;
    const baseOrdem = Math.min(...ordenaveis.map(i => i.ordemPrioridade));
    let offset = 0;
    for (const item of this.itens) {
      if (item.situacao === APP_BANNER_SITUACAO.arquivado) continue;
      item.ordemPrioridade = baseOrdem + offset;
      offset++;
    }
    this.persistirOrdem();
  }

  private persistirOrdem(): void {
    if (!this.podeEditar) return;
    this.salvandoOrdem = true;
    const payload = this.itens.map(i => ({ idBanner: i.idBanner, ordemPrioridade: i.ordemPrioridade }));
    this.service.ordenar(payload).subscribe({
      next: () => {
        this.salvandoOrdem = false;
        this.toast.showSuccess('Ordem atualizada.');
        this.loadPage(this.page);
      },
      error: () => {
        this.salvandoOrdem = false;
        this.toast.showError('Falha ao salvar a ordem.');
        this.loadPage(this.page);
      },
    });
  }

  private tipoThumb(item: AppBannerListItem): 'lateral' | 'arte-completa' {
    return item.formato === APP_BANNER_FORMATO.arteCompleta ? 'arte-completa' : 'lateral';
  }

  private temThumb(item: AppBannerListItem): boolean {
    return item.formato === APP_BANNER_FORMATO.arteCompleta ? item.temArteCompleta : item.temImagemLateral;
  }

  private thumbKey(item: AppBannerListItem): string {
    return `${item.idBanner}-${item.versaoConteudo}-${this.tipoThumb(item)}`;
  }

  private carregarThumbs(): void {
    for (const item of this.itens) {
      if (!this.temThumb(item)) continue;
      const key = this.thumbKey(item);
      if (this.thumbs.has(key)) continue;
      this.service.baixarImagem(item.idBanner, this.tipoThumb(item), item.versaoConteudo).subscribe({
        next: blob => {
          if (!blob.size) return;
          this.thumbs.set(key, URL.createObjectURL(blob));
        },
        error: () => { /* sem miniatura */ },
      });
    }
  }

  private revogarThumbs(): void {
    for (const url of this.thumbs.values()) URL.revokeObjectURL(url);
    this.thumbs.clear();
  }
}