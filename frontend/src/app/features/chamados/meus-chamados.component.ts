import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListaSgeViewport } from '../../shared/lista-sge/lista-sge-viewport.directive';
import { Paginacao } from '../../shared/paginacao';
import { TAMANHO_PAGINA_LISTA_PADRAO, ajustarTamanhoPaginaLista, agendarPrimeiraCargaLista } from '../../shared/lista-sge/lista-sge-pagina.util';
import {
  iniciarCarregamentoLista,
  finalizarCarregamentoListaSucesso,
  finalizarCarregamentoListaErro,
} from '../../shared/lista-sge/lista-sge-erro.util';
import { ChamadosMoradorService } from './chamados-morador.service';
import { ChamadoResumo } from './chamado.model';
import { classeBadgeSituacaoChamado, rotuloSituacaoChamado } from './chamado.constants';
import { AuthService, MinhaUnidadeItem } from '../../core/services/auth.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { LIST_CARD_HUG_LAYOUT_STYLES } from '../../shared/list-card-hug-layout.styles';
import { CHAMADO_SITUACAO_BADGE_STYLES } from './chamado-situacao-badge.styles';
import { PagedResult } from '../../core/models/paged-result';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';

type AbaChamado = 'meus' | 'publicos' | 'acompanhando';

