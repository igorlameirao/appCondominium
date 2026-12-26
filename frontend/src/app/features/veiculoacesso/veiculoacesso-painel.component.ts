import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, take, timeout, TimeoutError } from 'rxjs';
import { acaoAposPreChecagemEntrada } from './veiculoacesso-entrada-fluxo.util';
import { Icone } from '../../shared/icone';
import { VeiculoAcessoService } from './veiculoacesso.service';
import { Presente, VeiculoAcessoPesquisa, VeiculoDetalhe, VeiculoEntradaRequest, VeiculoPainel } from '../veiculo/veiculo.model';
import { PermissionService } from '../../core/services/permission.service';
import {
  FINALIDADE_ENTRADA_OPCOES,
  finalidadeExigeUnidade,
  rotuloCorVeiculo,
  estiloAmostraCorVeiculo,
  rotuloFinalidadeEntrada,
  rotuloModoControle,
  VEICULO_ACESSO_CODIGOS,
} from '../veiculo/veiculo.constants';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { mensagemErroApi } from '../veiculos/veiculo-catalogo.model';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import {
  capacidadeGeralExcedidaNoPainel,
  LimiteCapacidadeUiContext,
  montarLimiteCapacidadeUi,
  montarLimiteCapacidadeUiFromPainel,
} from './veiculoacesso-limite-capacidade-ui.util';
import { LimiteUnidadeUiContext, montarLimiteUnidadeUi } from './veiculoacesso-limite-unidade-ui.util';
import {
  formatarDataHoraVeiculoApi,
  formatarDataVeiculoApi,
  formatarHoraVeiculoApi,
  parseDataHoraOperacaoVeiculoApi,
} from '../veiculo/veiculo-data.util';
import { ToastService } from '../../core/services/toast.service';
import { VeiculoFormComponent } from '../veiculo/veiculo-form.component';
import { chaveComparacaoPlaca, entradaPlacaEmMaiusculas } from '../veiculo/veiculo-placa.util';
import { descricaoModeloVeiculo } from '../veiculo/veiculo-exibicao.util';
import { parseUnidadeRotuloFichaVeicular } from './veiculoacesso-ficha-unidade.util';

type EtapaProcessamentoVeiculo =
  | 'pesquisa'
  | 'verificacao-entrada'
  | 'entrada'
  | 'saida'
  | 'cancelamento';

type FeedbackTomOperacional = 'neutro' | 'processamento' | 'sucesso' | 'alerta' | 'erro';

interface FeedbackOperacional {
  tom: FeedbackTomOperacional;
  titulo: string;
  detalhe: string;
}

type ModalOperacao =
  | { tipo: 'confirmar-entrada'; mensagem: string }
  | { tipo: 'alerta-limite-unidade'; mensagem: string }
  | { tipo: 'alerta-limite-capacidade'; mensagem: string }
  | { tipo: 'bloqueio-limite-unidade'; mensagem: string }
  | { tipo: 'confirmar-saida'; placa: string; resumo: string; unidadeRotulo: string }
  | {
      tipo: 'confirmar-saida-avulsa';
      placa: string;
      resumo: string;
      unidadeRotulo: string;
      finalidadeRotulo: string;
    }
  | {
      tipo: 'cancelar-entrada';
      fase: 'confirmar' | 'processando' | 'conclusao';
      titulo?: string;
      mensagem?: string;
    };

