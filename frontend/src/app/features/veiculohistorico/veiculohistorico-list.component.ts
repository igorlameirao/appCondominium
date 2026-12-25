import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
import { VeiculoAcessoService } from '../veiculoacesso/veiculoacesso.service';
import { VeiculoHistorico, VeiculoHistoricoDetalhe } from '../veiculo/veiculo.model';
import { PermissionService } from '../../core/services/permission.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { rotuloCorVeiculo, rotuloFinalidadeEntrada } from '../veiculo/veiculo.constants';
import { mensagemErroApi } from '../veiculos/veiculo-catalogo.model';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import {
  filtrosDataSaidaPadraoHistorico,
  formatarDataHoraVeiculoApi,
  validarPeriodoSaidaHistorico,
} from '../veiculo/veiculo-data.util';
import { ToastService } from '../../core/services/toast.service';

type FaseModalCancelarSaida = 'confirmar' | 'processando' | 'conclusao';

type ModalHistorico =
  | { tipo: 'cancelar-saida'; fase: FaseModalCancelarSaida; titulo?: string; mensagem?: string }
  | { tipo: 'erro'; titulo: string; mensagem: string };

@Component({
  selector: 'app-veiculohistorico-list',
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
    LstAcoesFiltroComponent,
    LstIndicadorCarregamentoComponent,
    AnexarAoBodyDirective,
  ],
  styleUrls: ['../veiculo/veiculo-modais-sge.css'],
  template: `
    <div class="content-wrapper lst-wrapper" lstSgeViewport [tamanhoPagina]="pageSize" (tamanhoPaginaChange)="aplicarTamanhoPagina($event)" [totalItens]="totalCount" [itensNaPagina]="paged?.items?.length ?? 0" [filtrosRecolhidos]="filtrosRecolhidos">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Histórico veicular</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo vh-titulo-pagina">
                <span class="vh-titulo-pagina__icone" aria-hidden="true"><app-icone nome="clock" [tamanho]="22" /></span>
                Histórico veicular
              </h1>
              <p class="lst-subtitulo">Movimentações finalizadas no condomínio</p>
            </div>
            <a class="btn-secondary" [routerLink]="voltarLink">
              <app-icone nome="arrow-left" [tamanho]="14" /> Voltar
            </a>
          </div>
        </header>

        <section class="lst-card lst-painel" [attr.aria-busy]="loading || cancelando">
          <div class="lst-filtros">
            <button type="button" class="lst-filtros__topo" (click)="filtrosRecolhidos = !filtrosRecolhidos" [attr.aria-expanded]="!filtrosRecolhidos" aria-controls="lst-filtros-hist">
              <span class="lst-filtros__titulo"><app-icone nome="filter" [tamanho]="18" /> Filtros</span>
              <app-icone class="lst-filtros__seta" [nome]="filtrosRecolhidos ? 'chevron-down' : 'chevron-up'" [tamanho]="18" />
            </button>
            <div class="lst-filtros__corpo lst-filtros__corpo--historico" id="lst-filtros-hist" *ngIf="!filtrosRecolhidos">
              <div class="lst-filtros__grade lst-filtros__grade--historico-veicular">
                <div class="form-group vh-filtro--placa">
                  <label for="hist-placa">Placa</label>
                  <input id="hist-placa" type="search" [(ngModel)]="filtroPlaca" name="filtroPlaca" placeholder="ABC1D23" (ngModelChange)="filtroPlaca = ($event ?? '').toLocaleUpperCase('pt-BR')" (keyup.enter)="applyFilter()" autocapitalize="characters" spellcheck="false" />
                </div>
                <div class="form-group vh-filtro--unidade">
                  <label for="hist-unidade">Unidade</label>
                  <app-combobox-customizada inputId="hist-unidade" [options]="fkUnidade" [(value)]="filtroUnidade" [allowClear]="true" ariaLabel="Unidade" />
                </div>
                <div class="form-group">
                  <label>Saída de</label>
                  <div class="fg-col-12">
                    <app-campo-data [(ngModel)]="saidaDe" name="saidaDe" [feedbackVisual]="true" />
                  </div>
                </div>
                <div class="form-group">
                  <label>Saída até</label>
                  <div class="fg-col-12">
                    <app-campo-data [(ngModel)]="saidaAte" name="saidaAte" [feedbackVisual]="true" />
                  </div>
                </div>
                <app-lst-acoes-filtro
                  [estado]="estadoConsulta"
                  (filtrar)="applyFilter()"
                  (limpar)="clearFilter()" />
              </div>
            </div>
          </div>
          <div class="lst-tabela__scroll vh-hist-scroll" [class.is-atualizando-grade]="atualizandoGrade">
            <ng-container *ngIf="!erroCarregamento; else lstErro">
              <app-lst-indicador-carregamento
                *ngIf="indicadorSobreGrade"
                modo="sobreposicao"
                [visivel]="loading"
                [mensagem]="mensagemCarregamentoExibida" />
              <!-- Grade estrutural sempre presente: largura/cabeçalho não dependem dos registros. -->
              <table class="lst-grade vh-grade-historico">
                <colgroup>
                  <col class="vh-col-placa" />
                  <col class="vh-col-unidade" />
                  <col class="vh-col-entrada" />
                  <col class="vh-col-saida" />
                  <col class="vh-col-finalidade" />
                  <col class="vh-col-tipo" />
                  <col class="vh-col-acoes" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Placa</th>
                    <th scope="col">Unidade</th>
                    <th scope="col">Entrada</th>
                    <th scope="col">Saída</th>
                    <th scope="col">Finalidade</th>
                    <th scope="col">Tipo</th>
                    <th scope="col" class="lst-grade__acoes">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of paged?.items ?? []">
                    <td>
                      <div class="vh-celula-veiculo">
                        <span class="vh-celula-veiculo__placa">{{ item.placa }}</span>
                        <span class="vh-celula-veiculo__modelo">{{ resumoVeiculoHistorico(item) }}</span>
                      </div>
                    </td>
                    <td>{{ item.unidadeRotulo || '—' }}</td>
                    <td>{{ item.dataHoraEntrada ? formatarDataHora(item.dataHoraEntrada) : '—' }}</td>
                    <td>{{ formatarDataHora(item.dataHoraSaida) }}</td>
                    <td>{{ rotuloFinalidade(item.finalidadeEntrada) }}</td>
                    <td class="lst-col--situacao">
                      <span
                        class="lst-badge"
                        [class.lst-badge--neutro]="!item.saidaAvulsa"
                        [class.lst-badge--aviso]="item.saidaAvulsa"
                      >{{ rotuloTipoSaida(item) }}</span>
                    </td>
                    <td class="lst-grade__acoes">
                      <div class="lst-acoes" role="group" aria-label="Ações">
                        <button type="button" class="lst-acao lst-acao--visualizar" title="Ver detalhes" aria-label="Ver detalhes" (click)="verDetalhes(item)" [disabled]="carregandoDetalhe">
                          <app-icone nome="eye" [tamanho]="16" />
                        </button>
                        <button
                          *ngIf="podeCancelarSaida && item.podeCancelarSaida"
                          type="button"
                          class="lst-acao lst-acao--cancelamento vh-acao--cancelamento"
                          title="Cancelar saída"
                          aria-label="Cancelar saída"
                          (click)="abrirCancelamento(item)"
                          [disabled]="cancelando"
                        >
                          <app-icone nome="undo-2" [tamanho]="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
              <app-lst-indicador-carregamento
                *ngIf="indicadorAreaVazia"
                modo="vazio"
                [visivel]="carregamentoListaAtivo"
                [mensagem]="mensagemCarregamentoExibida" />
              <p class="lst-vazio vh-grade-vazio" *ngIf="!carregamentoListaAtivo && !(paged?.items?.length)">
                Nenhum registro encontrado.
              </p>
            </ng-container>
            <ng-template #lstErro>
              <div class="lst-vazio lst-vazio--bloco lst-vazio--erro" role="alert">
                <app-icone nome="alert" [tamanho]="28" />
                <p class="lst-vazio__titulo">Falha ao carregar</p>
                <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
              </div>
            </ng-template>
          </div>
          <div class="lst-rodape">
            <ng-container *ngIf="rodapeCargaInicial; else rodapePaginacao">
              <div class="lst-paginacao">
                <p class="lst-paginacao__resumo">{{ mensagemCarregamentoExibida }}</p>
                <div class="lst-paginacao__controles" [attr.inert]="''"></div>
              </div>
            </ng-container>
            <ng-template #rodapePaginacao>
              <app-paginacao modo="sge" rotulo="registros" [pagina]="page" [total]="totalCount" [tamanho]="pageSize" (paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading" />
            </ng-template>
          </div>
        </section>
      </div>
    </div>

    @if (carregandoDetalhe && !detalhe) {
      <div class="confirm-overlay vh-overlay-carregamento" appAnexarAoBody role="presentation">
        <app-lst-indicador-carregamento modo="vazio" [visivel]="true" mensagem="Carregando detalhes da movimentação…" />
      </div>
    }

    @if (detalhe) {
      <div class="confirm-overlay" appAnexarAoBody (click)="fecharDetalhe()" (keydown.escape)="fecharDetalhe()">
        <div class="confirm-modal modal-sge-form va-modal va-modal-sge vh-detalhe-modal" role="dialog" aria-modal="true" aria-labelledby="vh-detalhe-titulo" (click)="$event.stopPropagation()">
          <div class="vh-detalhe-modal__faixa">
            <span class="vh-detalhe-modal__emblema" aria-hidden="true">
              <app-icone nome="clock" [tamanho]="22" />
            </span>
            <div class="vh-detalhe-modal__resumo">
              <p class="vh-detalhe-modal__placa" id="vh-detalhe-titulo">{{ detalhe.placa }}</p>
              <p class="vh-detalhe-modal__sub">{{ resumoVeiculoHistorico(detalhe) }}</p>
            </div>
            <span class="vh-detalhe-modal__badge">
              <app-icone nome="arrow-down" [tamanho]="12" />
              {{ rotuloTipoSaida(detalhe) }}
            </span>
          </div>
          <div class="modal-sge-form__corpo vh-detalhe-modal__corpo">
            <div class="vh-detalhe-modal__grupo">
              <h3 class="vh-detalhe-modal__grupo-titulo"><app-icone nome="car" [tamanho]="14" /> Veículo e unidade</h3>
              <dl class="vh-detalhe-modal__lista">
                <dt>Unidade</dt><dd>{{ detalhe.unidadeRotulo || '—' }}</dd>
                <dt>Tipo</dt><dd>{{ detalhe.tipoNome || '—' }}</dd>
                <dt>Modelo</dt><dd>{{ detalhe.descricaoModelo || '—' }}</dd>
                <dt>Cor</dt><dd>{{ rotuloCor(detalhe.cor) }}</dd>
              </dl>
            </div>
            <div class="vh-detalhe-modal__grupo">
              <h3 class="vh-detalhe-modal__grupo-titulo"><app-icone nome="arrow-left-right" [tamanho]="14" /> Movimentação</h3>
              <dl class="vh-detalhe-modal__lista">
                <dt>Entrada</dt><dd>{{ detalhe.dataHoraEntrada ? formatarDataHora(detalhe.dataHoraEntrada) : '—' }}</dd>
                <dt>Saída</dt><dd>{{ formatarDataHora(detalhe.dataHoraSaida) }}</dd>
                <dt>Finalidade</dt><dd>{{ rotuloFinalidade(detalhe.finalidadeEntrada) }}</dd>
                <dt>Responsável entrada</dt><dd>{{ detalhe.responsavelEntradaRotulo || '—' }}</dd>
                <dt>Responsável saída</dt><dd>{{ detalhe.responsavelSaidaRotulo || '—' }}</dd>
              </dl>
            </div>
          </div>
          <footer class="modal-sge-form__rodape va-modal-sge__rodape">
            <button type="button" class="btn-cancelar-modal" (click)="fecharDetalhe()">Fechar</button>
          </footer>
        </div>
      </div>
    }

    @if (modal) {
      <div class="confirm-overlay" appAnexarAoBody (keydown.escape)="fecharModalSePermitido()" (click)="fecharModalSePermitido()">
        <div
          class="confirm-modal modal-sge-form va-modal va-modal-sge"
          [class.va-modal-sucesso]="modal.tipo === 'cancelar-saida' && modal.fase === 'conclusao'"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vh-modal-titulo"
          (click)="$event.stopPropagation()"
          (keydown.enter)="$event.stopPropagation()"
        >
          @switch (modal.tipo) {
            @case ('cancelar-saida') {
              @switch (modal.fase) {
                @case ('confirmar') {
                  <header class="va-modal-sge__topo">
                    <div class="va-modal-sge__titulo-grupo">
                      <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--alerta" aria-hidden="true">
                        <app-icone nome="undo-2" [tamanho]="22" />
                      </span>
                      <h2 id="vh-modal-titulo" class="va-modal-sge__titulo">Cancelar saída</h2>
                    </div>
                  </header>
                  <div class="modal-sge-form__corpo va-modal-sge__corpo">
                    <p class="va-modal-sge__texto">Informe a justificativa do cancelamento da saída.</p>
                    <p class="va-modal-sge__destaque-veiculo" *ngIf="cancelamentoAlvo as alvo">
                      {{ alvo.placa }}
                      <span>{{ alvo.unidadeRotulo || '—' }}</span>
                    </p>
                    <label class="sr-only" for="vh-justificativa-cancelamento">Justificativa do cancelamento</label>
                    <textarea
                      id="vh-justificativa-cancelamento"
                      rows="3"
                      [(ngModel)]="justificativa"
                      class="va-modal-sge__campo-justificativa"
                    ></textarea>
                    <p class="va-modal-sge__ajuda-campo" [class.va-modal-sge__ajuda-campo--invalido]="justificativaTocada && !justificativaValida">
                      Mínimo de 3 caracteres (obrigatório).
                    </p>
                  </div>
                  <footer class="modal-sge-form__rodape va-modal-sge__rodape">
                    <button type="button" class="btn-cancelar-modal" (click)="fecharModal()">Voltar</button>
                    <button
                      type="button"
                      class="btn-confirm-danger"
                      (click)="confirmarCancelamento()"
                      [disabled]="!justificativaValida"
                    >
                      Confirmar cancelamento
                    </button>
                  </footer>
                }
                @case ('processando') {
                  <header class="va-modal-sge__topo">
                    <div class="va-modal-sge__titulo-grupo">
                      <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--alerta" aria-hidden="true">
                        <app-icone nome="undo-2" [tamanho]="22" />
                      </span>
                      <h2 id="vh-modal-titulo" class="va-modal-sge__titulo">Cancelar saída</h2>
                    </div>
                  </header>
                  <div class="modal-sge-form__corpo va-modal-processamento" aria-busy="true" aria-live="polite">
                    <span class="lst-btn-spinner lst-btn-spinner--grade" aria-hidden="true"></span>
                    <p class="va-modal-processamento__titulo">Cancelando saída...</p>
                    <p class="va-modal-processamento__sub">Aguarde a conclusão da operação.</p>
                  </div>
                }
                @case ('conclusao') {
                  <header class="captura-modal__topo va-modal-sucesso__topo">
                    <div class="va-modal-sucesso__titulo-grupo">
                      <span class="va-modal-sucesso__icone" aria-hidden="true">
                        <app-icone nome="check-circle" [tamanho]="22" />
                      </span>
                      <h2 id="vh-modal-titulo" class="va-modal-sucesso__titulo">{{ modal.titulo }}</h2>
                    </div>
                  </header>
                  <div class="modal-sge-form__corpo va-modal-sucesso__corpo">
                    <p class="modal-sge-texto-ajuda va-modal-sucesso__mensagem">{{ modal.mensagem }}</p>
                  </div>
                  <footer class="modal-sge-form__rodape va-modal-sucesso__rodape">
                    <button type="button" class="btn-confirm-ok" (click)="fecharModal()">Ok</button>
                  </footer>
                }
              }
            }
            @case ('erro') {
              <header class="va-modal-sge__topo">
                <div class="va-modal-sge__titulo-grupo">
                  <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--erro" aria-hidden="true">
                    <app-icone nome="alert" [tamanho]="22" />
                  </span>
                  <h2 id="vh-modal-titulo" class="va-modal-sge__titulo">{{ modal.titulo }}</h2>
                </div>
              </header>
              <div class="modal-sge-form__corpo va-modal-sge__corpo">
                <p class="va-modal-sge__texto">{{ modal.mensagem }}</p>
              </div>
              <footer class="modal-sge-form__rodape va-modal-sge__rodape">
                <button type="button" class="btn-confirm-ok" (click)="fecharModal()">Entendi</button>
              </footer>
            }
          }
        </div>
      </div>
    }
  `,
  styles: [
    `
      .vh-titulo-pagina {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .vh-titulo-pagina__icone {
        display: inline-flex;
        color: #1d4ed8;
      }
      .vh-overlay-carregamento {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .vh-acao--cancelamento {
        border-color: #fed7aa !important;
        color: #c2410c !important;
        background: #fff7ed !important;
      }
      .vh-detalhe-modal {
        max-width: 36rem;
      }
      .vh-detalhe-modal__faixa {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.65rem 1rem;
        padding: 0.85rem 1rem 0;
      }
      .vh-detalhe-modal__emblema {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.35rem;
        height: 2.35rem;
        border-radius: 8px;
        border: 1px solid #93c5fd;
        background: #eff6ff;
        color: #1d4ed8;
      }
      .vh-detalhe-modal__resumo {
        flex: 1 1 10rem;
        min-width: 0;
      }
      .vh-detalhe-modal__placa {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 700;
        color: #0f172a;
      }
      .vh-detalhe-modal__sub {
        margin: 0.15rem 0 0;
        font-size: 0.8125rem;
        color: #64748b;
      }
      .vh-detalhe-modal__badge {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        font-size: 0.75rem;
        font-weight: 600;
        border: 1px solid #cbd5e1;
        background: #fff;
        color: #334155;
      }
      .vh-detalhe-modal__corpo {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding-top: 0.5rem;
      }
      .vh-detalhe-modal__grupo-titulo {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        margin: 0 0 0.5rem;
        font-size: 0.8125rem;
        font-weight: 700;
        color: #334155;
        text-transform: uppercase;
        letter-spacing: 0.02em;
      }
      .vh-detalhe-modal__lista {
        display: grid;
        grid-template-columns: minmax(7rem, 35%) 1fr;
        gap: 0.35rem 0.75rem;
        margin: 0;
      }
      .vh-detalhe-modal__lista dt {
        margin: 0;
        font-size: 0.75rem;
        color: #64748b;
      }
      .vh-detalhe-modal__lista dd {
        margin: 0;
        font-weight: 500;
        color: #0f172a;
      }
      :host ::ng-deep .lst-filtros__corpo--historico {
        flex-wrap: wrap;
        width: 100%;
        container-type: inline-size;
        container-name: vh-hist-filtros;
      }
      :host ::ng-deep .lst-filtros__grade--historico-veicular {
        display: grid;
        grid-template-columns: 10fr 16fr 13fr 13fr 8fr 8fr;
        gap: 12px;
        align-items: end;
        width: 100%;
        flex: 1 1 100%;
        min-width: 0;
      }
      :host ::ng-deep .lst-filtros__grade--historico-veicular > .btn-filtrar,
      :host ::ng-deep .lst-filtros__grade--historico-veicular > .btn-limpar {
        width: 100%;
        height: var(--cad-campo-altura, 38px);
        min-height: var(--cad-campo-altura, 38px);
        align-self: end;
      }
      :host ::ng-deep .lst-filtros__grade--historico-veicular > .form-group {
        flex: unset;
        width: 100%;
        max-width: none;
        min-width: 0;
        margin-bottom: 0;
      }
      :host ::ng-deep .vh-filtro--unidade app-combobox-customizada,
      :host ::ng-deep .vh-filtro--unidade .combo,
      :host ::ng-deep .vh-filtro--unidade .combo-display,
      :host ::ng-deep .vh-filtro--unidade .combo-input {
        width: 100%;
        max-width: none;
        min-width: 0;
        box-sizing: border-box;
      }
      .vh-grade-historico {
        width: 100%;
        table-layout: fixed;
      }
      .vh-grade-historico .vh-col-placa {
        width: 14%;
      }
      .vh-grade-historico .vh-col-unidade {
        width: 16%;
      }
      .vh-grade-historico .vh-col-entrada,
      .vh-grade-historico .vh-col-saida {
        width: 14%;
      }
      .vh-grade-historico .vh-col-finalidade {
        width: 18%;
      }
      .vh-grade-historico .vh-col-tipo {
        width: 14%;
      }
      .vh-grade-historico .vh-col-acoes {
        width: 10%;
      }
      .vh-grade-vazio {
        text-align: center;
        color: #64748b;
        font-size: 14px;
        padding: 1.5rem 1rem !important;
      }
      :host ::ng-deep .vh-hist-scroll.is-atualizando-grade .lst-grade tbody {
        opacity: 0.58;
        pointer-events: none;
      }
      .vh-celula-veiculo__placa {
        display: block;
        font-weight: 700;
        color: #0f172a;
      }
      .vh-celula-veiculo__modelo {
        display: block;
        font-size: 0.75rem;
        color: #64748b;
        margin-top: 2px;
        line-height: 1.25;
      }
      @container vh-hist-filtros (max-width: 960px) {
        :host ::ng-deep .lst-filtros__grade--historico-veicular {
          grid-template-columns: 1fr 1fr;
        }
        :host ::ng-deep .lst-filtros__grade--historico-veicular > .form-group:nth-child(3),
        :host ::ng-deep .lst-filtros__grade--historico-veicular > .form-group:nth-child(4) {
          grid-column: 1 / -1;
        }
        :host ::ng-deep .lst-filtros__grade--historico-veicular > .btn-filtrar,
        :host ::ng-deep .lst-filtros__grade--historico-veicular > .btn-limpar {
          grid-column: span 1;
        }
      }
      @container vh-hist-filtros (max-width: 520px) {
        :host ::ng-deep .lst-filtros__grade--historico-veicular {
          grid-template-columns: 1fr;
        }
      }
      @media (max-width: 560px) {
        .vh-detalhe-modal__lista {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class VeiculoHistoricoListComponent implements OnInit, EstadoConsultaLista {
  paged: PagedResult<VeiculoHistorico> | null = null;
  loading = false;
  /** Até a 1ª `loadPage` após o agendamento do viewport — exibe carregamento sem bloquear `podeDispararConsulta`. */
  aguardandoCargaInicial = true;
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
    return indicadorListaModoVazio(this) || (this.aguardandoCargaInicial && !this.possuiResultadosAnteriores);
  }

  get carregamentoListaAtivo(): boolean {
    return this.loading || this.aguardandoCargaInicial;
  }

  get mensagemCarregamentoExibida(): string {
    if ((this.aguardandoCargaInicial || this.loading) && !this.possuiResultadosAnteriores) {
      return 'Carregando registros...';
    }
    return this.mensagemAreaCarregamento;
  }

  get rodapeCargaInicial(): boolean {
    return this.carregamentoListaAtivo && !this.possuiResultadosAnteriores;
  }

  page = 1;
  pageSize = TAMANHO_PAGINA_LISTA_PADRAO;
  filtrosRecolhidos = false;
  filtroPlaca = '';
  filtroUnidade: number | null = null;
  saidaDe = '';
  saidaAte = '';
  fkUnidade: ComboboxOption[] = [];
  readonly permissionKey = 'VEICULOHISTORICO';
  cancelamentoAlvo: VeiculoHistorico | null = null;
  justificativa = '';
  justificativaTocada = false;
  cancelando = false;
  detalhe: VeiculoHistoricoDetalhe | null = null;
  carregandoDetalhe = false;
  modal: ModalHistorico | null = null;
  origemControle = false;

  constructor(
    private service: VeiculoAcessoService,
    private unidadeService: UnidadeService,
    private permissions: PermissionService,
    private route: ActivatedRoute,
    private toast: ToastService,
  ) {}

  rotuloFinalidade = rotuloFinalidadeEntrada;
  rotuloCor = rotuloCorVeiculo;
  formatarDataHora = formatarDataHoraVeiculoApi;

  rotuloTipoSaida(item: { saidaAvulsa: boolean }): string {
    return item.saidaAvulsa ? 'Sem entrada registrada' : 'Normal';
  }

  resumoVeiculoHistorico(item: VeiculoHistorico): string {
    const modelo = item.descricaoModelo?.trim();
    const cor = this.rotuloCor(item.cor);
    if (modelo && cor !== '—') return `${modelo} — ${cor}`;
    return modelo || cor || '—';
  }

  get voltarLink(): string[] {
    return this.origemControle ? ['/veiculoacesso'] : ['/inicio'];
  }

  get totalCount(): number {
    return this.paged?.totalCount ?? 0;
  }

  get podeCancelarSaida(): boolean {
    return this.permissions.can('VEICULOCANCELAMENTOSAIDA', 'Excluir');
  }

  get justificativaValida(): boolean {
    return this.justificativa.trim().length >= 3;
  }

  ngOnInit(): void {
    const padrao = filtrosDataSaidaPadraoHistorico();
    this.saidaDe = padrao.saidaDe;
    this.saidaAte = padrao.saidaAte;
    this.route.queryParamMap.subscribe(m => {
      this.origemControle = m.get('origem') === 'controle';
    });
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.fkUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => !!o)
        .map(o => ({ value: o.value, label: o.label }));
    });
    agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'));
  }

  private avisarPeriodoInvalido(mensagem: string): void {
    this.toast.showWarning(mensagem, 'Período inválido');
  }

  applyFilter(): void {
    const erro = validarPeriodoSaidaHistorico(this.saidaDe, this.saidaAte);
    if (erro) {
      this.avisarPeriodoInvalido(erro);
      return;
    }
    this.loadPage(1, undefined, 'filtrar');
  }

  clearFilter(): void {
    this.filtroPlaca = '';
    this.filtroUnidade = null;
    const padrao = filtrosDataSaidaPadraoHistorico();
    this.saidaDe = padrao.saidaDe;
    this.saidaAte = padrao.saidaAte;
    this.loadPage(1, undefined, 'limpar');
  }

  loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    const erro = validarPeriodoSaidaHistorico(this.saidaDe, this.saidaAte);
    if (erro) {
      if (motivo === 'filtrar' || motivo === 'limpar') {
        this.avisarPeriodoInvalido(erro);
        return;
      }
      if (motivo === 'inicial' || motivo === 'redimensionar') return;
    }
    if (!podeDispararConsulta(this, motivo)) return;
    this.aguardandoCargaInicial = false;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    this.service
      .listarHistorico(paginaPedido, tamanhoPedido, {
        idUnidade: this.filtroUnidade,
        placa: this.filtroPlaca || undefined,
        saidaDe: this.saidaDe || undefined,
        saidaAte: this.saidaAte || undefined,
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
      carregar: (tamanho: number) => {
        const itens = this.paged?.items ?? [];
        const todosJaExibidos =
          this.page === 1 &&
          this.paged != null &&
          itens.length === this.totalCount &&
          tamanho >= itens.length;
        if (todosJaExibidos) {
          this.pageSize = tamanho;
          return;
        }
        this.loadPage(this.page, tamanho, 'redimensionar');
      },
    };
    const agendou = ajustarTamanhoPaginaLista(ctx, novo);
    if (!agendou) {
      this.page = ctx.pagina;
      this.pageSize = ctx.tamanhoPagina;
    }
  }

  verDetalhes(item: VeiculoHistorico): void {
    if (this.carregandoDetalhe) return;
    this.carregandoDetalhe = true;
    this.detalhe = null;
    this.service.obterHistoricoDetalhe(item.idVeiculoMovimentacao).subscribe({
      next: d => {
        this.detalhe = d;
        this.carregandoDetalhe = false;
      },
      error: e => {
        this.carregandoDetalhe = false;
        this.modal = { tipo: 'erro', titulo: 'Falha ao carregar detalhes', mensagem: mensagemErroApi(e) };
      },
    });
  }

  fecharDetalhe(): void {
    this.detalhe = null;
  }

  abrirCancelamento(item: VeiculoHistorico): void {
    this.cancelamentoAlvo = item;
    this.justificativa = '';
    this.justificativaTocada = false;
    this.modal = { tipo: 'cancelar-saida', fase: 'confirmar' };
  }

  fecharModal(): void {
    if (
      this.modal?.tipo === 'cancelar-saida'
      && (this.modal.fase === 'processando' || this.cancelando)
    ) {
      return;
    }
    this.modal = null;
    this.cancelamentoAlvo = null;
    this.justificativaTocada = false;
  }

  fecharModalSePermitido(): void {
    if (this.modal?.tipo === 'cancelar-saida') return;
    this.fecharModal();
  }

  confirmarCancelamento(): void {
    this.justificativaTocada = true;
    const alvo = this.cancelamentoAlvo;
    if (!alvo || !this.justificativaValida) return;
    const justificativa = this.justificativa.trim();
    this.modal = { tipo: 'cancelar-saida', fase: 'processando' };
    this.cancelando = true;
    this.service.cancelarSaida(alvo.idVeiculoMovimentacao, { justificativa }).subscribe({
      next: () => {
        this.cancelando = false;
        this.justificativa = '';
        this.cancelamentoAlvo = null;
        this.modal = {
          tipo: 'cancelar-saida',
          fase: 'conclusao',
          titulo: 'Saída cancelada',
          mensagem: 'O veículo voltou à lista de presentes na portaria.',
        };
        this.loadPage(this.page, undefined, 'paginar');
      },
      error: e => {
        this.cancelando = false;
        this.justificativa = justificativa;
        this.cancelamentoAlvo = alvo;
        this.modal = { tipo: 'cancelar-saida', fase: 'confirmar' };
        this.toast.showError(mensagemErroApi(e), 'Cancelamento não realizado');
      },
    });
  }
}