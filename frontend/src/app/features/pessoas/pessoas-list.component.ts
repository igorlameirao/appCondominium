import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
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
import { PermissionService } from '../../core/services/permission.service';
import { PessoaConsultaService, PessoaListagemItem } from '../../core/services/pessoa-consulta.service';
import { PagedResult } from '../../core/models/paged-result';
import {
  CHAVES_PERMISSAO_COLABORADOR,
  CHAVES_PERMISSAO_GESTOR,
  CHAVES_PERMISSAO_OCUPANTE,
  PessoaContextoConfig,
  ehContextoColaborador,
  ehContextoGestor,
  ehContextoOcupante,
  pessoaContextoPorId,
  rotuloTipoColaborador,
  rotuloTipoGestor,
  rotuloTipoOcupacao,
} from './pessoa-contexto.config';

@Component({
  selector: 'app-pessoas-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Icone, ListaSgeViewport, Paginacao, LstAcoesFiltroComponent, LstIndicadorCarregamentoComponent],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page lst-page--pessoas">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ contexto.tituloLista }}</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">{{ contexto.tituloLista }}</h1>
              <p class="lst-subtitulo">{{ contexto.subtituloLista }}</p>
            </div>
            <div class="lst-cabecalho__acoes" *ngIf="podeIncluir">
              <button type="button" class="btn-novo" (click)="novo()">Novo</button>
            </div>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-pessoas">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo" id="lst-filtros-pessoas" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade">
                <div class="form-group">
                  <label for="pessoas-filtro-texto">Nome, CPF ou CNPJ</label>
                  <input id="pessoas-filtro-texto" type="search" [(ngModel)]="filterText" (keyup.enter)="applyFilter()" placeholder="Mín. 3 caracteres" />
                </div>
                <div class="form-group" *ngIf="mostraFiltroTipo">
                  <label for="pessoas-filtro-tipo">Tipo</label>
                  <select id="pessoas-filtro-tipo" [(ngModel)]="filtroTipo" (change)="applyFilter()">
                    <option value="">Todos</option>
                    <option value="PF">Pessoa física</option>
                    <option value="PJ">Pessoa jurídica</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="pessoas-filtro-situacao">Situação</label>
                  <select id="pessoas-filtro-situacao" [(ngModel)]="filtroSituacao" (change)="applyFilter()">
                    <option value="">Todas</option>
                    <option value="ativo">Com vínculo ativo</option>
                    <option value="encerrado">Somente histórico</option>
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
            <app-lst-indicador-carregamento
              *ngIf="indicadorSobreGrade"
              modo="sobreposicao"
              [visivel]="loading"
              [mensagem]="mensagemAreaCarregamento" />
            <table class="lst-grade">
              <thead>
                <tr>
                  <th scope="col" *ngIf="mostraFiltroTipo">Tipo</th>
                  <th scope="col" class="lst-col--conteudo">Nome</th>
                  <th scope="col">CPF/CNPJ</th>
                  <th scope="col" *ngIf="mostraColunaPapel">Papel</th>
                  <th scope="col" *ngIf="mostraColunaTipoColaborador || mostraColunaTipoGestor">Tipo</th>
                  <th scope="col" *ngIf="mostraColunaOcupante">Tipo</th>
                  <th scope="col" *ngIf="mostraColunaOcupante">Morador</th>
                  <th scope="col" *ngIf="contexto.escopoPapel === 'unidade'">Unidade</th>
                  <th scope="col" *ngIf="!contextoEspecializado">Complemento</th>
                  <th scope="col">Situação</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of paged?.items" class="row-click" (dblclick)="abrir(item)">
                  <td *ngIf="mostraFiltroTipo"><span class="lst-badge lst-badge--neutro">{{ item.tipo }}</span></td>
                  <td class="lst-col--conteudo">{{ item.nome }}</td>
                  <td>{{ item.cpfcnpj ?? '—' }}</td>
                  <td *ngIf="mostraColunaPapel">{{ item.papelResumo ?? '—' }}</td>
                  <td *ngIf="mostraColunaTipoColaborador">
                    <span class="lst-badge lst-badge--neutro">{{ rotuloTipoColaborador(item.codigoPapelVinculo, item.papelResumo) }}</span>
                  </td>
                  <td *ngIf="mostraColunaTipoGestor">
                    <span class="lst-badge lst-badge--neutro">{{ rotuloTipoGestor(item.codigoPapelVinculo, item.papelResumo) }}</span>
                  </td>
                  <td *ngIf="mostraColunaOcupante">
                    <span class="lst-badge lst-badge--neutro">{{ rotuloTipoOcupacao(item.codigoPapelVinculo, item.tipoOcupacaoResumo ?? item.papelResumo) }}</span>
                  </td>
                  <td *ngIf="mostraColunaOcupante">{{ item.moradorAtivo ? 'Sim' : 'Não' }}</td>
                  <td *ngIf="contexto.escopoPapel === 'unidade'">{{ item.unidadeResumo ?? '—' }}</td>
                  <td *ngIf="!contextoEspecializado" class="lst-col--resumo" [title]="item.complemento || ''">{{ item.complemento ?? '—' }}</td>
                  <td>
                    <span class="lst-status" [ngClass]="classeSituacaoVinculo(item.situacaoVinculo)">{{ item.situacaoVinculo }}</span>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" [attr.aria-label]="'Ações de ' + item.nome">
                      <button type="button" class="lst-acao lst-acao--editar" title="Editar" aria-label="Editar" (click)="abrir(item)" (dblclick)="$event.stopPropagation()">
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
              <div class="lst-vazio lst-vazio--bloco" *ngIf="!loading && !erroCarregamento">
                <app-icone nome="users" [tamanho]="28" />
                <p class="lst-vazio__titulo">{{ consultaComFiltro ? 'Nenhuma pessoa encontrada' : 'Nenhuma pessoa cadastrada' }}</p>
                <p class="lst-vazio__texto">{{ consultaComFiltro ? 'Ajuste os filtros ou limpe a busca para ver outros registros.' : 'As pessoas com vínculo no condomínio aparecerão nesta lista.' }}</p>
              </div>
            </ng-template>
          </div>

          <div class="lst-rodape">
            <app-paginacao modo="sge" rotulo="pessoas" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading" />
          </div>
        </section>
      </div>
    </div>
  `,
})
export class PessoasListComponent implements OnInit, EstadoConsultaLista {
  contexto: PessoaContextoConfig = pessoaContextoPorId('pessoas');
  paged: PagedResult<PessoaListagemItem> | null = null;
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

  filterText = '';
  filtroTipo: '' | 'PF' | 'PJ' = '';
  filtroSituacao: '' | 'ativo' | 'encerrado' = '';
  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  filtrosRecolhidos = false;

  constructor(
    private consulta: PessoaConsultaService,
    private router: Router,
    private route: ActivatedRoute,
    private permissions: PermissionService
  ) {}

  get contextoEspecializado(): boolean { return this.contexto.id !== 'pessoas'; }
  get mostraFiltroTipo(): boolean { return this.contexto.tipoPessoa !== 'PF'; }
  get mostraColunaTipoColaborador(): boolean { return ehContextoColaborador(this.contexto.id); }
  get mostraColunaTipoGestor(): boolean { return ehContextoGestor(this.contexto.id); }
  get mostraColunaOcupante(): boolean { return ehContextoOcupante(this.contexto.id); }
  /** Papel único (sempre "Prestador") não entra na grade; a coluna útil é a unidade. */
  get mostraColunaPapel(): boolean {
    return this.contextoEspecializado
      && !this.mostraColunaTipoColaborador
      && !this.mostraColunaOcupante
      && !this.mostraColunaTipoGestor
      && this.contexto.id !== 'prestador-unidade';
  }
  readonly rotuloTipoColaborador = rotuloTipoColaborador;
  readonly rotuloTipoGestor = rotuloTipoGestor;
  readonly rotuloTipoOcupacao = rotuloTipoOcupacao;
  get podeIncluir(): boolean {
    if (!this.contexto.inclusao) return false;
    if (ehContextoColaborador(this.contexto.id)) {
      return this.permissions.canAny([...CHAVES_PERMISSAO_COLABORADOR], 'Incluir');
    }
    if (ehContextoOcupante(this.contexto.id)) {
      return this.permissions.canAny([...CHAVES_PERMISSAO_OCUPANTE], 'Incluir');
    }
    if (ehContextoGestor(this.contexto.id)) {
      return this.permissions.canAny([...CHAVES_PERMISSAO_GESTOR], 'Incluir');
    }
    return this.permissions.can(this.contexto.permissionKey, 'Incluir');
  }
  get totalCount(): number { return this.paged?.totalCount ?? 0; }

  get consultaComFiltro(): boolean {
    return !!(this.filterText.trim() || this.filtroTipo || this.filtroSituacao);
  }

  ngOnInit(): void {
    this.contexto = pessoaContextoPorId(this.route.snapshot.data['pessoaContexto'] as string | undefined);
    if (this.contexto.tipoPessoa === 'PF') this.filtroTipo = 'PF';
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  classeSituacaoVinculo(situacao: string): string {
    return situacao === 'Ativo' ? 'ativo' : 'inativo';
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

  applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filterText = '';
    this.filtroTipo = this.contexto.tipoPessoa === 'PF' ? 'PF' : '';
    this.filtroSituacao = '';
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    const tipo = this.contexto.tipoPessoa === 'PF' ? 'PF' : this.filtroTipo;
    this.consulta.listar(paginaPedido, tamanhoPedido, f, tipo, this.filtroSituacao, this.contextoEspecializado ? this.contexto.id : undefined).subscribe({
      next: r => processarSucessoConsultaPaginada(this, pedido, r),
      error: e => processarErroConsultaPaginada(this, pedido, e),
    });
  }

  abrir(item: PessoaListagemItem): void {
    if (this.loading) return;
    const tipo = item.tipo === 'PJ' ? 'PJ' : 'PF';
    const base = this.contexto.routeLista;
    void this.router.navigate([base, item.idPessoa], { queryParams: { tipo } });
  }

  novo(): void {
    if (!this.contexto.routeNovo) return;
    void this.router.navigateByUrl(this.contexto.routeNovo);
  }
}