@Component({
  selector: 'app-veiculoacesso-painel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ComboboxCustomizadaComponent,
    AnexarAoBodyDirective,
    VeiculoFormComponent,
  ],
  styleUrls: ['./veiculoacesso-painel.component.css', './veiculoacesso-ficha-identificacao.css'],
  template: `
    <div class="content-wrapper lst-wrapper lst-wrapper--altura-util va-painel-host">
      <div class="lst-page lst-page--veiculo-acesso va-pv" [attr.aria-busy]="bloqueioOperacaoPrincipal || atualizandoPainel">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Controle veicular</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo va-titulo-pagina">
                <span class="va-titulo-pagina__icone" aria-hidden="true"><app-icone nome="car" [tamanho]="22" /></span>
                Controle veicular
              </h1>
              <p class="lst-subtitulo va-subtitulo">
                Gerencie a entrada e saída de veículos do condomínio.
                <span class="va-modo-controle" *ngIf="!carregamentoInicialPainel && painel">
                  Modo {{ rotuloModo(painel.modoControleLimiteVagas) }}.
                </span>
              </p>
            </div>
            <div class="lst-cabecalho__acoes-extra va-cabecalho-acoes">
              <a class="btn-secondary va-btn-cabecalho" routerLink="/veiculohistorico" [queryParams]="{ origem: 'controle' }">
                <app-icone nome="clock" [tamanho]="16" /> Histórico
              </a>
              <button
                type="button"
                class="btn-novo va-btn-cabecalho va-btn-cadastrar"
                *ngIf="podeIncluirVeiculo"
                (click)="abrirModalCadastroVeiculo()"
              >
                Cadastrar veículo
              </button>
            </div>
          </div>
          <div
            class="ge-enc-cards va-ocupacao-cards"
            role="status"
            aria-live="polite"
            aria-label="Ocupação de vagas"
            [attr.aria-busy]="carregamentoInicialPainel"
          >
            <ng-container *ngIf="carregamentoInicialPainel; else ocupacaoCarregada">
              <div class="ge-enc-card va-ocupacao-card" *ngFor="let _ of skeletonTres">
                <p class="va-skeleton va-skeleton--topo" aria-hidden="true"></p>
                <p class="va-skeleton va-skeleton--valor" aria-hidden="true"></p>
              </div>
            </ng-container>
            <ng-template #ocupacaoCarregada>
              <p class="va-painel-erro-inicial" *ngIf="erroCarregamentoPainel" role="alert">{{ erroCarregamentoPainel }}</p>
              <ng-container *ngIf="painel && !erroCarregamentoPainel">
                <div class="ge-enc-card va-ocupacao-card va-ocupacao-card--capacidade">
                  <div class="ge-enc-card__topo">
                    <app-icone class="ge-enc-card__icone" nome="layers" [tamanho]="16" />
                    <span class="ge-enc-card__titulo">Capacidade total</span>
                  </div>
                  <span class="ge-enc-card__valor">{{ rotuloCapacidadeCard }}</span>
                </div>
                <div class="ge-enc-card ge-enc-card--ativa va-ocupacao-card" [class.va-ocupacao-card--excedida]="capacidadeExcedida">
                  <div class="ge-enc-card__topo">
                    <app-icone class="ge-enc-card__icone" nome="car" [tamanho]="16" />
                    <span class="ge-enc-card__titulo">Veículos presentes</span>
                  </div>
                  <span class="ge-enc-card__valor">{{ painel.presentesTotal }}</span>
                </div>
                <div class="ge-enc-card va-ocupacao-card va-ocupacao-card--livres" [class.va-ocupacao-card--excedida]="capacidadeExcedida">
                  <div class="ge-enc-card__topo">
                    <app-icone class="ge-enc-card__icone" nome="check-circle" [tamanho]="16" />
                    <span class="ge-enc-card__titulo">Vagas livres</span>
                  </div>
                  <span class="ge-enc-card__valor">{{ rotuloVagasLivres }}</span>
                  <span class="ge-enc-card__sub va-ocupacao-aviso" *ngIf="capacidadeExcedida">Capacidade excedida</span>
                </div>
              </ng-container>
            </ng-template>
          </div>
        </header>

        <section class="lst-card lst-painel lst-filtros va-identificacao" [attr.aria-busy]="pesquisando">
          <div class="va-identificacao__grade">
            <h2 class="va-secao-titulo lst-filtros__titulo va-identificacao__titulo">
              <app-icone nome="search" [tamanho]="18" /> Identificação do veículo
            </h2>
            <div class="va-pesquisa-linha">
              <div class="form-group va-placa">
                <label for="va-placa-input">Placa</label>
                <input
                  #placaInput
                  id="va-placa-input"
                  type="text"
                  [(ngModel)]="placaBusca"
                  (ngModelChange)="onPlacaAlterada()"
                  (focus)="selecionarConteudoPlaca()"
                  (keydown.enter)="onPlacaEnter($event)"
                  placeholder="ABC1D23"
                  [disabled]="bloqueioOperacaoPrincipal"
                  autocomplete="off"
                  autocapitalize="characters"
                />
              </div>
              <button
                type="button"
                class="btn-filtrar va-btn-pesquisar"
                (click)="pesquisarPlaca()"
                [disabled]="bloqueioOperacaoPrincipal"
              >
                Pesquisar
              </button>
            </div>
            <div
              class="va-feedback-operacional va-identificacao__feedback"
              [class.va-feedback-operacional--neutro]="feedbackOperacional.tom === 'neutro'"
              [class.va-feedback-operacional--processamento]="feedbackOperacional.tom === 'processamento'"
              [class.va-feedback-operacional--sucesso]="feedbackOperacional.tom === 'sucesso'"
              [class.va-feedback-operacional--alerta]="feedbackOperacional.tom === 'alerta'"
              [class.va-feedback-operacional--erro]="feedbackOperacional.tom === 'erro'"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <div class="va-feedback-operacional__miolo">
                <span
                  class="va-feedback-operacional__spinner lst-btn-spinner lst-btn-spinner--grade"
                  aria-hidden="true"
                  *ngIf="feedbackOperacional.tom === 'processamento'"
                ></span>
                <span
                  class="va-feedback-operacional__icone"
                  aria-hidden="true"
                  *ngIf="feedbackOperacional.tom !== 'processamento'"
                >
                  <app-icone [nome]="iconeFeedbackOperacional" [tamanho]="40" />
                </span>
                <span class="va-feedback-operacional__divisor" aria-hidden="true"></span>
                <div class="va-feedback-operacional__textos">
                  <span class="va-feedback-operacional__titulo">{{ feedbackOperacional.titulo }}</span>
                  <span class="va-feedback-operacional__detalhe" *ngIf="feedbackOperacional.detalhe">{{
                    feedbackOperacional.detalhe
                  }}</span>
                </div>
              </div>
            </div>
          </div>

          <div
            class="va-resultado"
            role="status"
            [class.va-resultado--vazio]="!fichaIdentificacaoVisivel"
            [class.va-resultado--desatualizado]="pesquisando && !!veiculoFichaVisual"
          >
            <div class="va-ficha" [attr.aria-busy]="pesquisando ? 'true' : null">
              <div class="va-ficha__grade">
                <div class="va-ficha__col va-ficha__col--placa">
                  <span class="va-ficha__rotulo">Placa</span>
                  <div class="va-placa-veiculo" aria-hidden="true">
                    <span class="va-placa-veiculo__texto">{{ exibirPlacaFicha }}</span>
                  </div>
                  <span
                    class="va-status-pill"
                    [class.va-status-pill--placeholder]="!fichaIdentificacaoVisivel"
                    [class.va-status-pill--presente]="!!veiculoRefFicha()?.presente"
                    [class.va-status-pill--disponivel]="!!veiculoRefFicha()?.ativo && !veiculoRefFicha()?.presente"
                    [class.va-status-pill--inativo]="veiculoRefFicha() != null && !veiculoRefFicha()!.ativo"
                  >
                    <span class="va-status-pill__ponto" aria-hidden="true"></span>
                    {{ fichaIdentificacaoVisivel ? rotuloStatusPillFicha() : '—' }}
                  </span>
                </div>

                <div class="va-ficha__col va-ficha__col--veiculo">
                  <span class="va-ficha__rotulo">Veículo</span>
                  <p class="va-ficha__modelo">{{ exibirFabricanteModeloFicha }}</p>
                  <p class="va-ficha__atributos">
                    <span class="va-ficha__cor">
                      <span class="va-ficha__cor-amostra" [ngStyle]="estiloAmostraCorFicha()" aria-hidden="true"></span>
                      <span>Cor: {{ exibirCorRotuloFicha }}</span>
                    </span>
                    <span class="va-ficha__attr-sep" aria-hidden="true">|</span>
                    <span class="va-ficha__tipo">Tipo: {{ metaTipoExibicao }}</span>
                  </p>
                </div>

                <div class="va-ficha__col va-ficha__col--unidade">
                  <span class="va-ficha__rotulo">Unidade vinculada</span>
                  <p class="va-ficha__unidade-principal">{{ unidadePrincipalFicha }}</p>
                  <p class="va-ficha__unidade-bloco" [class.va-ficha__unidade-bloco--oculto]="!unidadeBlocoFicha">
                    {{ unidadeBlocoLinhaFicha }}
                  </p>
                </div>

                <div class="va-ficha__acao va-ficha__acao--saida">
                  <button
                    type="button"
                    class="va-btn-operacao va-btn-operacao--saida"
                    (click)="registrarSaidaVeiculoPesquisa()"
                    [disabled]="!podeOperarSaida || bloqueioOperacaoPrincipal"
                  >
                    <span class="lst-btn-spinner va-btn-operacao__spinner" *ngIf="processandoSaida" aria-hidden="true"></span>
                    <app-icone *ngIf="!processandoSaida" nome="upload" [tamanho]="22" />
                    <span>{{ processandoSaida ? 'Processando…' : 'Registrar saída' }}</span>
                  </button>
                </div>
                <div class="va-ficha__acao va-ficha__acao--entrada">
                  <button
                    type="button"
                    class="va-btn-operacao va-btn-operacao--entrada"
                    (click)="registrarEntrada()"
                    [disabled]="!podeOperarEntrada || bloqueioOperacaoPrincipal"
                  >
                    <span class="lst-btn-spinner va-btn-operacao__spinner" *ngIf="processandoEntrada" aria-hidden="true"></span>
                    <app-icone *ngIf="!processandoEntrada" nome="download" [tamanho]="22" />
                    <span>{{ processandoEntrada ? 'Processando…' : 'Registrar entrada' }}</span>
                  </button>
                </div>

                <div class="va-entrada-form va-ficha__col--form">
                  <div class="form-group">
                    <label for="va-finalidade">Finalidade da entrada</label>
                    <select
                      #finalidadeSelect
                      id="va-finalidade"
                      [(ngModel)]="finalidadeEntrada"
                      [disabled]="!podeEditarCamposEntrada || bloqueioOperacaoPrincipal"
                      (keydown.enter)="onEnterContextualAposPesquisa($event)"
                    >
                      <option [ngValue]="null" disabled>Selecione...</option>
                      <option *ngFor="let f of finalidades" [ngValue]="f.value">{{ f.label }}</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="va-unidade-entrada">
                      Unidade<span class="campo-obrigatorio" *ngIf="unidadeObrigatoria" aria-hidden="true"> *</span>
                      <span class="sr-only" *ngIf="unidadeObrigatoria"> (obrigatória)</span>
                    </label>
                    <app-combobox-customizada
                      #comboUnidadeEntrada
                      inputId="va-unidade-entrada"
                      [options]="opcoesUnidade"
                      [(value)]="idUnidadeEntrada"
                      [allowClear]="!unidadeObrigatoria"
                      [disabled]="!podeEditarCamposEntrada || bloqueioOperacaoPrincipal"
                      ariaLabel="Unidade na entrada"
                      (valueChange)="onUnidadeEntradaAlterada()"
                      (enterAvancar)="onUnidadeEnterAvancar()"
                    />
                  </div>
                </div>

                <div class="va-ficha__permanencia va-ficha__col--permanencia">
                  <span class="va-ficha__rotulo">
                    <app-icone nome="calendar" [tamanho]="14" aria-hidden="true" /> Entrada / Permanência
                  </span>
                  <div class="va-ficha__permanencia-conteudo">
                    <ng-container *ngIf="metaEntradaTemDadosFicha; else semEntradaAtivaFicha">
                      <span class="va-ficha__entrada-data">{{ metaEntradaDataFicha }}</span>
                      <span class="va-ficha__entrada-relativo" *ngIf="metaEntradaRelativoFicha as rel">{{
                        rel
                      }}</span>
                    </ng-container>
                    <ng-template #semEntradaAtivaFicha>
                      <span class="va-ficha__sem-entrada">Sem entrada ativa</span>
                    </ng-template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="lst-card lst-painel va-presentes" [attr.aria-busy]="atualizandoPainel">
          <div class="va-secao-cabecalho">
            <h2 class="va-secao-titulo lst-filtros__titulo">
              <app-icone nome="car" [tamanho]="18" /> Veículos presentes
            </h2>
            <span class="va-contador-pill" *ngIf="!carregamentoInicialPainel">{{ contagemVeiculosPresentes(presentes.length) }}</span>
            <span class="va-skeleton va-skeleton--pill" *ngIf="carregamentoInicialPainel" aria-hidden="true"></span>
          </div>
          <div class="lst-tabela__scroll va-presentes__scroll" [attr.aria-busy]="carregamentoInicialPainel">
            <table class="lst-grade va-grade-presentes va-grade-skeleton" *ngIf="carregamentoInicialPainel" aria-hidden="true">
              <thead>
                <tr>
                  <th scope="col">Placa / Veículo</th>
                  <th scope="col">Unidade</th>
                  <th scope="col">Entrada</th>
                  <th scope="col">Finalidade</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let _ of skeletonQuatro">
                  <td><span class="va-skeleton va-skeleton--linha"></span></td>
                  <td><span class="va-skeleton va-skeleton--linha va-skeleton--curta"></span></td>
                  <td><span class="va-skeleton va-skeleton--linha"></span></td>
                  <td><span class="va-skeleton va-skeleton--linha va-skeleton--curta"></span></td>
                  <td><span class="va-skeleton va-skeleton--icone"></span></td>
                </tr>
              </tbody>
            </table>
            <table class="lst-grade va-grade-presentes" *ngIf="!carregamentoInicialPainel && !erroCarregamentoPainel && presentes.length; else semPresentes">
              <thead>
                <tr>
                  <th scope="col">Placa / Veículo</th>
                  <th scope="col">Unidade</th>
                  <th scope="col">Entrada</th>
                  <th scope="col">Finalidade</th>
                  <th scope="col" class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let p of presentes">
                  <td>
                    <div class="va-celula-veiculo">
                      <span class="va-celula-veiculo__placa">{{ p.placa }}</span>
                      <span class="va-celula-veiculo__modelo">{{ resumoPresente(p) }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="va-celula-unidade">
                      <app-icone nome="building" [tamanho]="14" />
                      {{ p.unidadeRotulo || '—' }}
                    </span>
                  </td>
                  <td>
                    <div class="va-celula-entrada">
                      <span class="va-celula-entrada__linha">
                        <app-icone nome="calendar" [tamanho]="14" />
                        <span class="va-celula-entrada__data">{{ formatarDataEntrada(p.dataHoraEntrada) }}</span>
                        <span class="va-celula-entrada__sep" aria-hidden="true">às</span>
                        <app-icone nome="clock" [tamanho]="14" />
                        <span class="va-celula-entrada__hora">{{ formatarHoraEntrada(p.dataHoraEntrada) }}</span>
                      </span>
                      <span class="va-celula-entrada__permanencia" *ngIf="rotuloTempoDesde(p.dataHoraEntrada) as permanencia">
                        {{ permanencia }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span class="va-badge-finalidade">
                      <app-icone nome="user" [tamanho]="14" />
                      {{ rotuloFinalidade(p.finalidadeEntrada) }}
                    </span>
                  </td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group" aria-label="Ações">
                      <button
                        *ngIf="podeAlterar"
                        type="button"
                        class="lst-acao va-acao--saida"
                        title="Registrar saída"
                        aria-label="Registrar saída"
                        (click)="solicitarRegistroSaida(p)"
                        [disabled]="bloqueioOperacaoPrincipal"
                      >
                        <app-icone nome="upload" [tamanho]="16" />
                      </button>
                      <button
                        *ngIf="podeCancelarEntrada"
                        type="button"
                        class="lst-acao va-acao--cancelamento"
                        title="Cancelar entrada"
                        aria-label="Cancelar entrada"
                        (click)="abrirCancelamento(p)"
                        [disabled]="bloqueioOperacaoPrincipal"
                      >
                        <app-icone nome="undo-2" [tamanho]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <ng-template #semPresentes>
              <p class="lst-vazio" *ngIf="!carregamentoInicialPainel && !erroCarregamentoPainel">Nenhum veículo presente no momento.</p>
            </ng-template>
          </div>
        </section>
      </div>
    </div>

  @if (modal) {
    <div
      #modalOverlay
      class="confirm-overlay"
      appAnexarAoBody
      tabindex="-1"
      (keydown.escape)="fecharModal()"
      (keydown.f2)="onAtalhoF2Modal($event)"
      (click)="fecharModalSePermitido()"
    >
      <div
        class="confirm-modal modal-sge-form va-modal va-modal-sge"
        [class.va-modal-alerta-unidade]="modal.tipo === 'alerta-limite-unidade' || modal.tipo === 'alerta-limite-capacidade'"
        [class.va-modal-alerta-capacidade]="modal.tipo === 'alerta-limite-capacidade'"
        [class.va-modal-bloqueio-unidade]="modal.tipo === 'bloqueio-limite-unidade'"
        [class.va-modal-sucesso]="modal.tipo === 'cancelar-entrada' && modal.fase === 'conclusao'"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="modalAriaTitulo"
        (click)="$event.stopPropagation()"
        (keydown.enter)="$event.stopPropagation()"
      >
        @switch (modal.tipo) {
          @case ('alerta-limite-unidade') {
            @if (limiteUnidadeUi; as ctx) {
              <header class="va-modal-alerta-unidade__topo">
                <div class="va-modal-alerta-unidade__titulo-linha">
                  <span class="va-modal-alerta-unidade__icone-alerta" aria-hidden="true">
                    <app-icone nome="alert" [tamanho]="22" />
                  </span>
                  <h2 id="va-modal-titulo" class="va-modal-alerta-unidade__titulo">
                    {{ limiteCapacidadeUi ? 'Limites de vagas — unidade e condomínio' : 'Limite de vagas da unidade' }}
                  </h2>
                </div>
                <button type="button" class="va-modal-alerta-unidade__fechar" (click)="fecharModal()" aria-label="Fechar">
                  <app-icone nome="x" [tamanho]="20" />
                </button>
              </header>
              <div class="va-modal-alerta-unidade__corpo">
                <p class="va-modal-alerta-unidade__intro" *ngIf="ctx.mensagemPersonalizada">{{ ctx.textoIntro }}</p>
                <p class="va-modal-alerta-unidade__intro" *ngIf="!ctx.mensagemPersonalizada">
                  A unidade <strong>{{ ctx.unidadeRotulo }}</strong> já atingiu o limite de vagas.
                </p>
                <div class="va-modal-alerta-unidade__grade" role="group" aria-label="Resumo de ocupação">
                  <div class="va-modal-alerta-unidade__metrica">
                    <span class="va-modal-alerta-unidade__metrica-rotulo">
                      <app-icone nome="building" [tamanho]="16" /> Limite da unidade
                    </span>
                    <span class="va-modal-alerta-unidade__metrica-valor">{{ rotuloQuantidadeVagas(ctx.limiteVagas) }}</span>
                  </div>
                  <div class="va-modal-alerta-unidade__metrica">
                    <span class="va-modal-alerta-unidade__metrica-rotulo">
                      <app-icone nome="car" [tamanho]="16" /> Veículos presentes
                    </span>
                    <span class="va-modal-alerta-unidade__metrica-valor">{{ rotuloQuantidadeVeiculos(ctx.veiculosPresentes) }}</span>
                  </div>
                  <div class="va-modal-alerta-unidade__metrica va-modal-alerta-unidade__metrica--destaque">
                    <span class="va-modal-alerta-unidade__metrica-rotulo">
                      <app-icone nome="car" [tamanho]="16" /> Nova entrada
                    </span>
                    <span class="va-modal-alerta-unidade__metrica-valor">
                      + 1 veículo
                      <span class="va-modal-alerta-unidade__veiculo-detalhe">{{ ctx.placa }} · {{ ctx.veiculoResumo }}</span>
                    </span>
                  </div>
                </div>
                <ng-container *ngIf="limiteCapacidadeUi as cap">
                  <p class="va-modal-alerta-unidade__secao-titulo">Capacidade geral do condomínio</p>
                  <p class="va-modal-alerta-unidade__intro" *ngIf="cap.mensagemPersonalizada">{{ cap.textoIntro }}</p>
                  <p class="va-modal-alerta-unidade__intro" *ngIf="!cap.mensagemPersonalizada">
                    A capacidade total do condomínio já está em uso.
                  </p>
                  <div class="va-modal-alerta-unidade__grade" role="group" aria-label="Capacidade geral">
                    <div class="va-modal-alerta-unidade__metrica">
                      <span class="va-modal-alerta-unidade__metrica-rotulo">
                        <app-icone nome="building" [tamanho]="16" /> Capacidade total
                      </span>
                      <span class="va-modal-alerta-unidade__metrica-valor">{{ rotuloQuantidadeVagas(cap.capacidadeGeral) }}</span>
                    </div>
                    <div class="va-modal-alerta-unidade__metrica">
                      <span class="va-modal-alerta-unidade__metrica-rotulo">
                        <app-icone nome="car" [tamanho]="16" /> Veículos presentes
                      </span>
                      <span class="va-modal-alerta-unidade__metrica-valor">{{ rotuloQuantidadeVeiculos(cap.veiculosPresentesGeral) }}</span>
                    </div>
                    <div class="va-modal-alerta-unidade__metrica va-modal-alerta-unidade__metrica--destaque">
                      <span class="va-modal-alerta-unidade__metrica-rotulo">
                        <app-icone nome="car" [tamanho]="16" /> Nova entrada
                      </span>
                      <span class="va-modal-alerta-unidade__metrica-valor">
                        + 1 veículo
                        <span class="va-modal-alerta-unidade__veiculo-detalhe">{{ cap.placa }} · {{ cap.veiculoResumo }}</span>
                      </span>
                    </div>
                  </div>
                </ng-container>
                <p class="va-modal-alerta-unidade__politica" *ngIf="!limiteCapacidadeUi">
                  A política do condomínio está configurada para
                  <span class="va-modal-alerta-unidade__badge">{{ rotuloModoBadge(painel?.modoControleLimiteVagas) }}</span>
                </p>
                <p class="va-modal-alerta-unidade__pergunta" *ngIf="perguntaConfirmacaoModalUnidade(ctx)">
                  Deseja confirmar a entrada deste veículo mesmo assim?
                </p>
              </div>
              <footer class="va-modal-alerta-unidade__rodape confirm-actions">
                <button type="button" class="btn-cancelar-modal" (click)="fecharModal()">Cancelar</button>
                <button
                  type="button"
                  class="btn-confirm-ok va-modal-alerta-unidade__confirmar"
                  (click)="confirmarEntradaPendente()"
                  [disabled]="!podeConfirmarModalEntradaF2()"
                >
                  <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="processandoEntrada" aria-hidden="true"></span>
                  <app-icone *ngIf="!processandoEntrada" nome="download" [tamanho]="16" aria-hidden="true" />
                  <span>{{ processandoEntrada ? 'Processando…' : 'Confirmar entrada' }}</span>
                  <kbd class="va-modal-atalho-f2" aria-hidden="true">F2</kbd>
                </button>
              </footer>
            }
          }
          @case ('alerta-limite-capacidade') {
            @if (limiteCapacidadeUi; as cap) {
              <header class="va-modal-alerta-unidade__topo">
                <div class="va-modal-alerta-unidade__titulo-linha">
                  <span class="va-modal-alerta-unidade__icone-alerta" aria-hidden="true">
                    <app-icone nome="alert" [tamanho]="22" />
                  </span>
                  <h2 id="va-modal-titulo" class="va-modal-alerta-unidade__titulo">Capacidade geral do condomínio</h2>
                </div>
                <button type="button" class="va-modal-alerta-unidade__fechar" (click)="fecharModal()" aria-label="Fechar">
                  <app-icone nome="x" [tamanho]="20" />
                </button>
              </header>
              <div class="va-modal-alerta-unidade__corpo">
                <p class="va-modal-alerta-unidade__intro" *ngIf="cap.mensagemPersonalizada">{{ cap.textoIntro }}</p>
                <p class="va-modal-alerta-unidade__intro" *ngIf="!cap.mensagemPersonalizada">
                  A capacidade total do condomínio já está em uso.
                </p>
                <div class="va-modal-alerta-unidade__grade" role="group" aria-label="Capacidade geral">
                  <div class="va-modal-alerta-unidade__metrica">
                    <span class="va-modal-alerta-unidade__metrica-rotulo">
                      <app-icone nome="building" [tamanho]="16" /> Capacidade total
                    </span>
                    <span class="va-modal-alerta-unidade__metrica-valor">{{ rotuloQuantidadeVagas(cap.capacidadeGeral) }}</span>
                  </div>
                  <div class="va-modal-alerta-unidade__metrica">
                    <span class="va-modal-alerta-unidade__metrica-rotulo">
                      <app-icone nome="car" [tamanho]="16" /> Veículos presentes
                    </span>
                    <span class="va-modal-alerta-unidade__metrica-valor">{{ rotuloQuantidadeVeiculos(cap.veiculosPresentesGeral) }}</span>
                  </div>
                  <div class="va-modal-alerta-unidade__metrica va-modal-alerta-unidade__metrica--destaque">
                    <span class="va-modal-alerta-unidade__metrica-rotulo">
                      <app-icone nome="car" [tamanho]="16" /> Nova entrada
                    </span>
                    <span class="va-modal-alerta-unidade__metrica-valor">
                      + 1 veículo
                      <span class="va-modal-alerta-unidade__veiculo-detalhe">{{ cap.placa }} · {{ cap.veiculoResumo }}</span>
                    </span>
                  </div>
                </div>
                <p class="va-modal-alerta-unidade__pergunta" *ngIf="cap.exibirPerguntaPadrao">
                  Deseja confirmar a entrada deste veículo mesmo assim?
                </p>
              </div>
              <footer class="va-modal-alerta-unidade__rodape confirm-actions">
                <button type="button" class="btn-cancelar-modal" (click)="fecharModal()">Cancelar</button>
                <button
                  type="button"
                  class="btn-confirm-ok va-modal-alerta-unidade__confirmar"
                  (click)="confirmarEntradaPendente()"
                  [disabled]="!podeConfirmarModalEntradaF2()"
                >
                  <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="processandoEntrada" aria-hidden="true"></span>
                  <app-icone *ngIf="!processandoEntrada" nome="download" [tamanho]="16" aria-hidden="true" />
                  <span>{{ processandoEntrada ? 'Processando…' : 'Confirmar entrada' }}</span>
                  <kbd class="va-modal-atalho-f2" aria-hidden="true">F2</kbd>
                </button>
              </footer>
            }
          }
          @case ('bloqueio-limite-unidade') {
            @if (limiteUnidadeUi; as ctx) {
              <header class="va-modal-bloqueio-unidade__topo">
                <div class="va-modal-bloqueio-unidade__titulo-linha">
                  <span class="va-modal-bloqueio-unidade__icone-bloqueio" aria-hidden="true">
                    <app-icone nome="lock" [tamanho]="22" />
                  </span>
                  <h2 id="va-modal-titulo" class="va-modal-bloqueio-unidade__titulo">Entrada bloqueada — limite da unidade</h2>
                </div>
                <button type="button" class="va-modal-bloqueio-unidade__fechar" (click)="fecharModal()" aria-label="Fechar">
                  <app-icone nome="x" [tamanho]="20" />
                </button>
              </header>
              <div class="va-modal-bloqueio-unidade__corpo">
                <p class="va-modal-bloqueio-unidade__intro" *ngIf="ctx.mensagemPersonalizada">{{ ctx.textoIntro }}</p>
                <p class="va-modal-bloqueio-unidade__intro" *ngIf="!ctx.mensagemPersonalizada">
                  A unidade <strong>{{ ctx.unidadeRotulo }}</strong> já atingiu o limite de vagas. A entrada está bloqueada pela política do
                  condomínio.
                </p>
                <div class="va-modal-bloqueio-unidade__grade" role="group" aria-label="Resumo de ocupação">
                  <div class="va-modal-bloqueio-unidade__metrica">
                    <span class="va-modal-bloqueio-unidade__metrica-rotulo">
                      <app-icone nome="building" [tamanho]="16" /> Limite da unidade
                    </span>
                    <span class="va-modal-bloqueio-unidade__metrica-valor">{{ rotuloQuantidadeVagas(ctx.limiteVagas) }}</span>
                  </div>
                  <div class="va-modal-bloqueio-unidade__metrica">
                    <span class="va-modal-bloqueio-unidade__metrica-rotulo">
                      <app-icone nome="car" [tamanho]="16" /> Veículos presentes
                    </span>
                    <span class="va-modal-bloqueio-unidade__metrica-valor">{{ rotuloQuantidadeVeiculos(ctx.veiculosPresentes) }}</span>
                  </div>
                  <div class="va-modal-bloqueio-unidade__metrica va-modal-bloqueio-unidade__metrica--destaque">
                    <span class="va-modal-bloqueio-unidade__metrica-rotulo">
                      <app-icone nome="car" [tamanho]="16" /> Nova entrada
                    </span>
                    <span class="va-modal-bloqueio-unidade__metrica-valor">
                      + 1 veículo
                      <span class="va-modal-bloqueio-unidade__veiculo-detalhe">{{ ctx.placa }} · {{ ctx.veiculoResumo }}</span>
                    </span>
                  </div>
                </div>
                <ng-container *ngIf="limiteCapacidadeUi as cap">
                  <p class="va-modal-bloqueio-unidade__secao-titulo">Capacidade geral do condomínio</p>
                  <div class="va-modal-bloqueio-unidade__grade" role="group" aria-label="Capacidade geral">
                    <div class="va-modal-bloqueio-unidade__metrica">
                      <span class="va-modal-bloqueio-unidade__metrica-rotulo">
                        <app-icone nome="building" [tamanho]="16" /> Capacidade total
                      </span>
                      <span class="va-modal-bloqueio-unidade__metrica-valor">{{ rotuloQuantidadeVagas(cap.capacidadeGeral) }}</span>
                    </div>
                    <div class="va-modal-bloqueio-unidade__metrica">
                      <span class="va-modal-bloqueio-unidade__metrica-rotulo">
                        <app-icone nome="car" [tamanho]="16" /> Veículos presentes
                      </span>
                      <span class="va-modal-bloqueio-unidade__metrica-valor">{{ rotuloQuantidadeVeiculos(cap.veiculosPresentesGeral) }}</span>
                    </div>
                    <div class="va-modal-bloqueio-unidade__metrica va-modal-bloqueio-unidade__metrica--destaque">
                      <span class="va-modal-bloqueio-unidade__metrica-rotulo">
                        <app-icone nome="car" [tamanho]="16" /> Nova entrada
                      </span>
                      <span class="va-modal-bloqueio-unidade__metrica-valor">
                        + 1 veículo
                        <span class="va-modal-bloqueio-unidade__veiculo-detalhe">{{ cap.placa }} · {{ cap.veiculoResumo }}</span>
                      </span>
                    </div>
                  </div>
                </ng-container>
                <p class="va-modal-bloqueio-unidade__politica">
                  A política do condomínio está configurada para
                  <span class="va-modal-bloqueio-unidade__badge">{{ rotuloModoBadge(painel?.modoControleLimiteVagas) }}</span>
                </p>
                <p class="va-modal-bloqueio-unidade__aviso-permissao" *ngIf="!podeLiberacaoExcepcionalVeiculo" role="alert">
                  Você não possui permissão para liberação excepcional. Solicite a um responsável autorizado.
                </p>
                <p class="va-modal-bloqueio-unidade__pergunta" *ngIf="ctx.exibirPerguntaPadrao && podeLiberacaoExcepcionalVeiculo">
                  Deseja autorizar a liberação excepcional desta entrada? Esta ação será registrada em auditoria.
                </p>
              </div>
              <footer class="va-modal-bloqueio-unidade__rodape confirm-actions">
                <button type="button" class="btn-cancelar-modal" (click)="fecharModal()">Cancelar</button>
                <button
                  type="button"
                  class="btn-confirm-ok va-modal-bloqueio-unidade__confirmar"
                  (click)="confirmarEntradaPendente()"
                  [disabled]="!podeConfirmarModalBloqueioF2()"
                >
                  <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="processandoEntrada" aria-hidden="true"></span>
                  <app-icone *ngIf="!processandoEntrada" nome="shield-check" [tamanho]="16" aria-hidden="true" />
                  <span>{{ processandoEntrada ? 'Processando…' : 'Autorizar liberação excepcional' }}</span>
                  <kbd
                    class="va-modal-atalho-f2"
                    [class.va-modal-atalho-f2--oculto]="!podeLiberacaoExcepcionalVeiculo"
                    aria-hidden="true"
                  >F2</kbd>
                </button>
              </footer>
            }
          }
          @case ('confirmar-entrada') {
            <header class="va-modal-sge__topo">
              <div class="va-modal-sge__titulo-grupo">
                <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--alerta" aria-hidden="true">
                  <app-icone nome="alert" [tamanho]="22" />
                </span>
                <h2 id="va-modal-titulo" class="va-modal-sge__titulo">Confirmar entrada</h2>
              </div>
            </header>
            <div class="modal-sge-form__corpo va-modal-sge__corpo">
              <p class="va-modal-sge__texto">{{ modal.mensagem }}</p>
            </div>
            <footer class="modal-sge-form__rodape va-modal-sge__rodape">
              <button type="button" class="btn-cancelar-modal" (click)="fecharModal()" [disabled]="processandoEntrada">Cancelar</button>
              <button type="button" class="btn-confirm-ok" (click)="confirmarEntradaPendente()" [disabled]="!podeConfirmarModalEntradaF2()">
                <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="processandoEntrada" aria-hidden="true"></span>
                <span>{{ processandoEntrada ? 'Processando…' : 'Confirmar entrada' }}</span>
                <kbd class="va-modal-atalho-f2" aria-hidden="true">F2</kbd>
              </button>
            </footer>
          }
          @case ('confirmar-saida') {
            <header class="va-modal-sge__topo">
              <div class="va-modal-sge__titulo-grupo">
                <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--info" aria-hidden="true">
                  <app-icone nome="upload" [tamanho]="22" />
                </span>
                <h2 id="va-modal-titulo" class="va-modal-sge__titulo">Confirmar saída</h2>
              </div>
            </header>
            <div class="modal-sge-form__corpo va-modal-sge__corpo">
              <p class="va-modal-sge__texto">Confirme a saída do veículo abaixo.</p>
              <p class="va-modal-sge__destaque-veiculo">
                {{ modal.placa }}
                <span>{{ modal.resumo }} · {{ modal.unidadeRotulo }}</span>
              </p>
            </div>
            <footer class="modal-sge-form__rodape va-modal-sge__rodape">
              <button type="button" class="btn-cancelar-modal" (click)="fecharModal()" [disabled]="processandoSaida">Cancelar</button>
              <button type="button" class="btn-confirm-ok" (click)="confirmarSaidaPendente()" [disabled]="processandoSaida">
                <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="processandoSaida" aria-hidden="true"></span>
                <span>{{ processandoSaida ? 'Processando…' : 'Registrar saída' }}</span>
                <kbd class="va-modal-atalho-f2" aria-hidden="true">F2</kbd>
              </button>
            </footer>
          }
          @case ('confirmar-saida-avulsa') {
            <header class="va-modal-sge__topo">
              <div class="va-modal-sge__titulo-grupo">
                <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--alerta" aria-hidden="true">
                  <app-icone nome="alert" [tamanho]="22" />
                </span>
                <h2 id="va-modal-titulo" class="va-modal-sge__titulo">Saída sem entrada registrada</h2>
              </div>
            </header>
            <div class="modal-sge-form__corpo va-modal-sge__corpo">
              <p class="va-modal-sge__texto">
                Não há entrada registrada para este veículo no condomínio. A saída será lançada apenas no histórico, sem reabrir ocupação de vaga.
              </p>
              <p class="va-modal-sge__destaque-veiculo">
                {{ modal.placa }}
                <span>{{ modal.resumo }} · {{ modal.unidadeRotulo }} · {{ modal.finalidadeRotulo }}</span>
              </p>
            </div>
            <footer class="modal-sge-form__rodape va-modal-sge__rodape">
              <button type="button" class="btn-cancelar-modal" (click)="fecharModal()" [disabled]="processandoSaida">Cancelar</button>
              <button type="button" class="btn-confirm-ok" (click)="confirmarSaidaAvulsaPendente()" [disabled]="processandoSaida">
                <span class="lst-btn-spinner lst-btn-spinner--icone" *ngIf="processandoSaida" aria-hidden="true"></span>
                <span>{{ processandoSaida ? 'Processando…' : 'Registrar saída' }}</span>
                <kbd class="va-modal-atalho-f2" aria-hidden="true">F2</kbd>
              </button>
            </footer>
          }
          @case ('cancelar-entrada') {
            @switch (modal.fase) {
              @case ('confirmar') {
                <header class="va-modal-sge__topo">
                  <div class="va-modal-sge__titulo-grupo">
                    <span class="va-modal-sge__icone-circulo va-modal-sge__icone-circulo--alerta" aria-hidden="true">
                      <app-icone nome="undo-2" [tamanho]="22" />
                    </span>
                    <h2 id="va-modal-titulo" class="va-modal-sge__titulo">Cancelar entrada</h2>
                  </div>
                </header>
                <div class="modal-sge-form__corpo va-modal-sge__corpo">
                  <p class="va-modal-sge__texto">Informe a justificativa do cancelamento da entrada.</p>
                  <p class="va-modal-sge__destaque-veiculo">
                    {{ cancelamentoAlvo?.placa }}
                    <span *ngIf="cancelamentoAlvo as alvo">{{ resumoPresente(alvo) }}</span>
                  </p>
                  <label class="sr-only" for="va-justificativa-cancelamento">Justificativa do cancelamento</label>
                  <textarea
                    id="va-justificativa-cancelamento"
                    rows="3"
                    [(ngModel)]="justificativaCancelamento"
                    class="va-modal-sge__campo-justificativa"
                  ></textarea>
                  <p class="va-modal-sge__ajuda-campo" [class.va-modal-sge__ajuda-campo--invalido]="justificativaCancelamentoTocada && !justificativaCancelamentoValida">
                    Mínimo de 3 caracteres (obrigatório).
                  </p>
                </div>
                <footer class="modal-sge-form__rodape va-modal-sge__rodape">
                  <button type="button" class="btn-cancelar-modal" (click)="fecharModal()">Voltar</button>
                  <button
                    type="button"
                    class="btn-confirm-danger"
                    (click)="confirmarCancelamentoEntrada()"
                    [disabled]="!justificativaCancelamentoValida"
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
                    <h2 id="va-modal-titulo" class="va-modal-sge__titulo">Cancelar entrada</h2>
                  </div>
                </header>
                <div class="modal-sge-form__corpo va-modal-processamento" aria-busy="true" aria-live="polite">
                  <span class="lst-btn-spinner lst-btn-spinner--grade" aria-hidden="true"></span>
                  <p class="va-modal-processamento__titulo">Cancelando entrada...</p>
                  <p class="va-modal-processamento__sub">Aguarde a conclusão da operação.</p>
                </div>
              }
              @case ('conclusao') {
                <header class="captura-modal__topo va-modal-sucesso__topo">
                  <div class="va-modal-sucesso__titulo-grupo">
                    <span class="va-modal-sucesso__icone" aria-hidden="true">
                      <app-icone nome="check-circle" [tamanho]="22" />
                    </span>
                    <h2 id="va-modal-titulo" class="va-modal-sucesso__titulo">{{ modal.titulo }}</h2>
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
        }
      </div>
    </div>
  }

  @if (modalCadastroVeiculoAberto) {
    <div
      class="confirm-overlay va-cadastro-veiculo-overlay"
      appAnexarAoBody
      tabindex="-1"
      role="presentation"
      (keydown.escape)="fecharModalCadastroVeiculo()"
    >
      <div
        class="confirm-modal modal-sge-form va-modal va-modal-sge va-modal-cadastro-veiculo"
        role="dialog"
        aria-modal="true"
        aria-labelledby="va-cadastro-veiculo-titulo"
        [style]="estiloModalCadastroVeiculo"
        (click)="$event.stopPropagation()"
      >
        <header class="va-modal-sge__topo">
          <h2 id="va-cadastro-veiculo-titulo" class="va-modal-sge__titulo">Novo veículo</h2>
          <button
            type="button"
            class="va-modal-sge__fechar"
            (click)="fecharModalCadastroVeiculo()"
            aria-label="Fechar"
          >
            <app-icone nome="x" [tamanho]="18" />
          </button>
        </header>
        <div class="va-modal-cadastro-veiculo__corpo" [style]="estiloCorpoModalCadastroVeiculo">
          <app-veiculo-form
            [incorporadoNoPainel]="true"
            [placaInicialPainel]="placaBusca"
            [placaChavePrevalidadaPainel]="placaChavePrevalidadaModalCadastro"
            [focarSelecionarPlacaPainel]="focarSelecionarPlacaModalCadastro"
            (painelEncerrado)="aoEncerrarModalCadastroVeiculo($event)"
          />
        </div>
      </div>
    </div>
  }
  `,
})
export class VeiculoAcessoPainelComponent implements OnInit, AfterViewInit {
  @ViewChild('placaInput') placaInput?: ElementRef<HTMLInputElement>;
  @ViewChild('finalidadeSelect') finalidadeSelect?: ElementRef<HTMLSelectElement>;
  @ViewChild('comboUnidadeEntrada') comboUnidadeEntrada?: ComboboxCustomizadaComponent;
  @ViewChild('modalOverlay') modalOverlay?: ElementRef<HTMLElement>;

