import { afterNextRender, Component, ElementRef, inject, Injector, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ChamadosService } from './chamados.service';
import { ChamadoAnexo, ChamadoDetalhe, ChamadoOpcoesVisibilidade } from './chamado.model';
import { rolarHistoricoChamadoAteUltimo } from './chamado-historico-scroll.util';
import {
  CHAMADO_IMAGEM_MAX_POR_ENVIO,
  CHAMADO_SITUACAO,
  CHAMADO_VISIBILIDADE,
  avisoPrivacidadeNovaVisibilidade,
  CHAMADO_FEEDBACK_SUCESSO,
  classeBadgeSituacaoChamado,
  iconeTipoHistoricoChamado,
  rotuloSituacaoChamado,
  rotuloTipoHistoricoChamado,
  rotuloVisibilidadeChamado,
} from './chamado.constants';
import { CHAMADO_SITUACAO_BADGE_STYLES } from './chamado-situacao-badge.styles';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';
import { ToastService } from '../../core/services/toast.service';
import { ModalImagemVisualizacaoComponent } from '../../shared/modal-imagem-visualizacao/modal-imagem-visualizacao.component';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { PermissionService } from '../../core/services/permission.service';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { ChamadoImagensAnexoComponent } from './chamado-imagens-anexo.component';
import {
  ChamadoHistoricoAnexosAbrir,
  ChamadoHistoricoAnexosComponent,
} from './chamado-historico-anexos.component';
import { ChamadoDetalheEsqueletoComponent } from './chamado-detalhe-esqueleto.component';
import { ChamadoAnexoBlobCache } from './chamado-anexo-blob-cache';
import {
  adicionarImagemLocal,
  arquivosDasImagensLocal,
  ChamadoImagemLocal,
  liberarImagensLocal,
  removerImagemLocal,
} from './chamado-imagens-local.util';

type AcaoModal =
  | 'confirmar-recebimento'
  | 'atualizar'
  | 'finalizar'
  | 'visibilidade'
  | 'cancelar'
  | 'aprovar-reabertura'
  | 'rejeitar-reabertura'
  | null;

