import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { LIST_CARD_HUG_LAYOUT_STYLES } from '../../shared/list-card-hug-layout.styles';
import { ListaSgeViewport } from '../../shared/lista-sge/lista-sge-viewport.directive';
import { Paginacao } from '../../shared/paginacao';
import { TAMANHO_PAGINA_LISTA_PADRAO, agendarPrimeiraCargaLista } from '../../shared/lista-sge/lista-sge-pagina.util';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { MoradorEncomendaService } from './morador-encomenda.service';
import { SITUACAO_AUTORIZACAO, TIPO_AUTORIZACAO } from '../guardaencomenda/encomenda.constants';
import {
  agruparAutorizacoesMorador,
  AutorizacaoLinhaLista,
  contarIndicadoresAutorizacao,
  filtrarLinhasAutorizacao,
  FiltroSituacaoAutorizacaoLista,
  FiltroTipoAutorizacaoLista,
} from '../guardaencomenda/autorizacao-grupo.util';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { EncomendaAutorizacaoRetirada } from '../guardaencomenda/guardaencomenda.model';

@Component({
  selector: 'app-morador-encomenda-autorizacoes-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListaSgeViewport,
    Paginacao,
    ComboboxCustomizadaComponent,
    AnexarAoBodyDirective,
  ],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport
      [tamanhoPagina]="pageSize"
      [totalItens]="totalFiltrado"
      [itensNaPagina]="itensPagina.length"
      [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/minhas-encomendas">Minhas encomendas</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Autorizações de retirada</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Autorizações de retirada</h1>
              <p class="lst-subtitulo">Gerencie quem pode retirar suas encomendas na portaria</p>
            </div>
            <button type="button" class="btn-novo" (click)="goNovo()">Nova autorização</button>
          </div>
          <div class="ge-enc-cards ge-enc-cards--tres" role="group" aria-label="Indicadores de autorizações">
            <div class="ge-enc-card ge-enc-card--ativa">
              <div class="ge-enc-card__topo">
                <app-icone class="ge-enc-card__icone" nome="shield-check" [tamanho]="16" />
                <span class="ge-enc-card__titulo">Ativas</span>
              </div>
              <span class="ge-enc-card__valor">{{ indicadores.ativas }}</span>
              <span class="ge-enc-card__sub">Autorizações vigentes</span>
            </div>
            <div class="ge-enc-card ge-enc-card--pontual">
              <div class="ge-enc-card__topo">
                <app-icone class="ge-enc-card__icone" nome="user-check" [tamanho]="16" />
                <span class="ge-enc-card__titulo">Pontuais</span>
              </div>
              <span class="ge-enc-card__valor">{{ indicadores.pontuaisAtivas }}</span>
              <span class="ge-enc-card__sub">Retiradas específicas</span>
            </div>
            <div class="ge-enc-card ge-enc-card--permanente">
              <div class="ge-enc-card__topo">
                <app-icone class="ge-enc-card__icone" nome="repeat" [tamanho]="16" />
                <span class="ge-enc-card__titulo">Permanentes</span>
              </div>
              <span class="ge-enc-card__valor">{{ indicadores.permanentesAtivas }}</span>
              <span class="ge-enc-card__sub">Até revogação ou término</span>
            </div>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos"
              [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-autorizacoes">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-autorizacoes" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade">
                <div class="form-group">
                  <label for="filtro-nome-auth">Autorizado</label>
                  <input id="filtro-nome-auth" type="search" [(ngModel)]="filtroBusca" (keyup.enter)="aplicarFiltros()"
                    placeholder="Nome do autorizado" />
                </div>
                <div class="form-group">
                  <label for="filtro-tipo-auth">Tipo</label>
                  <app-combobox-customizada inputId="filtro-tipo-auth" [options]="fkTipo" [(value)]="filtroTipo" ariaLabel="Tipo" />
                </div>
                <div class="form-group">
                  <label for="filtro-sit-auth">Situação</label>
                  <app-combobox-customizada inputId="filtro-sit-auth" [options]="fkSituacao" [(value)]="filtroSituacao" ariaLabel="Situação" />
                </div>
              </div>
              <div class="lst-filtros__acoes">
                <button type="button" class="btn-filtrar" (click)="aplicarFiltros()">Filtrar</button>
                <button type="button" class="btn-limpar" (click)="limparFiltros()">Limpar</button>
              </div>
            </div>
          </div>

          <div class="lst-tabela__scroll" [class.is-loading]="loading">
            <table class="lst-grade" *ngIf="itensPagina.length && !erroCarregamento; else lstEmpty">
              <thead>
                <tr>
                  <th scope="col">Autorizado</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Encomendas</th>
                  <th scope="col">Validade</th>
                  <th scope="col" class="lst-col--situacao">Situação</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of itensPagina" class="row-click" (dblclick)="ver(item)">
                  <td>{{ item.nomeTerceiro }}</td>
                  <td><span class="lst-badge lst-badge--neutro">{{ item.rotuloTipo }}</span></td>
                  <td>{{ item.rotuloEncomendas }}</td>
                  <td>{{ item.rotuloValidade }}</td>
                  <td class="lst-col--situacao">
                    <span class="lst-badge"
                      [class.lst-badge--sucesso]="item.situacaoBadge === 'sucesso'"
                      [class.lst-badge--perigo]="item.situacaoBadge === 'perigo'">
                      {{ item.situacaoExibicao }}
                    </span>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" [attr.aria-label]="'Ações para ' + item.nomeTerceiro">
                      <button type="button" class="lst-acao" title="Visualizar" aria-label="Visualizar" (click)="ver(item); $event.stopPropagation()">
                        <app-icone nome="eye" [tamanho]="16" />
                      </button>
                      <button *ngIf="item.podeEditar" type="button" class="lst-acao lst-acao--editar" title="Editar" aria-label="Editar"
                        (click)="editar(item); $event.stopPropagation()">
                        <app-icone nome="pencil" [tamanho]="16" />
                      </button>
                      <button *ngIf="item.podeRevogar" type="button" class="lst-acao lst-acao--excluir" title="Revogar" aria-label="Revogar"
                        (click)="revogar(item); $event.stopPropagation()">
                        <app-icone nome="undo-2" [tamanho]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <ng-template #lstEmpty>
              <p class="lst-vazio" *ngIf="loading">Carregando...</p>
              <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" *ngIf="!loading && erroCarregamento" role="alert">
                <app-icone nome="alert" [tamanho]="28" />
                <p class="lst-vazio__titulo">Falha ao carregar</p>
                <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
              </div>
              <p class="lst-vazio" *ngIf="!loading && !erroCarregamento">Nenhuma autorização encontrada.</p>
            </ng-template>
          </div>
          <div class="lst-rodape" *ngIf="totalFiltrado > 0">
            <app-paginacao modo="sge" rotulo="autorizações" [pagina]="page" [total]="totalFiltrado"
              [tamanho]="pageSize" (paginaChange)="irPagina($event)" />
          </div>
        </section>
      </div>
    </div>

    <div
      class="confirm-overlay"
      appAnexarAoBody
      *ngIf="modalRevogarAberto"
      role="presentation"
      (click)="cancelarRevogar()"
      (keydown.escape)="cancelarRevogar()">
      <div
        class="confirm-modal modal-sge-form me-auth-revogar-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="me-auth-revogar-titulo"
        aria-describedby="me-auth-revogar-ident me-auth-revogar-aviso"
        (click)="$event.stopPropagation()">
        <header class="captura-modal__topo me-auth-revogar-modal__topo">
          <div class="me-auth-revogar-modal__titulo-grupo">
            <span class="me-auth-revogar-modal__titulo-icone" aria-hidden="true">
              <app-icone nome="undo-2" [tamanho]="20" />
            </span>
            <div class="me-auth-revogar-modal__titulo-texto">
              <h2 id="me-auth-revogar-titulo">Revogar autorização</h2>
              <p class="me-auth-revogar-modal__subtitulo">Confirme a revogação da autorização de retirada</p>
            </div>
          </div>
          <button
            type="button"
            class="btn-ghost btn-icon btn-icon--sm"
            aria-label="Fechar"
            [disabled]="revogando"
            (click)="cancelarRevogar()">
            <app-icone nome="x" [tamanho]="16" />
          </button>
        </header>

        <div class="modal-sge-form__corpo me-auth-revogar-modal__corpo">
          <div id="me-auth-revogar-ident" class="me-auth-revogar-modal__ident">
            <app-icone class="me-auth-revogar-modal__ident-ico" nome="user" [tamanho]="18" aria-hidden="true" />
            <div class="me-auth-revogar-modal__ident-corpo">
              <span class="me-auth-revogar-modal__ident-label">Autorizado(a)</span>
              <div class="me-auth-revogar-modal__ident-linha">
                <strong class="me-auth-revogar-modal__nome">{{ itemRevogar?.nomeTerceiro }}</strong>
                <span class="lst-badge lst-badge--neutro">{{ itemRevogar?.rotuloTipo }}</span>
                <span
                  class="lst-badge"
                  [class.lst-badge--sucesso]="itemRevogar?.situacaoBadge === 'sucesso'"
                  [class.lst-badge--perigo]="itemRevogar?.situacaoBadge === 'perigo'">
                  {{ itemRevogar?.situacaoExibicao }}
                </span>
              </div>
            </div>
          </div>

          <div id="me-auth-revogar-aviso" class="me-auth-revogar-modal__aviso" role="note">
            <app-icone nome="alert" [tamanho]="16" aria-hidden="true" />
            <p>Esta ação impedirá novas retiradas por meio desta autorização.</p>
          </div>

          <p class="msg-erro" *ngIf="erroRevogar" role="alert">{{ erroRevogar }}</p>
        </div>

        <footer class="modal-sge-form__rodape captura-acoes me-auth-revogar-modal__rodape">
          <button
            type="button"
            class="btn-cancelar-modal"
            [disabled]="revogando"
            (click)="cancelarRevogar()">Cancelar</button>
          <button
            type="button"
            class="btn-danger"
            [class.is-loading]="revogando"
            [attr.aria-busy]="revogando || null"
            [disabled]="revogando"
            (click)="confirmarRevogar()">
            <app-icone *ngIf="!revogando" nome="undo-2" [tamanho]="16" />
            {{ revogando ? 'Revogando...' : 'Revogar autorização' }}
          </button>
        </footer>
      </div>
    </div>
  `,
  styles: [LIST_CARD_HUG_LAYOUT_STYLES, `
  @media (min-width: 721px) {
    .ge-enc-cards--tres .ge-enc-card {
      flex: 1 1 0;
      min-width: 0;
      max-width: none;
    }
  }
  .lst-badge--neutro { background: #f1f5f9; color: #475569; }
  .me-auth-revogar-modal.confirm-modal.modal-sge-form {
    width: min(570px, 94vw);
    max-width: min(570px, 94vw);
  }
  .me-auth-revogar-modal__topo { align-items: flex-start; }
  .me-auth-revogar-modal__titulo-grupo {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
    flex: 1 1 auto;
  }
  .me-auth-revogar-modal__titulo-icone {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 8px;
    background: #fef2f2;
    color: #dc2626;
  }
  .me-auth-revogar-modal__titulo-texto { min-width: 0; }
  .me-auth-revogar-modal__titulo-texto h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
    color: #0f172a;
  }
  .me-auth-revogar-modal__subtitulo {
    margin: 4px 0 0;
    font-size: 12.5px;
    line-height: 1.4;
    color: var(--cad-muted, #64748b);
  }
  .me-auth-revogar-modal__corpo { gap: 14px; padding: 16px 20px; }
  .me-auth-revogar-modal__ident {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 12px 14px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
  }
  .me-auth-revogar-modal__ident-ico {
    flex-shrink: 0;
    margin-top: 2px;
    color: #64748b;
  }
  .me-auth-revogar-modal__ident-corpo {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    flex: 1 1 auto;
  }
  .me-auth-revogar-modal__ident-label {
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
  }
  .me-auth-revogar-modal__ident-linha {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    row-gap: 6px;
  }
  .me-auth-revogar-modal__nome {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .me-auth-revogar-modal__aviso {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: var(--cad-campo-raio, 6px);
    background: #fef2f2;
    color: #991b1b;
    font-size: 13px;
    line-height: 1.45;
  }
  .me-auth-revogar-modal__aviso p { margin: 0; }
  .me-auth-revogar-modal__aviso app-icone { flex-shrink: 0; color: #dc2626; margin-top: 1px; }
  .me-auth-revogar-modal .msg-erro { margin: 0; }
  .me-auth-revogar-modal__rodape .btn-danger {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  @media (max-width: 520px) {
    .me-auth-revogar-modal__rodape {
      flex-direction: column-reverse;
      align-items: stretch;
    }
    .me-auth-revogar-modal__rodape .btn-danger,
    .me-auth-revogar-modal__rodape .btn-cancelar-modal {
      width: 100%;
      justify-content: center;
    }
  }
  `],
})
export class MoradorEncomendaAutorizacoesListComponent implements OnInit {
  linhas: AutorizacaoLinhaLista[] = [];
  linhasFiltradas: AutorizacaoLinhaLista[] = [];
  itensPagina: AutorizacaoLinhaLista[] = [];
  indicadores = { ativas: 0, pontuaisAtivas: 0, permanentesAtivas: 0 };
  loading = false;
  erroCarregamento: string | null = null;
  filtrosRecolhidos = false;
  filtroBusca = '';
  filtroTipo: FiltroTipoAutorizacaoLista | null = 'todos';
  filtroSituacao: FiltroSituacaoAutorizacaoLista | null = 'ativas';
  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  idPessoaAtual?: number;
  modalRevogarAberto = false;
  itemRevogar: AutorizacaoLinhaLista | null = null;
  registrosRevogar: EncomendaAutorizacaoRetirada[] = [];
  revogando = false;
  erroRevogar: string | null = null;

  readonly fkTipo: ComboboxOption[] = [
    { value: 'todos', label: 'Todos' },
    { value: 'pontual', label: 'Pontual' },
    { value: 'permanente', label: 'Permanente' },
  ];
  readonly fkSituacao: ComboboxOption[] = [
    { value: 'ativas', label: 'Ativas' },
    { value: 'revogadas', label: 'Revogadas' },
    { value: 'expiradas', label: 'Expiradas' },
    { value: 'todas', label: 'Todas' },
  ];

  get totalFiltrado(): number {
    return this.linhasFiltradas.length;
  }

  constructor(
    private readonly service: MoradorEncomendaService,
    private readonly router: Router,
    private readonly auth: AuthService,
    private readonly toast: ToastService,
  ) {}

  ngOnInit(): void {
    this.idPessoaAtual = this.auth.idPessoa;
    agendarPrimeiraCargaLista(() => this.carregar());
  }

  carregar(): void {
    this.loading = true;
    this.erroCarregamento = null;
    this.service.listarAutorizacoes().subscribe({
      next: brutos => {
        this.linhas = agruparAutorizacoesMorador(brutos, this.idPessoaAtual);
        this.indicadores = contarIndicadoresAutorizacao(this.linhas);
        this.aplicarFiltrosInterno(false);
        this.loading = false;
      },
      error: e => {
        this.loading = false;
        this.erroCarregamento = mensagemErroHttp(e);
        this.toast.showError(this.erroCarregamento);
      },
    });
  }

  aplicarFiltros(): void {
    this.page = 1;
    this.aplicarFiltrosInterno(true);
  }

  limparFiltros(): void {
    this.filtroBusca = '';
    this.filtroTipo = 'todos';
    this.filtroSituacao = 'ativas';
    this.page = 1;
    this.aplicarFiltrosInterno(true);
  }

  private aplicarFiltrosInterno(_toast: boolean): void {
    const tipo = (this.filtroTipo ?? 'todos') as FiltroTipoAutorizacaoLista;
    const sit = (this.filtroSituacao ?? 'ativas') as FiltroSituacaoAutorizacaoLista;
    this.linhasFiltradas = filtrarLinhasAutorizacao(this.linhas, this.filtroBusca, tipo, sit);
    this.atualizarPagina();
  }

  irPagina(p: number): void {
    this.page = p;
    this.atualizarPagina();
  }

  private atualizarPagina(): void {
    const start = (this.page - 1) * this.pageSize;
    this.itensPagina = this.linhasFiltradas.slice(start, start + this.pageSize);
  }

  goNovo(): void {
    void this.router.navigate(['/minhas-encomendas/autorizacoes/nova']);
  }

  ver(item: AutorizacaoLinhaLista): void {
    void this.router.navigate(['/minhas-encomendas/autorizacoes', item.idReferencia]);
  }

  editar(item: AutorizacaoLinhaLista): void {
    void this.router.navigate(['/minhas-encomendas/autorizacoes', item.idReferencia, 'editar']);
  }

  revogar(item: AutorizacaoLinhaLista): void {
    const ativas = item.registros.filter(r => r.situacao === SITUACAO_AUTORIZACAO.ativa && r.idAutorizacaoRetirada);
    if (!ativas.length) return;
    this.itemRevogar = item;
    this.registrosRevogar = ativas;
    this.erroRevogar = null;
    this.modalRevogarAberto = true;
  }

  cancelarRevogar(): void {
    if (this.revogando) return;
    this.modalRevogarAberto = false;
    this.itemRevogar = null;
    this.registrosRevogar = [];
    this.erroRevogar = null;
  }

  confirmarRevogar(): void {
    const ativas = this.registrosRevogar;
    if (this.revogando || !ativas.length) return;

    this.revogando = true;
    this.erroRevogar = null;

    let pendentes = ativas.length;
    let erros = 0;
    let ultimoErro = '';

    const finalizar = (): void => {
      if (pendentes > 0) return;
      this.revogando = false;
      this.carregar();
      if (erros === 0) {
        this.toast.showSuccess('Autorização revogada.');
        this.cancelarRevogar();
      } else {
        this.erroRevogar = ultimoErro || 'Não foi possível revogar a autorização.';
        this.toast.showError(this.erroRevogar);
      }
    };

    for (const r of ativas) {
      this.service.revogarAutorizacao(r.idAutorizacaoRetirada!).subscribe({
        next: () => {
          pendentes--;
          finalizar();
        },
        error: e => {
          erros++;
          ultimoErro = mensagemErroHttp(e);
          pendentes--;
          finalizar();
        },
      });
    }
  }
}