  painel: VeiculoPainel | null = null;
  presentes: Presente[] = [];
  placaBusca = '';
  resultadoPesquisa: VeiculoAcessoPesquisa | null = null;
  pesquisando = false;
  atualizandoPainel = false;
  carregamentoInicialPainel = true;
  erroCarregamentoPainel: string | null = null;
  readonly skeletonTres = [0, 1, 2];
  readonly skeletonQuatro = [0, 1, 2, 3];
  modalCadastroVeiculoAberto = false;
  placaChavePrevalidadaModalCadastro: string | null = null;
  focarSelecionarPlacaModalCadastro = false;
  /** Última ficha válida exibida; mantida durante nova pesquisa para estabilidade do layout. */
  veiculoFichaVisual: VeiculoDetalhe | null = null;
  readonly estiloModalCadastroVeiculo: Record<string, string> = {
    width: 'min(920px, calc(100vw - 32px))',
    maxWidth: 'min(920px, calc(100vw - 32px))',
    maxHeight: 'min(92dvh, 900px)',
    display: 'flex',
    flexDirection: 'column',
  };
  readonly estiloCorpoModalCadastroVeiculo: Record<string, string> = {
    flex: '1 1 auto',
    minHeight: '0',
    overflow: 'auto',
    padding: '0 16px 16px',
    boxSizing: 'border-box',
  };
  processandoEntrada = false;
  processandoSaida = false;
  finalidadeEntrada: number | null = null;
  idUnidadeEntrada: number | null = null;
  opcoesUnidade: ComboboxOption[] = [];
  readonly finalidades = FINALIDADE_ENTRADA_OPCOES;
  readonly permissionKey = 'VEICULOACESSO';
  modal: ModalOperacao | null = null;
  private entradaPendente: VeiculoEntradaRequest | null = null;
  cancelamentoAlvo: Presente | null = null;
  justificativaCancelamento = '';
  justificativaCancelamentoTocada = false;
  cancelando = false;
  private saidaPendente:
    | { modo: 'normal'; presente: Presente; limparPesquisaAposSucesso: boolean }
    | { modo: 'avulsa'; limparPesquisaAposSucesso: boolean }
    | null = null;
  limiteUnidadeUi: LimiteUnidadeUiContext | null = null;
  limiteCapacidadeUi: LimiteCapacidadeUiContext | null = null;
  feedbackOperacional: FeedbackOperacional = {
    tom: 'neutro',
    titulo: VeiculoAcessoPainelComponent.FEEDBACK_ORIENTACAO_TITULO,
    detalhe: VeiculoAcessoPainelComponent.FEEDBACK_ORIENTACAO_DETALHE,
  };
  /** Placa normalizada da última pesquisa concluída com sucesso (invalida resultado ao editar). */
  private placaUltimaPesquisa: string | null = null;
  private etapaProcessamento: EtapaProcessamentoVeiculo | null = null;
  private operacaoEntradaSeq = 0;
  private pesquisaSeq = 0;
  private operacaoCancelamentoSeq = 0;
  /** Evita que a limpeza programática da placa após movimentação dispare invalidação de feedback. */
  private ignorarAlteracaoPlacaProgramatica = false;
  private placaCampoSincronizada = '';
  private static readonly FEEDBACK_ORIENTACAO_TITULO = 'Aguardando pesquisa';
  private static readonly FEEDBACK_ORIENTACAO_DETALHE =
    'Informe a placa do veículo para consultar sua situação.';
  private static readonly FEEDBACK_ERRO_TITULO = 'Não foi possível concluir a operação';
  private static readonly FEEDBACK_MOVIMENTACAO_SUCESSO_DETALHE =
    'A movimentação do veículo foi registrada.';
  /** Encadeia ação contextual (entrada/saída) quando Enter dispara pesquisa + operação em sequência. */
  private acaoContextualAposPesquisa = false;
  /** Enter na combo aberta seleciona o item e ainda emite enterAvancar — não disparar a operação. */
  private ignorarEnterAvancarAposSelecaoUnidade = false;
  private static readonly TIMEOUT_HTTP_MS = 90_000;