@Component({
  selector: 'app-meus-chamados',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ListaSgeViewport, Paginacao, ComboboxCustomizadaComponent, ApiUtcDatePipe],
  template: `
    <div
      class="content-wrapper lst-wrapper"
      lstSgeViewport
      [tamanhoPagina]="pageSize"
      (tamanhoPaginaChange)="aplicarTamanhoPagina($event)"
      [totalItens]="totalCount"
      [itensNaPagina]="itens.length"
      [filtrosRecolhidos]="true">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Meus chamados</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Meus chamados</h1>
              <p class="lst-subtitulo">Solicitações da sua unidade e chamados públicos</p>
            </div>
            <button type="button" class="btn-novo" (click)="goNovo()">Novo chamado</button>
          </div>
          <div class="cad-abas ch-meus-abas" role="tablist" aria-label="Escopos de chamados">
            <button type="button" role="tab" class="cad-aba" [class.cad-aba--ativa]="aba === 'meus'" [attr.aria-selected]="aba === 'meus'" (click)="trocarAba('meus')">Meus</button>
            <button type="button" role="tab" class="cad-aba" [class.cad-aba--ativa]="aba === 'publicos'" [attr.aria-selected]="aba === 'publicos'" (click)="trocarAba('publicos')">Públicos</button>
            <button type="button" role="tab" class="cad-aba" [class.cad-aba--ativa]="aba === 'acompanhando'" [attr.aria-selected]="aba === 'acompanhando'" (click)="trocarAba('acompanhando')">Acompanhando</button>
          </div>
          <div class="ch-meus-toolbar" [class.ch-meus-toolbar--ativa]="mostrarFiltroUnidade">
            <div class="form-group ch-meus-vinculo" *ngIf="mostrarFiltroUnidade">
              <label for="vinculo-publicos">Unidade</label>
              <app-combobox-customizada
                inputId="vinculo-publicos"
                [options]="opcoesVinculo"
                [(value)]="idVinculo"
                (valueChange)="loadPage(1)"
                [allowClear]="false"
                ariaLabel="Unidade" />
            </div>
          </div>
        </header>
        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div
            class="lst-tabela__scroll"
            [class.is-loading]="loading"
            [class.ch-meus-scroll--carregando]="loading">
            <div *ngIf="loading" class="ch-meus-loading" role="status" aria-live="polite">
              <span class="ch-meus-loading__spinner" aria-hidden="true"></span>
              <span>Carregando...</span>
            </div>
            <table class="lst-grade" *ngIf="itens.length && !erroCarregamento">
              <thead>
                <tr>
                  <th scope="col">Protocolo</th>
                  <th scope="col" class="lst-col--conteudo">Assunto</th>
                  <th scope="col">Categoria</th>
                  <th scope="col">Atualização</th>
                  <th scope="col" class="lst-col--situacao">Situação</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of itens" class="row-click" (dblclick)="goDetalhe(item, $event)">
                  <td>{{ item.protocolo }}</td>
                  <td class="lst-col--conteudo">
                    <span class="chamados-list__celula-truncada" [title]="item.assunto">{{ item.assunto }}</span>
                    <span
                      *ngIf="aba === 'acompanhando' && !item.ehAutor"
                      class="ch-meus-terceiro"
                      title="Chamado de outro morador">
                      <app-icone nome="users" [tamanho]="14" />
                      Chamado de outro morador
                    </span>
                  </td>
                  <td>
                    <span class="chamados-list__celula-truncada" [title]="item.categoriaNome || ''">{{ item.categoriaNome }}</span>
                  </td>
                  <td>{{ item.dataHoraUltimaMovimentacao | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td class="lst-col--situacao">
                    <div class="ch-sit-col">
                      <span class="lst-badge" [ngClass]="classeSituacao(item.situacao)">{{ rotuloSituacao(item.situacao) }}</span>
                      <span *ngIf="item.reaberturaPendente" class="ch-sit-complemento">Reabertura pendente</span>
                    </div>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" aria-label="Ações">
                      <button
                        type="button"
                        class="lst-acao lst-acao--editar"
                        title="Detalhes"
                        aria-label="Detalhes"
                        [disabled]="idChamadoNavegando === item.idChamado"
                        (click)="goDetalhe(item, $event)"
                        (dblclick)="$event.stopPropagation()">
                        <app-icone nome="eye" [tamanho]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="lst-vazio" *ngIf="!loading && !erroCarregamento && !itens.length">Nenhum chamado nesta aba.</p>
            <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" *ngIf="!loading && erroCarregamento" role="alert">
              <p class="lst-vazio__titulo">Não foi possível carregar</p>
              <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
            </div>
          </div>
          <div class="lst-rodape">
            <app-paginacao
              modo="sge"
              rotulo="chamados"
              [pagina]="page"
              [total]="totalCount"
              [tamanho]="pageSize"
              (paginaChange)="loadPage($event)" />
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [
    LIST_CARD_HUG_LAYOUT_STYLES,
    CHAMADO_SITUACAO_BADGE_STYLES,
    `
      .ch-meus-abas {
        margin-top: 12px;
      }

      /* Reserva estável sob as abas: evita salto do card ao mostrar/ocultar Unidade. */
      .ch-meus-toolbar {
        display: grid;
        grid-template-rows: 0fr;
        margin-top: 0;
        transition: none;
      }

      .ch-meus-toolbar--ativa {
        grid-template-rows: 1fr;
        margin-top: 12px;
      }

      .ch-meus-toolbar > .ch-meus-vinculo {
        overflow: hidden;
        min-width: 0;
        max-width: min(22rem, 100%);
        margin: 0;
      }

      .chamados-list__celula-truncada {
        display: block;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ch-meus-terceiro {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin-top: 4px;
        font-size: 12px;
        font-weight: 500;
        color: var(--cad-primary, #0e7490);
        line-height: 1.3;
      }

      .ch-meus-scroll--carregando {
        position: relative;
        min-height: 10rem;
      }

      .ch-meus-loading {
        position: absolute;
        inset: 0;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        background: rgba(255, 255, 255, 0.62);
        color: #334155;
        font-size: 13px;
        font-weight: 600;
        pointer-events: none;
      }

      .ch-meus-loading__spinner {
        width: 28px;
        height: 28px;
        border: 3px solid #e2e8f0;
        border-top-color: var(--cad-primary, #0e7490);
        border-radius: 50%;
        animation: ch-meus-spin 0.75s linear infinite;
      }

      @keyframes ch-meus-spin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class MeusChamadosComponent implements OnInit {
  aba: AbaChamado = 'meus';
  itens: ChamadoResumo[] = [];
  /** True desde o mount até a 1.ª resposta — evita “lista vazia” prematura. */
  loading = true;
  erroCarregamento: string | null = null;
  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  totalCount = 0;
  idVinculo?: number;
  opcoesVinculo: ComboboxOption[] = [];
  idChamadoNavegando?: number;
  private cargaSeq = 0;
  readonly rotuloSituacao = rotuloSituacaoChamado;
  readonly classeSituacao = classeBadgeSituacaoChamado;

  get mostrarFiltroUnidade(): boolean {
    return this.aba === 'publicos' && this.opcoesVinculo.length > 1;
  }

  constructor(
    private morador: ChamadosMoradorService,
    private auth: AuthService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.auth.listarMinhasUnidades().subscribe({
      next: unidades => this.prepararVinculos(unidades),
      error: () => agendarPrimeiraCargaLista(() => this.loadPage(1)),
    });
  }

  private prepararVinculos(unidades: MinhaUnidadeItem[]): void {
    this.opcoesVinculo = unidades
      .filter(u => u.idVinculo != null && u.idVinculo > 0)
      .map(u => ({ value: u.idVinculo!, label: u.descricao || `Unidade ${u.idUnidade}` }));
    this.idVinculo = this.opcoesVinculo[0]?.value as number | undefined;
    agendarPrimeiraCargaLista(() => this.loadPage(1));
  }

  trocarAba(aba: AbaChamado): void {
    if (this.aba === aba) return;
    this.aba = aba;
    this.page = 1;
    this.loadPage(1);
  }

  loadPage(p: number): void {
    this.page = p;
    const seq = ++this.cargaSeq;
    iniciarCarregamentoLista(this);
    let req;
    if (this.aba === 'meus') req = this.morador.listarMeus(this.page, this.pageSize);
    else if (this.aba === 'acompanhando') req = this.morador.listarAcompanhando(this.page, this.pageSize);
    else {
      const v = this.idVinculo;
      if (!v) {
        if (seq !== this.cargaSeq) return;
        this.itens = [];
        this.totalCount = 0;
        finalizarCarregamentoListaSucesso(this);
        return;
      }
      req = this.morador.listarPublicos(v, this.page, this.pageSize);
    }
    req.subscribe({
      next: (r: PagedResult<ChamadoResumo>) => {
        if (seq !== this.cargaSeq) return;
        this.itens = r.items ?? [];
        this.totalCount = r.totalCount ?? 0;
        finalizarCarregamentoListaSucesso(this);
      },
      error: e => {
        if (seq !== this.cargaSeq) return;
        finalizarCarregamentoListaErro(this, e);
      },
    });
  }

  aplicarTamanhoPagina(novo: number): void {
    const ctx = {
      pagina: this.page,
      total: this.totalCount,
      tamanhoPagina: this.pageSize,
      itens: this.itens,
      carregar: () => this.loadPage(this.page),
    };
    ajustarTamanhoPaginaLista(ctx, novo);
    this.page = ctx.pagina;
    this.pageSize = ctx.tamanhoPagina;
  }

  goNovo(): void {
    this.router.navigate(['/meus-chamados', 'novo']);
  }

  goDetalhe(item: ChamadoResumo, event?: Event): void {
    event?.stopPropagation();
    const id = item.idChamado;
    if (id == null || this.idChamadoNavegando === id) return;
    this.idChamadoNavegando = id;
    void this.router.navigate(['/meus-chamados', id]).finally(() => {
      if (this.idChamadoNavegando === id) this.idChamadoNavegando = undefined;
    });
  }
}