@Component({
  selector: 'app-chamado-detalhe',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ModalImagemVisualizacaoComponent,
    ChamadoImagensAnexoComponent,
    ChamadoHistoricoAnexosComponent,
    ChamadoDetalheEsqueletoComponent,
    ComboboxCustomizadaComponent,
    AnexarAoBodyDirective,
    ListLoadingModalComponent,
    ApiUtcDatePipe,
  ],
  host: { class: 'form-page' },
  styleUrls: ['./chamado-detalhe.component.css', './chamado-detalhe-shared.css'],
  styles: [
    CHAMADO_SITUACAO_BADGE_STYLES,
    `
      .ch-det-modal.confirm-modal.modal-sge-form {
        width: min(560px, 94vw);
        max-width: min(560px, 94vw);
      }
      .ch-det-modal__topo { align-items: flex-start; }
      .ch-det-modal__titulo-grupo {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        min-width: 0;
      }
      .ch-det-modal__titulo-icone {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: #eff6ff;
        color: var(--cad-primary, #2563eb);
      }
      .ch-det-modal__titulo-grupo h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.35;
      }
      .ch-det-modal__corpo { display: flex; flex-direction: column; gap: 16px; }
      .ch-det-modal__ajuda { margin-top: 8px; }
    `,
  ],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--chamado-detalhe" *ngIf="!erroCarregamento || model">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/chamado">Chamados</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ model?.protocolo || 'Detalhe' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ model?.assunto || (carregando ? 'Carregando…' : 'Chamado') }}</h1>
          <div class="ch-det__meta" *ngIf="model as m">
            <span class="ch-det__protocolo" id="ch-det-protocolo">Protocolo {{ m.protocolo }}</span>
            <div class="ch-sit-col ch-det__situacao">
              <span class="lst-badge" [ngClass]="classeSituacao(m.situacao)">{{ rotuloSituacao(m.situacao) }}</span>
              <span *ngIf="m.reaberturaPendente" class="ch-sit-complemento">Reabertura pendente</span>
            </div>
            <span class="ch-det__vis">{{ rotuloVisibilidade(m.visibilidade) }}</span>
          </div>
          <div class="ch-det__meta" *ngIf="carregando && !model" aria-hidden="true">
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 9rem; height: 1rem;"></span>
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--badge"></span>
          </div>
        </header>
        <section class="cad-card form-page cad-card--secao-unica" [attr.aria-busy]="carregando && !model">
          <app-chamado-detalhe-esqueleto *ngIf="carregando && !model" />
          <div class="form-scroll cad-form-scroll" *ngIf="model as m">
            <section class="cad-painel-card" aria-labelledby="ch-det-dados-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-det-dados-titulo">
                  <app-icone class="cad-secao__icone" nome="clipboard-list" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Dados do chamado</h2>
                  </div>
                </div>
                <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l1" role="list">
                  <div class="ge-mor-det__campo ch-det__campo--solicitante" role="listitem">
                    <span class="ge-mor-det__rotulo">Solicitante</span>
                    <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.autor?.nome || '—' }}</span>
                  </div>
                  <div class="ge-mor-det__campo ch-det__campo--unidade" role="listitem">
                    <span class="ge-mor-det__rotulo">Unidade</span>
                    <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.unidadeExibicao || '—' }}</span>
                  </div>
                </div>
                <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l2" role="list">
                  <div class="ge-mor-det__campo ch-det__campo--categoria" role="listitem">
                    <span class="ge-mor-det__rotulo">Categoria</span>
                    <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.categoriaNome || '—' }}</span>
                  </div>
                  <div class="ge-mor-det__campo ch-det__campo--local" role="listitem">
                    <span class="ge-mor-det__rotulo">Local do problema</span>
                    <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.localProblema || '—' }}</span>
                  </div>
                  <div class="ge-mor-det__campo ch-det__campo--abertura" role="listitem">
                    <span class="ge-mor-det__rotulo">Abertura</span>
                    <span class="ge-mor-det__valor">{{ m.dataHoraAbertura | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</span>
                  </div>
                </div>
              </div>
            </section>

            <section class="cad-painel-card" aria-labelledby="ch-det-desc-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-det-desc-titulo">
                  <app-icone class="cad-secao__icone" nome="file-text" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Descrição do problema</h2>
                  </div>
                </div>
                <p class="ch-det__descricao">{{ m.descricao }}</p>
              </div>
            </section>

            <section class="cad-painel-card" aria-labelledby="ch-det-hist-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-det-hist-titulo">
                  <app-icone class="cad-secao__icone" nome="clock" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Histórico</h2>
                    <p class="cad-secao__texto" *ngIf="m.historico?.length">{{ m.historico.length }} evento(s)</p>
                  </div>
                </div>
                <div #histScroll class="ch-det__hist-scroll" *ngIf="m.historico?.length; else histVazio">
                  <ol class="ge-auth-det__timeline ch-det__timeline">
                    <li *ngFor="let h of m.historico" class="ge-auth-det__timeline-item ch-det__timeline-item">
                      <span class="ch-det__timeline-ico" aria-hidden="true">
                        <app-icone [nome]="iconeHistorico(h.tipoHistorico)" [tamanho]="14" />
                      </span>
                      <div class="ch-det__timeline-cabecalho">
                        <time class="ch-det__timeline-data" [attr.datetime]="h.dataHora">{{ h.dataHora | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</time>
                        <span class="ch-det__timeline-titulo">{{ rotuloHistorico(h.tipoHistorico) }}</span>
                      </div>
                      <div class="ch-det__timeline-corpo">
                        <span *ngIf="h.atorExibicao" class="ch-det__ator">{{ h.atorExibicao }}</span>
                        <p *ngIf="h.conteudo" class="ge-auth-det__timeline-detalhe">{{ h.conteudo }}</p>
                        <app-chamado-historico-anexos
                          *ngIf="h.anexos?.length"
                          [anexos]="h.anexos"
                          [urls]="anexoUrls"
                          [falhas]="anexoFalhas"
                          [abrindo]="viewerAberto && viewerCarregando"
                          (abrir)="abrirAnexosHistorico($event)" />
                      </div>
                    </li>
                  </ol>
                </div>
                <ng-template #histVazio>
                  <p class="lst-vazio" role="status">Nenhum evento no histórico.</p>
                </ng-template>
              </div>
            </section>
          </div>
        </section>
        <ng-container *ngIf="model as m">
          <div class="actions form-actions cad-acoes" *ngIf="podeAlterar">
            <button type="button" class="btn-gravar" *ngIf="m.acoes?.podeConfirmarRecebimento" [disabled]="saving" (click)="abrirModal('confirmar-recebimento')">
              Confirmar recebimento
            </button>
            <button type="button" class="btn-gravar" *ngIf="m.acoes?.podeAtualizarAdmin" [disabled]="saving" (click)="abrirModal('atualizar')">
              {{ rotuloAtualizacaoAdmin(m.situacao) }}
            </button>
            <button type="button" class="btn-gravar" *ngIf="m.acoes?.podeFinalizar" [disabled]="saving" (click)="abrirModal('finalizar')">
              Finalizar chamado
            </button>
            <button type="button" class="btn-secondary" *ngIf="m.acoes?.podeAlterarVisibilidade" [disabled]="saving" (click)="abrirModal('visibilidade')">
              Alterar visibilidade
            </button>
            <button type="button" class="btn-excluir" *ngIf="m.acoes?.podeCancelarAdmin" [disabled]="saving" (click)="abrirModal('cancelar')">
              Cancelar chamado
            </button>
            <button type="button" class="btn-gravar" *ngIf="m.acoes?.podeDecidirReabertura" [disabled]="saving" (click)="abrirModal('aprovar-reabertura')">
              Aprovar reabertura
            </button>
            <button type="button" class="btn-secondary" *ngIf="m.acoes?.podeDecidirReabertura" [disabled]="saving" (click)="abrirModal('rejeitar-reabertura')">
              Rejeitar reabertura
            </button>
            <button type="button" class="btn-cancelar" [disabled]="saving" (click)="voltar()">Voltar</button>
          </div>
          <div class="actions form-actions cad-acoes" *ngIf="!podeAlterar">
            <button type="button" class="btn-cancelar" (click)="voltar()">Voltar</button>
          </div>
        </ng-container>
      </div>
    </div>

    <div class="content-wrapper lst-wrapper" *ngIf="erroCarregamento && !carregando && !model">
      <div class="lst-vazio lst-vazio--bloco lst-vazio--erro ch-det-erro-inicial" role="alert">
        <app-icone nome="alert" [tamanho]="28" />
        <p class="lst-vazio__titulo">Não foi possível carregar o chamado</p>
        <p class="lst-vazio__texto">{{ erroCarregamento }}</p>
        <button type="button" class="btn-secondary" (click)="voltar()">Voltar à listagem</button>
      </div>
    </div>

    <app-list-loading-modal [visible]="carregando" message="Aguarde, carregando o chamado..." [delayMs]="0" />
    <app-modal-imagem-visualizacao
      *ngIf="viewerAberto"
      [url]="viewerUrl"
      [carregando]="viewerCarregando"
      [indiceAtual]="viewerIndice"
      [total]="viewerIds.length"
      titulo="Anexo"
      (fechar)="fecharViewer()"
      (anteriorClick)="viewerAnterior()"
      (proximaClick)="viewerProxima()" />

    <div
      class="confirm-overlay"
      *ngIf="acaoModal"
      appAnexarAoBody
      role="presentation"
      (click)="fecharModal()"
      (keydown.escape)="fecharModal()">
      <div
        class="confirm-modal modal-sge-form ch-det-modal"
        (click)="$event.stopPropagation()"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'ch-det-modal-titulo'">
        <header class="captura-modal__topo ch-det-modal__topo">
          <div class="ch-det-modal__titulo-grupo">
            <span class="ch-det-modal__titulo-icone" aria-hidden="true">
              <app-icone [nome]="iconeModal(acaoModal)" [tamanho]="20" />
            </span>
            <h2 id="ch-det-modal-titulo">{{ tituloModal(acaoModal) }}</h2>
          </div>
          <button
            type="button"
            class="btn-ghost btn-icon btn-icon--sm"
            aria-label="Fechar"
            [disabled]="saving"
            (click)="fecharModal()">
            <app-icone nome="x" [tamanho]="16" />
          </button>
        </header>

        <div class="modal-sge-form__corpo ch-det-modal__corpo">
          <ng-container [ngSwitch]="acaoModal">
            <ng-container *ngSwitchCase="'confirmar-recebimento'">
              <p class="modal-sge-texto-ajuda">Registrar que a administração recebeu este chamado?</p>
            </ng-container>

            <ng-container *ngSwitchCase="'atualizar'">
              <div class="form-group">
                <label for="ch-msg-atual">Mensagem <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <textarea id="ch-msg-atual" rows="4" [(ngModel)]="mensagem" [disabled]="saving" required></textarea>
              </div>
              <app-chamado-imagens-anexo
                [imagens]="imagens"
                [disabled]="saving"
                (arquivoSelecionado)="adicionarImagem($event)"
                (remover)="removerImagem($event)" />
            </ng-container>

            <ng-container *ngSwitchCase="'finalizar'">
              <div class="form-group">
                <label for="ch-msg-fin">Mensagem de solução <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <textarea id="ch-msg-fin" rows="4" [(ngModel)]="mensagem" [disabled]="saving" required></textarea>
              </div>
              <app-chamado-imagens-anexo
                [imagens]="imagens"
                [disabled]="saving"
                (arquivoSelecionado)="adicionarImagem($event)"
                (remover)="removerImagem($event)" />
            </ng-container>

            <ng-container *ngSwitchCase="'visibilidade'">
              <div class="form-group">
                <label for="ch-vis-nova">Nova visibilidade <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <app-combobox-customizada
                  inputId="ch-vis-nova"
                  [options]="fkVisibilidade"
                  [(value)]="visibilidadeNova"
                  [displayLabel]="rotuloVisibilidadeCombo"
                  [allowClear]="false"
                  [required]="true"
                  [disabled]="saving || fkVisibilidade.length === 0"
                  ariaLabel="Nova visibilidade" />
                <p class="modal-sge-texto-ajuda ch-det-modal__ajuda" *ngIf="avisoVisibilidadeAtivo" role="note">
                  {{ avisoVisibilidadeAtivo }}
                </p>
              </div>
            </ng-container>

            <ng-container *ngSwitchCase="'cancelar'">
              <div class="form-group">
                <label for="ch-just-cancel">Justificativa <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <textarea id="ch-just-cancel" rows="4" [(ngModel)]="mensagem" [disabled]="saving" required></textarea>
              </div>
            </ng-container>

            <ng-container *ngSwitchCase="'aprovar-reabertura'">
              <p class="modal-sge-texto-ajuda">O chamado voltará para <strong>Em atendimento</strong>.</p>
            </ng-container>

            <ng-container *ngSwitchCase="'rejeitar-reabertura'">
              <div class="form-group">
                <label for="ch-just-reab">Justificativa <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <textarea id="ch-just-reab" rows="4" [(ngModel)]="mensagem" [disabled]="saving" required></textarea>
              </div>
            </ng-container>
          </ng-container>
        </div>

        <footer class="modal-sge-form__rodape ch-det-modal__rodape">
          <button
            type="button"
            class="btn-cancelar-modal"
            (click)="fecharModal()"
            [disabled]="saving">
            {{ acaoModal === 'cancelar' ? 'Voltar' : 'Cancelar' }}
          </button>
          <button
            type="button"
            [class]="classeBotaoPrimarioModal(acaoModal)"
            [class.is-loading]="saving"
            [disabled]="botaoPrimarioDesabilitado"
            (click)="executarAcaoModal()">
            {{ rotuloBotaoPrimarioModal(acaoModal) }}
          </button>
        </footer>
      </div>
    </div>
  `,
})
export class ChamadoDetalheComponent implements OnInit, OnDestroy {
  @ViewChild('histScroll') histScroll?: ElementRef<HTMLElement>;

  model: ChamadoDetalhe | null = null;
  carregando = true;
  erroCarregamento: string | null = null;
  acaoModal: AcaoModal = null;
  mensagem = '';
  imagens: ChamadoImagemLocal[] = [];
  saving = false;
  visibilidadeNova?: number;
  fkVisibilidade: ComboboxOption[] = [];
  podeAlterar = false;
  anexoUrls: Record<number, string> = {};
  anexoFalhas = new Set<number>();
  viewerAberto = false;
  viewerCarregando = false;
  viewerUrl = '';
  viewerIds: number[] = [];
  viewerIndice = 0;
  private readonly anexoCache = new ChamadoAnexoBlobCache();
  private viewerReqSeq = 0;
  private rolarHistoricoAposRender = false;
  private readonly injector = inject(Injector);
  readonly imagemMaxPorEnvio = CHAMADO_IMAGEM_MAX_POR_ENVIO;
  readonly rotuloSituacao = rotuloSituacaoChamado;
  readonly rotuloVisibilidade = rotuloVisibilidadeChamado;
  readonly rotuloHistorico = rotuloTipoHistoricoChamado;
  readonly iconeHistorico = iconeTipoHistoricoChamado;
  readonly classeSituacao = classeBadgeSituacaoChamado;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: ChamadosService,
    private toast: ToastService,
    private permissions: PermissionService,
  ) {
    this.podeAlterar = this.permissions.can('CHAMADO', 'Alterar');
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('idChamado');
    if (!id) {
      this.carregando = false;
      this.erroCarregamento = 'Identificador do chamado inválido.';
      return;
    }
    this.recarregar(id);
  }

  ngOnDestroy(): void {
    this.anexoCache.liberar();
    liberarImagensLocal(this.imagens);
  }

  adicionarImagem(file: File): void {
    this.imagens = adicionarImagemLocal(this.imagens, file, this.imagemMaxPorEnvio);
  }

  removerImagem(indice: number): void {
    this.imagens = removerImagemLocal(this.imagens, indice);
  }

  private limparImagensSelecionadas(): void {
    liberarImagensLocal(this.imagens);
    this.imagens = [];
  }

  rotuloAtualizacaoAdmin(situacao: number | null | undefined): string {
    return situacao === CHAMADO_SITUACAO.recebido
      ? 'Iniciar atendimento'
      : 'Publicar providência';
  }

  get rotuloVisibilidadeCombo(): string {
    return this.visibilidadeNova == null ? '' : rotuloVisibilidadeChamado(this.visibilidadeNova);
  }

  get avisoVisibilidadeAtivo(): string {
    return this.visibilidadeNova == null ? '' : avisoPrivacidadeNovaVisibilidade(this.visibilidadeNova);
  }

  get botaoPrimarioDesabilitado(): boolean {
    if (this.saving || !this.acaoModal) return true;
    switch (this.acaoModal) {
      case 'atualizar':
      case 'finalizar':
      case 'cancelar':
      case 'rejeitar-reabertura':
        return !this.mensagem.trim();
      case 'visibilidade':
        return this.visibilidadeNova == null || this.fkVisibilidade.length === 0;
      default:
        return false;
    }
  }

  tituloModal(acao: AcaoModal): string {
    switch (acao) {
      case 'confirmar-recebimento':
        return 'Confirmar recebimento';
      case 'atualizar':
        return this.rotuloAtualizacaoAdmin(this.model?.situacao);
      case 'finalizar':
        return 'Finalizar chamado';
      case 'visibilidade':
        return 'Alterar visibilidade';
      case 'cancelar':
        return 'Cancelar chamado';
      case 'aprovar-reabertura':
        return 'Aprovar reabertura';
      case 'rejeitar-reabertura':
        return 'Rejeitar reabertura';
      default:
        return '';
    }
  }

  iconeModal(acao: AcaoModal): string {
    switch (acao) {
      case 'confirmar-recebimento':
        return 'package-check';
      case 'atualizar':
        return 'briefcase';
      case 'finalizar':
        return 'check-circle';
      case 'visibilidade':
        return 'eye';
      case 'cancelar':
        return 'x';
      case 'aprovar-reabertura':
        return 'check-circle';
      case 'rejeitar-reabertura':
        return 'x';
      default:
        return 'message-square';
    }
  }

  rotuloBotaoPrimarioModal(acao: AcaoModal): string {
    switch (acao) {
      case 'confirmar-recebimento':
        return 'Confirmar';
      case 'atualizar':
        return this.model?.situacao === CHAMADO_SITUACAO.recebido ? 'Iniciar atendimento' : 'Publicar';
      case 'finalizar':
        return 'Finalizar';
      case 'visibilidade':
        return 'Salvar';
      case 'cancelar':
        return 'Cancelar chamado';
      case 'aprovar-reabertura':
        return 'Aprovar';
      case 'rejeitar-reabertura':
        return 'Rejeitar';
      default:
        return 'Confirmar';
    }
  }

  classeBotaoPrimarioModal(acao: AcaoModal): string {
    return acao === 'cancelar' || acao === 'rejeitar-reabertura' ? 'btn-danger' : 'btn-gravar';
  }

  executarAcaoModal(): void {
    switch (this.acaoModal) {
      case 'confirmar-recebimento':
        this.executarConfirmarRecebimento();
        break;
      case 'atualizar':
        this.executarAtualizar();
        break;
      case 'finalizar':
        this.executarFinalizar();
        break;
      case 'visibilidade':
        this.executarVisibilidade();
        break;
      case 'cancelar':
        this.executarCancelar();
        break;
      case 'aprovar-reabertura':
        this.executarAprovarReabertura();
        break;
      case 'rejeitar-reabertura':
        this.executarRejeitarReabertura();
        break;
    }
  }

  private recarregar(id: string): void {
    this.carregando = true;
    this.erroCarregamento = null;
    this.fecharViewer();
    this.anexoCache.liberar();
    this.anexoUrls = {};
    this.anexoFalhas = new Set();
    this.service.obterAdmin(id).subscribe({
      next: m => {
        this.model = m;
        this.carregando = false;
        this.prefetchAnexosHistorico(m);
        this.consumirRolagemHistoricoPendente();
      },
      error: e => {
        this.rolarHistoricoAposRender = false;
        this.carregando = false;
        const msg = mensagemErroHttp(e) || 'Chamado não encontrado.';
        this.erroCarregamento = msg;
        this.toast.showError(msg);
      },
    });
  }

  private consumirRolagemHistoricoPendente(): void {
    if (!this.rolarHistoricoAposRender) return;
    this.rolarHistoricoAposRender = false;
    afterNextRender(() => {
      rolarHistoricoChamadoAteUltimo(this.histScroll?.nativeElement);
    }, { injector: this.injector });
  }

  private prefetchAnexosHistorico(m: ChamadoDetalhe): void {
    for (const h of m.historico ?? []) {
      for (const a of h.anexos ?? []) {
        this.carregarAnexoCache(a.idChamadoAnexo);
      }
    }
  }

  private carregarAnexoCache(idAnexo: number): void {
    this.anexoCache.obter(idAnexo, id => this.service.baixarAnexo(id)).subscribe({
      next: url => {
        this.anexoUrls = { ...this.anexoUrls, [idAnexo]: url };
        if (this.anexoFalhas.has(idAnexo)) {
          const next = new Set(this.anexoFalhas);
          next.delete(idAnexo);
          this.anexoFalhas = next;
        }
      },
      error: () => {
        this.anexoFalhas = new Set(this.anexoFalhas).add(idAnexo);
      },
    });
  }

  abrirAnexosHistorico(ev: ChamadoHistoricoAnexosAbrir): void {
    const ids = ev.anexos.map((a: ChamadoAnexo) => a.idChamadoAnexo);
    const indice = Math.max(0, Math.min(ev.indice, ids.length - 1));
    if (!ids.length) return;

    if (this.viewerAberto) {
      const mesmaGaleria =
        this.viewerIds.length === ids.length && this.viewerIds.every((id, i) => id === ids[i]);
      if (mesmaGaleria && this.viewerIndice === indice && this.viewerCarregando) {
        return;
      }
      this.viewerIds = ids;
      this.viewerIndice = indice;
      this.carregarViewerAtual();
      return;
    }

    this.viewerAberto = true;
    this.viewerIds = ids;
    this.viewerIndice = indice;
    this.carregarViewerAtual();
  }

  fecharViewer(): void {
    this.viewerReqSeq++;
    this.viewerAberto = false;
    this.viewerCarregando = false;
    this.viewerUrl = '';
    this.viewerIds = [];
    this.viewerIndice = 0;
  }

  viewerAnterior(): void {
    if (!this.viewerAberto || this.viewerCarregando || this.viewerIndice <= 0) return;
    this.viewerIndice -= 1;
    this.carregarViewerAtual();
  }

  viewerProxima(): void {
    if (!this.viewerAberto || this.viewerCarregando || this.viewerIndice >= this.viewerIds.length - 1) {
      return;
    }
    this.viewerIndice += 1;
    this.carregarViewerAtual();
  }

  private carregarViewerAtual(): void {
    const id = this.viewerIds[this.viewerIndice];
    if (id == null) {
      this.fecharViewer();
      return;
    }

    const cached = this.anexoCache.peek(id);
    if (cached) {
      this.viewerUrl = cached;
      this.viewerCarregando = false;
      this.prefetchVizinhosViewer();
      return;
    }

    const seq = ++this.viewerReqSeq;
    this.viewerCarregando = true;
    this.viewerUrl = '';
    this.anexoCache.obter(id, x => this.service.baixarAnexo(x)).subscribe({
      next: url => {
        if (seq !== this.viewerReqSeq || !this.viewerAberto || this.viewerIds[this.viewerIndice] !== id) {
          return;
        }
        this.anexoUrls = { ...this.anexoUrls, [id]: url };
        this.viewerUrl = url;
        this.viewerCarregando = false;
        this.prefetchVizinhosViewer();
      },
      error: () => {
        if (seq !== this.viewerReqSeq) return;
        this.viewerCarregando = false;
        this.anexoFalhas = new Set(this.anexoFalhas).add(id);
        this.toast.showError('Não foi possível carregar a imagem.');
        if (!this.viewerUrl) this.fecharViewer();
      },
    });
  }

  private prefetchVizinhosViewer(): void {
    const vizinhos = [this.viewerIndice - 1, this.viewerIndice + 1]
      .map(i => this.viewerIds[i])
      .filter((id): id is number => id != null);
    for (const id of vizinhos) {
      this.carregarAnexoCache(id);
    }
  }

  abrirModal(acao: AcaoModal): void {
    if (this.saving) return;
    this.acaoModal = acao;
    this.mensagem = '';
    this.limparImagensSelecionadas();
    if (acao === 'visibilidade') {
      this.fkVisibilidade = [];
      this.visibilidadeNova = this.model?.visibilidade;
      this.carregarOpcoesVisibilidade();
    } else {
      this.visibilidadeNova = undefined;
    }
  }

  fecharModal(): void {
    if (this.saving) return;
    this.limparImagensSelecionadas();
    this.acaoModal = null;
  }

  private carregarOpcoesVisibilidade(): void {
    const vinculo = this.model?.autor?.idVinculo;
    if (!vinculo) {
      this.fkVisibilidade = [
        { value: CHAMADO_VISIBILIDADE.privado, label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.privado) },
        { value: CHAMADO_VISIBILIDADE.publicoCondominio, label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.publicoCondominio) },
      ];
      return;
    }
    this.service.opcoesVisibilidadeAdmin(vinculo).subscribe({
      next: (op: ChamadoOpcoesVisibilidade) => {
        this.fkVisibilidade = [];
        if (op.podePrivado) {
          this.fkVisibilidade.push({
            value: CHAMADO_VISIBILIDADE.privado,
            label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.privado),
          });
        }
        if (op.podePublicoBloco) {
          this.fkVisibilidade.push({
            value: CHAMADO_VISIBILIDADE.publicoBloco,
            label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.publicoBloco),
          });
        }
        if (op.podePublicoCondominio) {
          this.fkVisibilidade.push({
            value: CHAMADO_VISIBILIDADE.publicoCondominio,
            label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.publicoCondominio),
          });
        }
      },
    });
  }

  private idAtual(): string | null {
    const id = this.model?.idChamado;
    return id != null ? String(id) : null;
  }

  executarConfirmarRecebimento(): void {
    const id = this.idAtual();
    if (!id || this.saving) return;
    this.saving = true;
    this.service.confirmarRecebimento(id).subscribe({
      next: () => this.concluirAcao(id, 'Recebimento confirmado.'),
      error: () => this.falharAcao('Não foi possível confirmar.'),
    });
  }

  executarAtualizar(): void {
    const id = this.idAtual();
    const msg = this.mensagem.trim();
    if (!id || !msg || this.saving) return;
    this.saving = true;
    const arquivos = this.imagens.length ? arquivosDasImagensLocal(this.imagens) : undefined;
    const chave = crypto.randomUUID();
    const sucesso =
      this.model?.situacao === CHAMADO_SITUACAO.recebido
        ? 'Atendimento iniciado.'
        : 'Providência publicada.';
    this.service.publicarAtualizacao(id, msg, arquivos, null, chave).subscribe({
      next: () => this.concluirAcao(id, sucesso),
      error: () => this.falharAcao('Não foi possível concluir a ação.'),
    });
  }

  executarFinalizar(): void {
    const id = this.idAtual();
    const msg = this.mensagem.trim();
    if (!id || !msg || this.saving) return;
    this.saving = true;
    const arquivos = this.imagens.length ? arquivosDasImagensLocal(this.imagens) : undefined;
    const chave = crypto.randomUUID();
    this.service.finalizar(id, msg, arquivos, null, chave).subscribe({
      next: () => this.concluirAcao(id, 'Chamado finalizado.'),
      error: () => this.falharAcao('Não foi possível finalizar.'),
    });
  }

  executarVisibilidade(): void {
    const id = this.idAtual();
    const vis = this.visibilidadeNova;
    if (!id || vis == null || this.saving) return;
    this.saving = true;
    this.service.alterarVisibilidade(id, vis).subscribe({
      next: () => this.concluirAcao(id, 'Visibilidade atualizada.'),
      error: () => this.falharAcao('Não foi possível alterar a visibilidade.'),
    });
  }

  executarCancelar(): void {
    const id = this.idAtual();
    const just = this.mensagem.trim();
    if (!id || !just || this.saving) return;
    this.saving = true;
    this.service.cancelarAdmin(id, just).subscribe({
      next: () => this.concluirAcao(id, CHAMADO_FEEDBACK_SUCESSO.cancelado),
      error: () => this.falharAcao('Não foi possível cancelar.'),
    });
  }

  executarAprovarReabertura(): void {
    const idSol = this.model?.idChamadoHistoricoReaberturaPendente;
    const id = this.idAtual();
    if (!idSol || !id || this.saving) return;
    this.saving = true;
    this.service.aprovarReabertura(idSol).subscribe({
      next: () => this.concluirAcao(id, CHAMADO_FEEDBACK_SUCESSO.reaberturaAprovada),
      error: () => this.falharAcao('Não foi possível aprovar.'),
    });
  }

  executarRejeitarReabertura(): void {
    const idSol = this.model?.idChamadoHistoricoReaberturaPendente;
    const id = this.idAtual();
    const just = this.mensagem.trim();
    if (!idSol || !id || !just || this.saving) return;
    this.saving = true;
    this.service.rejeitarReabertura(idSol, just).subscribe({
      next: () => this.concluirAcao(id, CHAMADO_FEEDBACK_SUCESSO.reaberturaRejeitada),
      error: () => this.falharAcao('Não foi possível rejeitar.'),
    });
  }

  private concluirAcao(id: string, sucesso: string): void {
    this.saving = false;
    this.limparImagensSelecionadas();
    this.acaoModal = null;
    this.toast.showSuccess(sucesso);
    this.rolarHistoricoAposRender = true;
    this.recarregar(id);
  }

  private falharAcao(erro: string): void {
    this.rolarHistoricoAposRender = false;
    this.saving = false;
    this.toast.showError(erro);
  }

  voltar(): void {
    this.router.navigate(['/chamado']);
  }
}