  constructor(
    private service: VeiculoAcessoService,
    private unidadeService: UnidadeService,
    private permissions: PermissionService,
    private cdr: ChangeDetectorRef,
    private toast: ToastService,
  ) {}

  rotuloModo = rotuloModoControle;
  rotuloFinalidade = rotuloFinalidadeEntrada;
  rotuloCor = rotuloCorVeiculo;

  get veiculoPesquisa() {
    return this.resultadoPesquisa?.veiculo ?? null;
  }

  get unidadeObrigatoria(): boolean {
    return finalidadeExigeUnidade(this.finalidadeEntrada);
  }

  /** Bloqueia pesquisa/entrada/saída durante operações do usuário (não inclui refresh do painel). */
  get bloqueioOperacaoPrincipal(): boolean {
    return this.pesquisando || this.processandoEntrada || this.processandoSaida || this.cancelando;
  }

  get iconeFeedbackOperacional(): string {
    switch (this.feedbackOperacional.tom) {
      case 'sucesso':
        return 'check-circle';
      case 'alerta':
        return 'alert';
      case 'erro':
        return 'alert';
      case 'neutro':
        return this.feedbackOperacional.titulo === 'Veículo localizado' ? 'check-circle' : 'search';
      default:
        return 'info';
    }
  }

  get rotuloCapacidadeCard(): string {
    const cap = this.painel?.capacidadeGeral;
    if (cap == null) return 'Não configurada';
    return cap === 1 ? '1 vaga' : `${cap} vagas`;
  }

  get rotuloVagasLivres(): string {
    const cap = this.painel?.capacidadeGeral;
    if (cap == null) return '—';
    const livres = cap - (this.painel?.presentesTotal ?? 0);
    return String(Math.max(livres, 0));
  }

  get capacidadeExcedida(): boolean {
    const cap = this.painel?.capacidadeGeral;
    return cap != null && (this.painel?.presentesTotal ?? 0) > cap;
  }

  get fichaComDados(): boolean {
    return !!this.veiculoPesquisa && !this.resultadoPesquisa?.exigeCadastro;
  }

  get fichaIdentificacaoVisivel(): boolean {
    return !!this.veiculoRefFicha();
  }

  veiculoRefFicha(): VeiculoDetalhe | null {
    if (this.veiculoPesquisa && !this.resultadoPesquisa?.exigeCadastro) {
      return this.veiculoPesquisa;
    }
    if (this.pesquisando && this.veiculoFichaVisual) {
      return this.veiculoFichaVisual;
    }
    return null;
  }

  get exibirPlacaFicha(): string {
    return this.veiculoRefFicha()?.placa ?? '—';
  }

  get exibirFabricanteModeloFicha(): string {
    const v = this.veiculoRefFicha();
    if (!v) return '—';
    return descricaoModeloVeiculo(v) || '—';
  }

  get exibirCorRotuloFicha(): string {
    const v = this.veiculoRefFicha();
    if (!v) return '—';
    return this.rotuloCor(v.cor);
  }

  estiloAmostraCorFicha(): Record<string, string> {
    return estiloAmostraCorVeiculo(this.veiculoRefFicha()?.cor);
  }

  private rotuloUnidadeFicha(): string {
    const v = this.veiculoRefFicha();
    if (!v) return '—';
    const mov = this.presentePesquisa();
    if (mov?.unidadeRotulo) return mov.unidadeRotulo;
    return v.unidadeRotulo?.trim() || '—';
  }

  get unidadePrincipalFicha(): string {
    if (!this.fichaIdentificacaoVisivel) return '—';
    return parseUnidadeRotuloFichaVeicular(this.rotuloUnidadeFicha()).principal;
  }

  get unidadeBlocoFicha(): string | null {
    if (!this.fichaIdentificacaoVisivel) return null;
    return parseUnidadeRotuloFichaVeicular(this.rotuloUnidadeFicha()).bloco;
  }

  get unidadeBlocoLinhaFicha(): string {
    return this.unidadeBlocoFicha ?? '\u200b';
  }

  get metaTipoExibicao(): string {
    if (!this.fichaIdentificacaoVisivel) return '—';
    return this.veiculoRefFicha()?.tipoNome || '—';
  }

  get metaEntradaTemDadosFicha(): boolean {
    const v = this.veiculoRefFicha();
    if (!v?.presente) return false;
    const mov = this.presentePesquisa();
    return !!mov?.dataHoraEntrada;
  }

  get metaEntradaDataFicha(): string {
    const mov = this.presentePesquisa();
    return mov?.dataHoraEntrada ? this.formatarDataHora(mov.dataHoraEntrada) : '—';
  }

  get metaEntradaRelativoFicha(): string | null {
    const mov = this.presentePesquisa();
    if (!mov?.dataHoraEntrada) return null;
    return this.rotuloTempoDesde(mov.dataHoraEntrada);
  }

  rotuloStatusPillFicha(): string {
    const v = this.veiculoRefFicha();
    if (!v) return '—';
    if (!v.ativo) return 'Cadastro inativo';
    if (v.presente) return 'Veículo presente';
    return 'Disponível para entrada';
  }

  /** Habilita edição de finalidade/unidade (somente veículo disponível para entrada). */
  get podeEditarCamposEntrada(): boolean {
    return this.fichaComDados && !this.veiculoPesquisa!.presente && this.veiculoPesquisa!.ativo && this.podeAlterar;
  }

  get podeOperarEntrada(): boolean {
    return this.podeEditarCamposEntrada && this.camposEntradaObrigatoriosPreenchidos();
  }

  private finalidadeSelecionada(): boolean {
    return this.finalidadeEntrada != null && this.finalidadeEntrada > 0;
  }

  private camposEntradaObrigatoriosPreenchidos(): boolean {
    if (!this.finalidadeSelecionada()) return false;
    if (this.unidadeObrigatoria && this.idUnidadeEntrada == null) return false;
    return true;
  }

  get podeOperarSaidaNormal(): boolean {
    return this.fichaComDados && !!this.veiculoPesquisa?.presente && this.podeAlterar;
  }

  get podeSaidaAvulsa(): boolean {
    return this.permissions.can('VEICULOSAIDAAVULSA', 'Incluir');
  }

  get podeOperarSaidaAvulsa(): boolean {
    return (
      this.fichaComDados &&
      !!this.veiculoPesquisa &&
      !this.veiculoPesquisa.presente &&
      this.veiculoPesquisa.ativo &&
      this.podeAlterar &&
      this.podeSaidaAvulsa &&
      this.camposEntradaObrigatoriosPreenchidos()
    );
  }

  get podeOperarSaida(): boolean {
    return this.podeOperarSaidaNormal || this.podeOperarSaidaAvulsa;
  }

  rotuloStatusPill(): string {
    if (this.resultadoPesquisa?.exigeCadastro) return 'Não cadastrado';
    const v = this.veiculoPesquisa;
    if (!v) return '—';
    if (!v.ativo) return 'Cadastro inativo';
    if (v.presente) return 'Veículo presente';
    return 'Disponível para entrada';
  }

  descricaoVeiculo(v: VeiculoDetalhe): string {
    const modelo = v.descricaoModelo?.trim() || `${v.fabricanteNome} ${v.modeloNome}`.trim();
    const cor = this.rotuloCor(v.cor);
    if (!modelo) return cor !== '—' ? cor : '—';
    return cor !== '—' ? `${modelo} — ${cor}` : modelo;
  }

  presentePesquisa(): Presente | null {
    const v = this.veiculoRefFicha();
    if (!v?.presente) return null;
    return this.presentes.find(p => p.idVeiculo === v.idVeiculo) ?? null;
  }

  formatarDataEntrada = formatarDataVeiculoApi;
  formatarHoraEntrada = formatarHoraVeiculoApi;

  rotuloTempoDesde(dataIso: string): string | null {
    const entrada = parseDataHoraOperacaoVeiculoApi(dataIso);
    if (!entrada) return null;
    const minutos = Math.max(0, Math.floor((Date.now() - entrada.getTime()) / 60_000));
    if (minutos < 1) return 'há poucos instantes';
    if (minutos < 60) return minutos === 1 ? 'há 1 min' : `há ${minutos} min`;
    const horas = Math.floor(minutos / 60);
    return horas === 1 ? 'há 1 h' : `há ${horas} h`;
  }

  contagemVeiculosPresentes(total: number): string {
    return this.rotuloQuantidadeVeiculos(total);
  }

  rotuloQuantidadeVagas(quantidade: number | null | undefined): string {
    if (quantidade == null || quantidade < 0) return '—';
    return quantidade === 1 ? '1 vaga' : `${quantidade} vagas`;
  }

  rotuloQuantidadeVeiculos(quantidade: number): string {
    return quantidade === 1 ? '1 veículo' : `${quantidade} veículos`;
  }

  rotuloModoBadge(modo: number | null | undefined): string {
    return this.rotuloModo(modo).replace(/\.\s*$/, '');
  }

  resumoPresente(p: Presente): string {
    const modelo = p.descricaoModelo?.trim();
    const cor = this.rotuloCor(p.cor);
    if (modelo && cor !== '—') return `${modelo} — ${cor}`;
    return modelo || cor || '—';
  }

  formatarDataHora(iso: string): string {
    const txt = formatarDataHoraVeiculoApi(iso);
    if (txt === '—') return txt;
    return txt.replace(/(\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2})/, '$1 às $2');
  }

  get modalAriaTitulo(): string {
    return 'va-modal-titulo';
  }

  get podeAlterar(): boolean {
    return this.permissions.can(this.permissionKey, 'Alterar');
  }

  get podeIncluirVeiculo(): boolean {
    return this.permissions.can('VEICULO', 'Incluir');
  }

  abrirModalCadastroVeiculo(): void {
    if (!this.podeIncluirVeiculo) return;
    const prevalidar = !!this.resultadoPesquisa?.exigeCadastro;
    const chave = prevalidar ? chaveComparacaoPlaca(this.placaBusca) : '';
    this.placaChavePrevalidadaModalCadastro = prevalidar && chave ? chave : null;
    this.focarSelecionarPlacaModalCadastro = true;
    this.modalCadastroVeiculoAberto = true;
  }

  fecharModalCadastroVeiculo(): void {
    this.modalCadastroVeiculoAberto = false;
    this.placaChavePrevalidadaModalCadastro = null;
    this.focarSelecionarPlacaModalCadastro = false;
  }

  aoEncerrarModalCadastroVeiculo(resultado: 'cancelado' | 'salvo'): void {
    this.modalCadastroVeiculoAberto = false;
    this.placaChavePrevalidadaModalCadastro = null;
    this.focarSelecionarPlacaModalCadastro = false;
    if (resultado === 'salvo' && this.placaBusca.trim()) {
      this.pesquisarPlaca();
    }
    if (!this.bloqueioOperacaoPrincipal && this.etapaProcessamento == null) {
      this.focarPlaca();
    }
  }

  get podeCancelarEntrada(): boolean {
    return this.permissions.can('VEICULOCANCELAMENTOENTRADA', 'Excluir');
  }

  get podeLiberacaoExcepcionalVeiculo(): boolean {
    return this.permissions.can('VEICULOLIBERACAOEXCEPCIONAL', 'Incluir');
  }

  private rotuloUnidadeEntradaAtual(): string {
    if (this.idUnidadeEntrada == null) return this.veiculoPesquisa?.unidadeRotulo?.trim() || '—';
    const op = this.opcoesUnidade.find(o => o.value === this.idUnidadeEntrada);
    return op?.label?.trim() || '—';
  }

  private definirFeedback(tom: FeedbackTomOperacional, titulo: string, detalhe = ''): void {
    this.feedbackOperacional = { tom, titulo, detalhe };
  }

  private restaurarFeedbackOrientacao(): void {
    if (this.etapaProcessamento != null) return;
    this.definirFeedback(
      'neutro',
      VeiculoAcessoPainelComponent.FEEDBACK_ORIENTACAO_TITULO,
      VeiculoAcessoPainelComponent.FEEDBACK_ORIENTACAO_DETALHE,
    );
  }

  private exibirFeedbackResultadoPesquisa(): void {
    if (this.etapaProcessamento != null) return;
    const r = this.resultadoPesquisa;
    if (!r) {
      this.restaurarFeedbackOrientacao();
      return;
    }
    if (r.exigeCadastro) {
      this.exibirFeedbackOperacionalAlerta(
        'Veículo não cadastrado',
        'Utilize a opção Cadastrar veículo para prosseguir.',
      );
      return;
    }
    const v = r.veiculo;
    if (!v) {
      this.restaurarFeedbackOrientacao();
      return;
    }
    if (!v.ativo) {
      this.exibirFeedbackOperacionalAlerta(
        'Veículo localizado',
        'Cadastro inativo. Não é possível registrar movimentação.',
      );
      return;
    }
    if (v.presente) {
      this.definirFeedback(
        'sucesso',
        'Veículo localizado',
        'Veículo presente no condomínio. Disponível para registro de saída.',
      );
      return;
    }
    this.definirFeedback(
      'neutro',
      'Veículo localizado',
      'Veículo não presente. Disponível para registro de entrada.',
    );
  }

  private sincronizarFeedbackComEtapa(): void {
    switch (this.etapaProcessamento) {
      case 'pesquisa':
        this.definirFeedback(
          'processamento',
          'Pesquisando veículo…',
          'Consultando os registros do condomínio.',
        );
        return;
      case 'verificacao-entrada':
        this.definirFeedback('processamento', 'Registrando entrada…', 'Aguarde a conclusão da operação.');
        return;
      case 'entrada':
        this.definirFeedback('processamento', 'Registrando entrada…', 'Aguarde a conclusão da operação.');
        return;
      case 'saida':
        this.definirFeedback('processamento', 'Registrando saída…', 'Aguarde a conclusão da operação.');
        return;
      case 'cancelamento':
        this.definirFeedback('processamento', 'Cancelando entrada…', 'Aguarde a conclusão da operação.');
        return;
      default:
        return;
    }
  }

  private exibirFeedbackOperacionalSucesso(titulo: string, detalhe: string): void {
    this.definirFeedback('sucesso', titulo, detalhe);
    this.focarPlaca();
  }

  private exibirFeedbackOperacionalErro(motivo: string): void {
    this.definirFeedback('erro', VeiculoAcessoPainelComponent.FEEDBACK_ERRO_TITULO, motivo);
    this.focarPlaca();
  }

  private exibirFeedbackOperacionalAlerta(titulo: string, detalhe: string): void {
    this.definirFeedback('alerta', titulo, detalhe);
  }

  get justificativaCancelamentoValida(): boolean {
    return this.justificativaCancelamento.trim().length >= 3;
  }

  ngOnInit(): void {
    this.recarregarPainel();
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.opcoesUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => !!o)
        .map(o => ({ value: o.value, label: o.label }));
    });
  }

  ngAfterViewInit(): void {
    this.focarPlaca();
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== 'F2' || event.repeat || !this.modal) return;
    this.onAtalhoF2Modal(event);
  }

  selecionarConteudoPlaca(): void {
    const el = this.placaInput?.nativeElement;
    if (el) {
      queueMicrotask(() => el.select());
    }
  }

  onPlacaEnter(event: Event): void {
    const tecla = event as KeyboardEvent;
    tecla.preventDefault();
    if (tecla.repeat) return;
    if (this.modal) return;

    if (this.bloqueioOperacaoPrincipal) {
      if (this.pesquisando) {
        this.acaoContextualAposPesquisa = true;
      }
      return;
    }

    this.executarAcaoContextualAposPlaca();
  }

  onEnterContextualAposPesquisa(event: Event): void {
    const tecla = event as KeyboardEvent;
    tecla.preventDefault();
    if (tecla.repeat || this.modal || this.bloqueioOperacaoPrincipal) return;
    if (!this.fichaComDados) return;
    this.executarAcaoContextualAposPlaca();
  }

  onUnidadeEntradaAlterada(): void {
    this.ignorarEnterAvancarAposSelecaoUnidade = true;
    setTimeout(() => {
      this.ignorarEnterAvancarAposSelecaoUnidade = false;
    }, 0);
  }

  /** Combo fechada: Enter avança para a ação contextual. Combo aberta: só seleciona o item. */
  onUnidadeEnterAvancar(): void {
    if (this.ignorarEnterAvancarAposSelecaoUnidade) {
      this.ignorarEnterAvancarAposSelecaoUnidade = false;
      return;
    }
    if (this.modal || this.bloqueioOperacaoPrincipal) return;
    if (!this.fichaComDados) return;
    this.executarAcaoContextualAposPlaca();
  }

  private executarAcaoContextualAposPlaca(): void {
    const placaNorm = this.placaBusca.trim().toUpperCase();
    const precisaPesquisar =
      !placaNorm || this.placaUltimaPesquisa == null || placaNorm !== this.placaUltimaPesquisa;

    if (this.resultadoPesquisa?.exigeCadastro) {
      if (precisaPesquisar) this.pesquisarPlaca();
      return;
    }

    if (precisaPesquisar) {
      this.pesquisarPlaca();
      return;
    }

    if (!this.fichaComDados) return;

    if (this.podeOperarSaidaNormal) {
      this.registrarSaidaVeiculoPesquisa();
      return;
    }

    if (this.podeEditarCamposEntrada) {
      if (!this.finalidadeSelecionada()) {
        this.focarFinalidade(true);
        return;
      }
      if (this.unidadeObrigatoria && this.idUnidadeEntrada == null) {
        this.focarUnidadeEntrada(true);
        return;
      }
      if (this.podeOperarEntrada) {
        this.registrarEntrada();
        return;
      }
    }
  }

  private tentarAcaoContextualAposPesquisaConcluida(): void {
    if (!this.acaoContextualAposPesquisa) return;
    this.acaoContextualAposPesquisa = false;
    queueMicrotask(() => {
      if (this.modal || this.bloqueioOperacaoPrincipal) return;
      this.executarAcaoContextualAposPlaca();
    });
  }

  onPlacaAlterada(): void {
    const maiuscula = entradaPlacaEmMaiusculas(this.placaBusca);
    if (maiuscula !== this.placaBusca) {
      this.placaBusca = maiuscula;
    }
    const atual = this.placaBusca.trim().toUpperCase();
    if (this.ignorarAlteracaoPlacaProgramatica) {
      this.placaCampoSincronizada = atual;
      return;
    }
    if (atual === this.placaCampoSincronizada) return;
    this.placaCampoSincronizada = atual;

    if (this.etapaProcessamento === 'pesquisa' || this.pesquisando) {
      this.pesquisaSeq++;
      this.pesquisando = false;
      this.etapaProcessamento = null;
      this.resultadoPesquisa = null;
      this.placaUltimaPesquisa = null;
      this.veiculoFichaVisual = null;
      this.redefinirCamposEntradaVazios();
      this.restaurarFeedbackOrientacao();
      return;
    }

    const pesquisaAnterior =
      this.placaUltimaPesquisa != null && atual !== this.placaUltimaPesquisa;
    if (pesquisaAnterior || this.resultadoPesquisa != null) {
      this.pesquisaSeq++;
      this.resultadoPesquisa = null;
      this.placaUltimaPesquisa = null;
      this.veiculoFichaVisual = null;
      this.redefinirCamposEntradaVazios();
    }
    if (this.etapaProcessamento == null && !this.bloqueioOperacaoPrincipal) {
      this.restaurarFeedbackOrientacao();
    }
  }

  private recarregarPainel(aposConcluir?: () => void): void {
    this.atualizandoPainel = true;
    this.service
      .painelOperacional()
      .pipe(
        finalize(() => {
          this.atualizandoPainel = false;
        }),
      )
      .subscribe({
        next: dto => {
          this.painel = dto.painel;
          this.presentes = dto.presentes;
          this.erroCarregamentoPainel = null;
          this.carregamentoInicialPainel = false;
          this.aplicarCamposEntradaParaPesquisa();
          aposConcluir?.();
        },
        error: e => {
          const msg = mensagemErroApi(e);
          if (this.carregamentoInicialPainel) {
            this.erroCarregamentoPainel = msg;
            this.painel = null;
            this.presentes = [];
            this.carregamentoInicialPainel = false;
            return;
          }
          this.exibirFeedbackOperacionalErro(msg);
        },
      });
  }

  pesquisarPlaca(): void {
    const placa = this.placaBusca.trim();
    if (!placa || this.bloqueioOperacaoPrincipal) return;
    this.acaoContextualAposPesquisa = false;
    this.placaCampoSincronizada = placa.toUpperCase();
    const pesquisaSeq = ++this.pesquisaSeq;
    this.etapaProcessamento = 'pesquisa';
    this.sincronizarFeedbackComEtapa();
    this.pesquisando = true;
    this.resultadoPesquisa = null;
    this.placaUltimaPesquisa = null;
    const placaNorm = placa.toUpperCase();
    this.service
      .pesquisa(placa)
      .pipe(
        timeout(VeiculoAcessoPainelComponent.TIMEOUT_HTTP_MS),
        take(1),
        finalize(() => {
          if (pesquisaSeq !== this.pesquisaSeq) return;
          this.pesquisando = false;
          if (this.etapaProcessamento === 'pesquisa') {
            this.etapaProcessamento = null;
          }
          if (
            !this.acaoContextualAposPesquisa &&
            this.etapaProcessamento == null &&
            !this.modalCadastroVeiculoAberto
          ) {
            this.focarPlaca();
          }
        }),
      )
      .subscribe({
        next: r => {
          if (pesquisaSeq !== this.pesquisaSeq) return;
          this.resultadoPesquisa = r;
          if (r.veiculo && !r.exigeCadastro) {
            this.veiculoFichaVisual = r.veiculo;
          } else {
            this.veiculoFichaVisual = null;
          }
          this.placaUltimaPesquisa = placaNorm;
          this.definirPlacaBuscaProgramatica(placaNorm);
          this.aplicarCamposEntradaParaPesquisa();
          this.encerrarEtapaPesquisaSeAtual(pesquisaSeq);
          if (!this.acaoContextualAposPesquisa) {
            this.exibirFeedbackResultadoPesquisa();
          }
          this.tentarAcaoContextualAposPesquisaConcluida();
        },
        error: e => {
          if (pesquisaSeq !== this.pesquisaSeq) return;
          this.acaoContextualAposPesquisa = false;
          this.encerrarEtapaPesquisaSeAtual(pesquisaSeq);
          const msg =
            e instanceof TimeoutError
              ? 'A pesquisa excedeu o tempo limite. Tente novamente.'
              : mensagemErroApi(e);
          this.exibirFeedbackOperacionalErro(msg);
        },
      });
  }

  private montarEntradaBase(): VeiculoEntradaRequest | null {
    const v = this.veiculoPesquisa;
    if (!v) return null;
    if (!this.finalidadeSelecionada()) {
      this.exibirFeedbackOperacionalErro('Selecione a finalidade da entrada.');
      return null;
    }
    if (this.unidadeObrigatoria && this.idUnidadeEntrada == null) {
      this.exibirFeedbackOperacionalErro('Informe a unidade para esta finalidade de entrada.');
      return null;
    }
    return {
      idVeiculo: v.idVeiculo,
      finalidadeEntrada: this.finalidadeEntrada!,
      idUnidade: this.idUnidadeEntrada,
      confirmarAlertaUnidade: false,
      confirmarAlertaCapacidade: false,
      confirmarLiberacaoExcepcional: false,
    };
  }

  registrarEntrada(): void {
    if (this.bloqueioOperacaoPrincipal) return;
    const base = this.montarEntradaBase();
    if (!base) return;
    const seq = ++this.operacaoEntradaSeq;
    this.iniciarVerificacaoEntrada();
    this.service
      .preChecarEntrada(base)
      .pipe(
        timeout(VeiculoAcessoPainelComponent.TIMEOUT_HTTP_MS),
        take(1),
      )
      .subscribe({
        next: r => {
          if (seq !== this.operacaoEntradaSeq) return;
          this.encerrarVerificacaoEntrada();
          const acao = acaoAposPreChecagemEntrada(r);
          switch (acao.tipo) {
            case 'executar-entrada':
              this.executarEntrada(base, seq);
              return;
            case 'modal-alerta-unidade':
              this.entradaPendente = this.aplicarConfirmacaoPendencias(base, r);
              this.abrirModalLimiteUnidade(r, false);
              return;
            case 'modal-bloqueio-unidade':
              this.entradaPendente = this.aplicarConfirmacaoPendencias(base, r);
              this.abrirModalLimiteUnidade(r, true);
              return;
            case 'modal-alerta-capacidade':
              this.entradaPendente = this.aplicarConfirmacaoPendencias(base, r);
              this.abrirModalCapacidadeGeral(r);
              return;
            case 'modal-confirmar-entrada':
              this.entradaPendente = this.aplicarConfirmacaoPendencias(base, r);
              this.limiteUnidadeUi = null;
              this.limiteCapacidadeUi = null;
              this.modal = { tipo: 'confirmar-entrada', mensagem: r.mensagem };
              this.focarOverlayModal();
              return;
            case 'erro':
              this.exibirFeedbackEntradaBloqueada(acao.mensagem);
              return;
          }
        },
        error: e => {
          if (seq !== this.operacaoEntradaSeq) return;
          this.encerrarVerificacaoEntrada();
          const msg =
            e instanceof TimeoutError
              ? 'A verificação de entrada excedeu o tempo limite. Tente novamente.'
              : mensagemErroApi(e);
          this.exibirFeedbackOperacionalErro(msg);
        },
      });
  }

  private exibirFeedbackEntradaBloqueada(motivo: string): void {
    this.exibirFeedbackOperacionalErro(motivo);
  }

  private iniciarVerificacaoEntrada(): void {
    this.etapaProcessamento = 'verificacao-entrada';
    this.sincronizarFeedbackComEtapa();
    this.processandoEntrada = true;
  }

  private encerrarVerificacaoEntrada(): void {
    if (this.etapaProcessamento === 'verificacao-entrada') {
      this.etapaProcessamento = null;
      this.exibirFeedbackResultadoPesquisa();
    }
    this.processandoEntrada = false;
  }

  private aplicarConfirmacaoPendencias(
    req: VeiculoEntradaRequest,
    resposta: VeiculoAcessoPesquisa,
  ): VeiculoEntradaRequest {
    const copy = { ...req };
    const codigo = (resposta.codigo ?? '').trim().toLowerCase();
    if (codigo === VEICULO_ACESSO_CODIGOS.alertaUnidade) copy.confirmarAlertaUnidade = true;
    if (codigo === VEICULO_ACESSO_CODIGOS.bloqueioUnidade) copy.confirmarLiberacaoExcepcional = true;
    if (codigo === VEICULO_ACESSO_CODIGOS.alertaCapacidade) copy.confirmarAlertaCapacidade = true;
    if (resposta.alertaCapacidadeGeral) copy.confirmarAlertaCapacidade = true;
    if (
      !resposta.alertaCapacidadeGeral &&
      (codigo === VEICULO_ACESSO_CODIGOS.alertaUnidade || codigo === VEICULO_ACESSO_CODIGOS.bloqueioUnidade) &&
      capacidadeGeralExcedidaNoPainel(this.painel)
    ) {
      copy.confirmarAlertaCapacidade = true;
    }
    return copy;
  }

  confirmarEntradaPendente(): void {
    if (!this.entradaPendente || this.bloqueioOperacaoPrincipal || this.processandoEntrada) return;
    const body = this.entradaPendente;
    this.entradaPendente = null;
    this.modal = null;
    this.limiteUnidadeUi = null;
    this.limiteCapacidadeUi = null;
    const seq = ++this.operacaoEntradaSeq;
    this.executarEntrada(body, seq);
  }

  private executarEntrada(body: VeiculoEntradaRequest, seq?: number): void {
    const operacaoSeq = seq ?? ++this.operacaoEntradaSeq;
    this.etapaProcessamento = 'entrada';
    this.sincronizarFeedbackComEtapa();
    this.processandoEntrada = true;
    this.service
      .confirmarEntrada(body)
      .pipe(
        timeout(VeiculoAcessoPainelComponent.TIMEOUT_HTTP_MS),
        take(1),
        finalize(() => {
          if (operacaoSeq !== this.operacaoEntradaSeq) return;
          this.processandoEntrada = false;
          if (this.etapaProcessamento === 'entrada') {
            this.etapaProcessamento = null;
          }
        }),
      )
      .subscribe({
        next: () => {
          if (operacaoSeq !== this.operacaoEntradaSeq) return;
          this.recarregarPainel(() => {
            this.limparPesquisa();
            this.exibirFeedbackOperacionalSucesso(
              'Entrada registrada com sucesso',
              VeiculoAcessoPainelComponent.FEEDBACK_MOVIMENTACAO_SUCESSO_DETALHE,
            );
          });
        },
        error: e => {
          if (operacaoSeq !== this.operacaoEntradaSeq) return;
          const msg =
            e instanceof TimeoutError
              ? 'O registro de entrada excedeu o tempo limite. Tente novamente.'
              : mensagemErroApi(e);
          this.exibirFeedbackOperacionalErro(msg);
        },
      });
  }

  private detalheFeedbackVeiculo(placa: string, resumo?: string): string {
    return [placa, resumo?.trim()].filter(Boolean).join(' · ');
  }

  registrarSaidaVeiculoPesquisa(): void {
    const mov = this.presentePesquisa();
    if (mov) {
      this.solicitarRegistroSaida(mov, true);
      return;
    }
    if (this.podeOperarSaidaAvulsa) {
      this.solicitarRegistroSaidaAvulsa(true);
      return;
    }
    const v = this.veiculoPesquisa;
    if (!v?.idMovimentacaoAberta) return;
    const p: Presente = {
      idVeiculoMovimentacao: v.idMovimentacaoAberta,
      idVeiculo: v.idVeiculo,
      placa: v.placa,
      idUnidade: v.idUnidade,
      unidadeRotulo: v.unidadeRotulo,
      dataHoraEntrada: '',
      finalidadeEntrada: 0,
    };
    this.solicitarRegistroSaida(p, true);
  }

  solicitarRegistroSaidaAvulsa(limparPesquisaAposSucesso = false): void {
    if (this.bloqueioOperacaoPrincipal || !this.podeOperarSaidaAvulsa) return;
    const v = this.veiculoPesquisa!;
    this.saidaPendente = { modo: 'avulsa', limparPesquisaAposSucesso };
    const proximoModal: ModalOperacao = {
      tipo: 'confirmar-saida-avulsa',
      placa: v.placa,
      resumo: this.descricaoVeiculo(v),
      unidadeRotulo: this.rotuloUnidadeEntradaAtual(),
      finalidadeRotulo: this.rotuloFinalidade(this.finalidadeEntrada!),
    };
    queueMicrotask(() => {
      if (this.saidaPendente?.modo !== 'avulsa') return;
      this.modal = proximoModal;
    });
  }

  solicitarRegistroSaida(p: Presente, limparPesquisaAposSucesso = false): void {
    if (this.bloqueioOperacaoPrincipal) return;
    this.saidaPendente = { modo: 'normal', presente: p, limparPesquisaAposSucesso };
    const proximoModal: ModalOperacao = {
      tipo: 'confirmar-saida',
      placa: p.placa,
      resumo: this.resumoPresente(p),
      unidadeRotulo: p.unidadeRotulo?.trim() || '—',
    };
    queueMicrotask(() => {
      if (this.saidaPendente?.modo !== 'normal' || this.saidaPendente.presente.idVeiculoMovimentacao !== p.idVeiculoMovimentacao)
        return;
      this.modal = proximoModal;
    });
  }

  confirmarSaidaPendente(): void {
    const pendente = this.saidaPendente;
    if (!pendente || pendente.modo !== 'normal' || this.processandoSaida) return;
    this.modal = null;
    this.executarRegistroSaida(pendente.presente, pendente.limparPesquisaAposSucesso);
    this.saidaPendente = null;
  }

  confirmarSaidaAvulsaPendente(): void {
    const pendente = this.saidaPendente;
    if (!pendente || pendente.modo !== 'avulsa' || this.processandoSaida) return;
    this.modal = null;
    this.executarRegistroSaidaAvulsa(pendente.limparPesquisaAposSucesso);
    this.saidaPendente = null;
  }

  private executarRegistroSaida(p: Presente, limparPesquisaAposSucesso = false): void {
    if (this.bloqueioOperacaoPrincipal) return;
    this.etapaProcessamento = 'saida';
    this.sincronizarFeedbackComEtapa();
    this.processandoSaida = true;
    this.service
      .confirmarSaida({ idVeiculoMovimentacao: p.idVeiculoMovimentacao })
      .pipe(
        finalize(() => {
          this.processandoSaida = false;
          this.etapaProcessamento = null;
        }),
      )
      .subscribe({
        next: () => {
          this.recarregarPainel(() => {
            if (limparPesquisaAposSucesso) {
              this.limparPesquisa();
            }
            this.exibirFeedbackOperacionalSucesso(
              'Saída registrada com sucesso',
              VeiculoAcessoPainelComponent.FEEDBACK_MOVIMENTACAO_SUCESSO_DETALHE,
            );
          });
        },
        error: e => {
          this.exibirFeedbackOperacionalErro(mensagemErroApi(e));
        },
      });
  }

  private executarRegistroSaidaAvulsa(limparPesquisaAposSucesso = false): void {
    const v = this.veiculoPesquisa;
    if (!v || this.bloqueioOperacaoPrincipal || !this.podeOperarSaidaAvulsa) return;
    this.etapaProcessamento = 'saida';
    this.sincronizarFeedbackComEtapa();
    this.processandoSaida = true;
    this.service
      .saidaAvulsa({
        idVeiculo: v.idVeiculo,
        finalidadeEntrada: this.finalidadeEntrada!,
        idUnidade: this.idUnidadeEntrada,
        confirmarSaidaAvulsa: true,
      })
      .pipe(
        finalize(() => {
          this.processandoSaida = false;
          this.etapaProcessamento = null;
        }),
      )
      .subscribe({
        next: () => {
          this.recarregarPainel(() => {
            if (limparPesquisaAposSucesso) {
              this.limparPesquisa();
            }
            this.exibirFeedbackOperacionalSucesso(
              'Saída registrada com sucesso',
              VeiculoAcessoPainelComponent.FEEDBACK_MOVIMENTACAO_SUCESSO_DETALHE,
            );
          });
        },
        error: e => {
          this.exibirFeedbackOperacionalErro(mensagemErroApi(e));
        },
      });
  }

  abrirCancelamento(p: Presente): void {
    this.cancelamentoAlvo = p;
    this.justificativaCancelamento = '';
    this.justificativaCancelamentoTocada = false;
    this.modal = { tipo: 'cancelar-entrada', fase: 'confirmar' };
  }

  confirmarCancelamentoEntrada(): void {
    this.justificativaCancelamentoTocada = true;
    const alvo = this.cancelamentoAlvo;
    if (!alvo || !this.justificativaCancelamentoValida) return;
    const justificativa = this.justificativaCancelamento.trim();
    this.modal = { tipo: 'cancelar-entrada', fase: 'processando' };
    const cancelamentoSeq = ++this.operacaoCancelamentoSeq;
    this.etapaProcessamento = 'cancelamento';
    this.sincronizarFeedbackComEtapa();
    this.cancelando = true;
    this.service
      .cancelarEntrada(alvo.idVeiculoMovimentacao, { justificativa })
      .pipe(
        finalize(() => {
          if (cancelamentoSeq !== this.operacaoCancelamentoSeq) return;
          this.cancelando = false;
          if (this.etapaProcessamento === 'cancelamento') {
            this.etapaProcessamento = null;
          }
        }),
      )
      .subscribe({
        next: () => {
          if (cancelamentoSeq !== this.operacaoCancelamentoSeq) return;
          this.justificativaCancelamento = '';
          const detalheModal = this.detalheFeedbackVeiculo(alvo.placa, this.resumoPresente(alvo));
          this.recarregarPainel(() => {
            this.limparPesquisa();
            this.cancelamentoAlvo = null;
            this.exibirFeedbackOperacionalSucesso(
              'Entrada cancelada com sucesso',
              `O cancelamento da movimentação do veículo ${alvo.placa} foi registrado.`,
            );
            this.modal = {
              tipo: 'cancelar-entrada',
              fase: 'conclusao',
              titulo: 'Entrada cancelada',
              mensagem: detalheModal,
            };
          });
        },
        error: e => {
          if (cancelamentoSeq !== this.operacaoCancelamentoSeq) return;
          this.justificativaCancelamento = justificativa;
          this.cancelamentoAlvo = alvo;
          this.modal = { tipo: 'cancelar-entrada', fase: 'confirmar' };
          const msg = mensagemErroApi(e);
          this.exibirFeedbackOperacionalErro(msg);
          this.toast.showError(msg, 'Cancelamento não realizado');
        },
      });
  }

  private resolverLimiteCapacidadeUi(resposta: VeiculoAcessoPesquisa): LimiteCapacidadeUiContext | null {
    if (resposta.alertaCapacidadeGeral) {
      return montarLimiteCapacidadeUi(resposta, this.veiculoPesquisa, v => this.descricaoVeiculo(v));
    }
    const codigo = (resposta.codigo ?? '').trim().toLowerCase();
    if (
      this.painel &&
      (codigo === VEICULO_ACESSO_CODIGOS.alertaUnidade || codigo === VEICULO_ACESSO_CODIGOS.bloqueioUnidade) &&
      capacidadeGeralExcedidaNoPainel(this.painel)
    ) {
      return montarLimiteCapacidadeUiFromPainel(this.painel, this.veiculoPesquisa, v => this.descricaoVeiculo(v));
    }
    return null;
  }

  private abrirModalLimiteUnidade(resposta: VeiculoAcessoPesquisa, modoBloqueio: boolean): void {
    this.limiteUnidadeUi = montarLimiteUnidadeUi(
      resposta,
      this.veiculoPesquisa,
      v => this.descricaoVeiculo(v),
      this.rotuloUnidadeEntradaAtual(),
      modoBloqueio,
    );
    this.limiteCapacidadeUi = this.resolverLimiteCapacidadeUi(resposta);
    this.modal = {
      tipo: modoBloqueio ? 'bloqueio-limite-unidade' : 'alerta-limite-unidade',
      mensagem: resposta.mensagem,
    };
    this.focarOverlayModal();
  }

  private abrirModalCapacidadeGeral(resposta: VeiculoAcessoPesquisa): void {
    this.limiteUnidadeUi = null;
    this.limiteCapacidadeUi =
      this.resolverLimiteCapacidadeUi(resposta) ??
      montarLimiteCapacidadeUi(resposta, this.veiculoPesquisa, v => this.descricaoVeiculo(v));
    this.modal = { tipo: 'alerta-limite-capacidade', mensagem: resposta.mensagem };
    this.focarOverlayModal();
  }

  private focarOverlayModal(): void {
    this.cdr.detectChanges();
    queueMicrotask(() => {
      this.modalOverlay?.nativeElement?.focus();
    });
  }

  perguntaConfirmacaoModalUnidade(ctx: LimiteUnidadeUiContext): boolean {
    return ctx.exibirPerguntaPadrao || !!this.limiteCapacidadeUi;
  }

  podeConfirmarModalEntradaF2(): boolean {
    return !this.processandoEntrada;
  }

  podeConfirmarModalBloqueioF2(): boolean {
    return !this.processandoEntrada && this.podeLiberacaoExcepcionalVeiculo;
  }

  onAtalhoF2Modal(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    if (event.repeat) return;
    if (!this.modal) return;
    event.preventDefault();
    switch (this.modal.tipo) {
      case 'alerta-limite-unidade':
      case 'alerta-limite-capacidade':
      case 'confirmar-entrada':
        if (this.podeConfirmarModalEntradaF2()) this.confirmarEntradaPendente();
        break;
      case 'bloqueio-limite-unidade':
        if (this.podeConfirmarModalBloqueioF2()) this.confirmarEntradaPendente();
        break;
      case 'confirmar-saida':
        if (!this.processandoSaida) this.confirmarSaidaPendente();
        break;
      case 'confirmar-saida-avulsa':
        if (!this.processandoSaida) this.confirmarSaidaAvulsaPendente();
        break;
      default:
        break;
    }
  }

  private focarFinalidade(abrirLista = false): void {
    this.cdr.detectChanges();
    const el = this.finalidadeSelect?.nativeElement;
    if (!el || el.disabled) return;
    el.focus();
    if (abrirLista && typeof el.showPicker === 'function') {
      try {
        el.showPicker();
      } catch {
        /* navegador pode bloquear sem gesto do usuário */
      }
    }
  }

  private focarUnidadeEntrada(abrirCombo = false): void {
    this.cdr.detectChanges();
    if (abrirCombo) {
      this.comboUnidadeEntrada?.abrir();
    } else {
      const input = document.getElementById('va-unidade-entrada') as HTMLInputElement | null;
      input?.focus();
    }
  }

  fecharModal(): void {
    if (
      this.modal?.tipo === 'cancelar-entrada'
      && (this.modal.fase === 'processando' || this.cancelando)
    ) {
      return;
    }
    this.modal = null;
    this.limiteUnidadeUi = null;
    this.limiteCapacidadeUi = null;
    this.entradaPendente = null;
    if (!this.processandoSaida) {
      this.saidaPendente = null;
    }
    if (!this.cancelando) {
      this.cancelamentoAlvo = null;
      this.justificativaCancelamentoTocada = false;
    }
    if (!this.bloqueioOperacaoPrincipal && this.etapaProcessamento == null) {
      this.focarPlaca();
    }
  }

  fecharModalSePermitido(): void {
    if (this.modal?.tipo === 'cancelar-entrada') return;
    if (
      (this.modal?.tipo === 'confirmar-saida' || this.modal?.tipo === 'confirmar-saida-avulsa') &&
      this.processandoSaida
    ) {
      return;
    }
    if (
      (this.modal?.tipo === 'confirmar-entrada' ||
        this.modal?.tipo === 'alerta-limite-unidade' ||
        this.modal?.tipo === 'alerta-limite-capacidade' ||
        this.modal?.tipo === 'bloqueio-limite-unidade') &&
      this.processandoEntrada
    ) {
      return;
    }
    this.fecharModal();
  }

  private encerrarEtapaPesquisaSeAtual(pesquisaSeq: number): void {
    if (pesquisaSeq !== this.pesquisaSeq) return;
    this.pesquisando = false;
    if (this.etapaProcessamento === 'pesquisa') {
      this.etapaProcessamento = null;
    }
  }

  private definirPlacaBuscaProgramatica(placa: string): void {
    this.ignorarAlteracaoPlacaProgramatica = true;
    this.placaBusca = placa;
    this.placaCampoSincronizada = placa.trim().toUpperCase();
    queueMicrotask(() => {
      this.ignorarAlteracaoPlacaProgramatica = false;
    });
  }

  private limparPesquisa(): void {
    this.resultadoPesquisa = null;
    this.placaUltimaPesquisa = null;
    this.definirPlacaBuscaProgramatica('');
    this.redefinirCamposEntradaVazios();
  }

  private redefinirCamposEntradaVazios(): void {
    this.finalidadeEntrada = null;
    this.idUnidadeEntrada = null;
  }

  /** Preenche finalidade/unidade conforme o estado da pesquisa (veículo vinculado → Morador + unidade). */
  private aplicarCamposEntradaParaPesquisa(): void {
    const v = this.veiculoPesquisa;
    if (!v || this.resultadoPesquisa?.exigeCadastro) {
      this.redefinirCamposEntradaVazios();
      return;
    }
    if (v.presente) {
      const mov = this.presentePesquisa();
      if (mov) {
        this.finalidadeEntrada = mov.finalidadeEntrada;
        this.idUnidadeEntrada = mov.idUnidade ?? null;
      }
      return;
    }
    if (v.idUnidade != null) {
      this.finalidadeEntrada = 1;
      this.idUnidadeEntrada = v.idUnidade;
    } else {
      this.finalidadeEntrada = null;
      this.idUnidadeEntrada = null;
    }
  }

  private focarPlaca(): void {
    this.cdr.detectChanges();
    const aplicar = (): void => {
      const el = this.placaInput?.nativeElement;
      if (!el || el.disabled) return;
      el.focus();
      el.select();
    };
    aplicar();
    setTimeout(aplicar, 0);
  }
}