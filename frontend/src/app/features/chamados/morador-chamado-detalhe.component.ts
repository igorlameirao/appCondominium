import { afterNextRender, Component, ElementRef, inject, Injector, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ChamadosMoradorService } from './chamados-morador.service';
import { ChamadosService } from './chamados.service';
import { ChamadoAnexo, ChamadoDetalhe } from './chamado.model';
import { rolarHistoricoChamadoAteUltimo } from './chamado-historico-scroll.util';
import {
  CHAMADO_IMAGEM_MAX_POR_ENVIO,
  CHAMADO_SITUACAO,
  CHAMADO_FEEDBACK_SUCESSO,
  classeBadgeSituacaoChamado,
  iconeTipoHistoricoChamado,
  rotuloSituacaoChamado,
  rotuloTipoHistoricoChamado,
  rotuloVisibilidadeChamado,
} from './chamado.constants';
import { CHAMADO_SITUACAO_BADGE_STYLES } from './chamado-situacao-badge.styles';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/services/auth.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';
import { ModalImagemVisualizacaoComponent } from '../../shared/modal-imagem-visualizacao/modal-imagem-visualizacao.component';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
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

type ModalMorador = 'cancelar' | 'reabertura' | null;

@Component({
  selector: 'app-morador-chamado-detalhe',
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
    AnexarAoBodyDirective,
    ListLoadingModalComponent,
    ApiUtcDatePipe,
  ],
  host: { class: 'form-page' },
  styleUrls: ['./chamado-detalhe.component.css', './chamado-detalhe-shared.css'],
  styles: [
    CHAMADO_SITUACAO_BADGE_STYLES,
    `
      .ch-mor-aviso {
        font-size: 13px;
        color: #b45309;
      }

      .ch-mor-complemento {
        display: grid;
        gap: 12px;
      }

      .ch-det-modal.confirm-modal.modal-sge-form {
        width: min(560px, 94vw);
        max-width: min(560px, 94vw);
      }

      .ch-det-modal__topo {
        align-items: flex-start;
      }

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

      .ch-det-modal__corpo {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      /* Sem solicitante: categoria/local/abertura em grade proporcional. */
      .ch-det__faixa-l1--sem-autor {
        grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.35fr) minmax(0, min(11.5rem, 100%));
      }

      @media (max-width: 720px) {
        .ch-det__faixa-l1--sem-autor {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--chamado-detalhe" *ngIf="!erroCarregamento || model">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/meus-chamados">Meus chamados</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ model?.protocolo || 'Detalhe' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ model?.assunto || (carregando ? 'Carregando…' : 'Chamado') }}</h1>
          <div class="ch-det__meta" *ngIf="model as m">
            <span class="ch-det__protocolo">Protocolo {{ m.protocolo }}</span>
            <div class="ch-sit-col ch-det__situacao">
              <span class="lst-badge" [ngClass]="classeSituacao(m.situacao)">{{ rotuloSituacao(m.situacao) }}</span>
              <span *ngIf="m.reaberturaPendente" class="ch-sit-complemento">Reabertura pendente</span>
            </div>
            <span class="ch-det__vis">{{ rotuloVisibilidade(m.visibilidade) }}</span>
            <span class="ch-mor-aviso" *ngIf="situacaoReaberturaRecusada(m)">Solicitação de reabertura recusada</span>
          </div>
          <div class="ch-det__meta" *ngIf="carregando && !model" aria-hidden="true">
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 9rem; height: 1rem;"></span>
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--badge"></span>
          </div>
        </header>

        <section class="cad-card form-page cad-card--secao-unica" [attr.aria-busy]="carregando && !model">
          <app-chamado-detalhe-esqueleto *ngIf="carregando && !model" />
          <div class="form-scroll cad-form-scroll" *ngIf="model as m">
            <section class="cad-painel-card" aria-labelledby="ch-mor-dados-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-mor-dados-titulo">
                  <app-icone class="cad-secao__icone" nome="clipboard-list" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Dados do chamado</h2>
                  </div>
                </div>

                <ng-container *ngIf="m.ehAutor; else dadosSemAutor">
                  <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l1" role="list">
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Solicitante</span>
                      <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.autor?.nome || '—' }}</span>
                    </div>
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Unidade</span>
                      <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.unidadeExibicao || '—' }}</span>
                    </div>
                  </div>
                  <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l2" role="list">
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Categoria</span>
                      <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.categoriaNome || '—' }}</span>
                    </div>
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Local do problema</span>
                      <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.localProblema || '—' }}</span>
                    </div>
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Abertura</span>
                      <span class="ge-mor-det__valor">{{ m.dataHoraAbertura | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</span>
                    </div>
                  </div>
                </ng-container>
                <ng-template #dadosSemAutor>
                  <div
                    class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l1 ch-det__faixa-l1--sem-autor"
                    role="list">
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Categoria</span>
                      <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.categoriaNome || '—' }}</span>
                    </div>
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Local do problema</span>
                      <span class="ge-mor-det__valor ge-mor-det__valor--multilinha">{{ m.localProblema || '—' }}</span>
                    </div>
                    <div class="ge-mor-det__campo" role="listitem">
                      <span class="ge-mor-det__rotulo">Abertura</span>
                      <span class="ge-mor-det__valor">{{ m.dataHoraAbertura | apiUtcDate | date:'dd/MM/yyyy HH:mm' }}</span>
                    </div>
                  </div>
                </ng-template>
              </div>
            </section>

            <section class="cad-painel-card" aria-labelledby="ch-mor-desc-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-mor-desc-titulo">
                  <app-icone class="cad-secao__icone" nome="file-text" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Descrição do problema</h2>
                  </div>
                </div>
                <p class="ch-det__descricao">{{ m.descricao }}</p>
              </div>
            </section>

            <section class="cad-painel-card" aria-labelledby="ch-mor-hist-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-mor-hist-titulo">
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

            <section class="cad-painel-card" *ngIf="m.acoes?.podeComplementar" aria-labelledby="ch-mor-comp-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-mor-det__secao-cab" id="ch-mor-comp-titulo">
                  <app-icone class="cad-secao__icone" nome="message-square" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Complemento</h2>
                  </div>
                </div>
                <div class="form-group ch-mor-complemento">
                  <label for="complemento">Mensagem</label>
                  <textarea id="complemento" rows="3" [(ngModel)]="complemento" [disabled]="saving"></textarea>
                  <app-chamado-imagens-anexo
                    [imagens]="imagensComplemento"
                    [disabled]="saving"
                    (arquivoSelecionado)="adicionarImagemComplemento($event)"
                    (remover)="removerImagemComplemento($event)" />
                  <button
                    type="button"
                    class="btn-gravar"
                    [class.is-loading]="saving"
                    [disabled]="!complemento.trim() || saving"
                    (click)="enviarComplemento()">
                    Enviar complemento
                  </button>
                </div>
              </div>
            </section>
          </div>
        </section>

        <div class="actions form-actions cad-acoes" *ngIf="model as m">
          <button
            type="button"
            class="btn-secondary"
            *ngIf="m.acoes?.podeSeguir"
            [class.is-loading]="saving"
            [disabled]="saving"
            (click)="seguir()">
            Seguir chamado
          </button>
          <button
            type="button"
            class="btn-secondary"
            *ngIf="m.acoes?.podeDeixarDeSeguir"
            [class.is-loading]="saving"
            [disabled]="saving"
            (click)="deixarDeSeguir()">
            Deixar de seguir
          </button>
          <button
            type="button"
            class="btn-gravar"
            *ngIf="m.acoes?.podeSolicitarReabertura"
            [disabled]="saving"
            (click)="abrirModal('reabertura')">
            Solicitar reabertura
          </button>
          <button
            type="button"
            class="btn-excluir"
            *ngIf="m.acoes?.podeCancelar"
            [disabled]="saving"
            (click)="abrirModal('cancelar')">
            Cancelar chamado
          </button>
          <button type="button" class="btn-cancelar" [disabled]="saving" (click)="voltar()">Voltar</button>
        </div>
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
      *ngIf="modalMorador"
      appAnexarAoBody
      role="presentation"
      (click)="fecharModal()"
      (keydown.escape)="fecharModal()">
      <div
        class="confirm-modal modal-sge-form ch-det-modal"
        (click)="$event.stopPropagation()"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ch-mor-modal-titulo">
        <header class="captura-modal__topo ch-det-modal__topo">
          <div class="ch-det-modal__titulo-grupo">
            <span class="ch-det-modal__titulo-icone" aria-hidden="true">
              <app-icone [nome]="modalMorador === 'cancelar' ? 'x' : 'rotate-ccw'" [tamanho]="20" />
            </span>
            <h2 id="ch-mor-modal-titulo">{{ modalMorador === 'cancelar' ? 'Cancelar chamado' : 'Solicitar reabertura' }}</h2>
          </div>
          <button type="button" class="btn-ghost btn-icon btn-icon--sm" aria-label="Fechar" [disabled]="saving" (click)="fecharModal()">
            <app-icone nome="x" [tamanho]="16" />
          </button>
        </header>

        <div class="modal-sge-form__corpo ch-det-modal__corpo">
          <ng-container [ngSwitch]="modalMorador">
            <ng-container *ngSwitchCase="'cancelar'">
              <p class="modal-sge-texto-ajuda">Esta ação não pode ser desfeita enquanto o chamado estiver aberto.</p>
            </ng-container>
            <ng-container *ngSwitchCase="'reabertura'">
              <div class="form-group">
                <label for="ch-reab-motivo">Motivo <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <textarea id="ch-reab-motivo" rows="4" [(ngModel)]="motivoReabertura" [disabled]="saving"></textarea>
              </div>
              <app-chamado-imagens-anexo
                [imagens]="imagensReabertura"
                [disabled]="saving"
                (arquivoSelecionado)="adicionarImagemReabertura($event)"
                (remover)="removerImagemReabertura($event)" />
            </ng-container>
          </ng-container>
        </div>

        <footer class="modal-sge-form__rodape">
          <button type="button" class="btn-cancelar-modal" (click)="fecharModal()" [disabled]="saving">
            {{ modalMorador === 'cancelar' ? 'Voltar' : 'Cancelar' }}
          </button>
          <button
            type="button"
            [class]="modalMorador === 'cancelar' ? 'btn-danger' : 'btn-gravar'"
            [class.is-loading]="saving"
            [disabled]="saving || (modalMorador === 'reabertura' && !motivoReabertura.trim())"
            (click)="modalMorador === 'cancelar' ? confirmarCancelar() : enviarReabertura()">
            {{ modalMorador === 'cancelar' ? 'Confirmar cancelamento' : 'Enviar' }}
          </button>
        </footer>
      </div>
    </div>
  `,
})
export class MoradorChamadoDetalheComponent implements OnInit, OnDestroy {
  @ViewChild('histScroll') histScroll?: ElementRef<HTMLElement>;

  model: ChamadoDetalhe | null = null;
  carregando = true;
  erroCarregamento: string | null = null;
  complemento = '';
  imagensComplemento: ChamadoImagemLocal[] = [];
  motivoReabertura = '';
  imagensReabertura: ChamadoImagemLocal[] = [];
  modalMorador: ModalMorador = null;
  saving = false;
  idVinculo?: number;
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
  readonly classeSituacao = classeBadgeSituacaoChamado;
  readonly rotuloHistorico = rotuloTipoHistoricoChamado;
  readonly iconeHistorico = iconeTipoHistoricoChamado;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private morador: ChamadosMoradorService,
    private anexos: ChamadosService,
    private auth: AuthService,
    private toast: ToastService,
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('idChamado');
    this.auth.listarMinhasUnidades().subscribe({
      next: u => {
        const comVinculo = u.find(x => x.idVinculo != null && x.idVinculo > 0);
        this.idVinculo = comVinculo?.idVinculo ?? undefined;
      },
    });
    if (!id) {
      this.carregando = false;
      this.erroCarregamento = 'Identificador do chamado inválido.';
      return;
    }
    this.recarregar(id);
  }

  ngOnDestroy(): void {
    this.anexoCache.liberar();
    liberarImagensLocal(this.imagensComplemento);
    liberarImagensLocal(this.imagensReabertura);
  }

  situacaoReaberturaRecusada(m: ChamadoDetalhe): boolean {
    if (m.reaberturaPendente || m.situacao !== CHAMADO_SITUACAO.finalizado) return false;
    return m.historico.some(h => h.tipoHistorico === 'REABERTURA_REJEITADA');
  }

  adicionarImagemComplemento(file: File): void {
    this.imagensComplemento = adicionarImagemLocal(this.imagensComplemento, file, this.imagemMaxPorEnvio);
  }

  removerImagemComplemento(indice: number): void {
    this.imagensComplemento = removerImagemLocal(this.imagensComplemento, indice);
  }

  adicionarImagemReabertura(file: File): void {
    this.imagensReabertura = adicionarImagemLocal(this.imagensReabertura, file, this.imagemMaxPorEnvio);
  }

  removerImagemReabertura(indice: number): void {
    this.imagensReabertura = removerImagemLocal(this.imagensReabertura, indice);
  }

  abrirModal(modal: ModalMorador): void {
    if (this.saving) return;
    this.modalMorador = modal;
    if (modal === 'reabertura') {
      this.motivoReabertura = '';
      liberarImagensLocal(this.imagensReabertura);
      this.imagensReabertura = [];
    }
  }

  fecharModal(): void {
    if (this.saving) return;
    liberarImagensLocal(this.imagensReabertura);
    this.imagensReabertura = [];
    this.modalMorador = null;
  }

  private recarregar(id: string): void {
    this.carregando = true;
    this.erroCarregamento = null;
    this.fecharViewer();
    this.anexoCache.liberar();
    this.anexoUrls = {};
    this.anexoFalhas = new Set();
    this.morador.obter(id).subscribe({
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

  private concluirMovimentacao(id: string, sucesso: string): void {
    this.saving = false;
    this.toast.showSuccess(sucesso);
    this.rolarHistoricoAposRender = true;
    this.recarregar(id);
  }

  private prefetchAnexosHistorico(m: ChamadoDetalhe): void {
    for (const h of m.historico ?? []) {
      for (const a of h.anexos ?? []) {
        this.carregarAnexoCache(a.idChamadoAnexo);
      }
    }
  }

  private carregarAnexoCache(idAnexo: number): void {
    this.anexoCache.obter(idAnexo, id => this.anexos.baixarAnexo(id)).subscribe({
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
    this.anexoCache.obter(id, x => this.anexos.baixarAnexo(x)).subscribe({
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

  enviarComplemento(): void {
    const id = this.model?.idChamado;
    const v = this.idVinculo ?? this.model?.autor?.idVinculo;
    if (!id || !v || !this.complemento.trim() || this.saving) return;
    this.saving = true;
    const arquivos = this.imagensComplemento.length ? arquivosDasImagensLocal(this.imagensComplemento) : undefined;
    const chave = crypto.randomUUID();
    this.morador.complementar(id, this.complemento.trim(), v, arquivos, chave).subscribe({
      next: () => {
        this.complemento = '';
        liberarImagensLocal(this.imagensComplemento);
        this.imagensComplemento = [];
        this.concluirMovimentacao(String(id), 'Complemento enviado.');
      },
      error: () => {
        this.rolarHistoricoAposRender = false;
        this.saving = false;
        this.toast.showError('Não foi possível enviar.');
      },
    });
  }

  enviarReabertura(): void {
    const id = this.model?.idChamado;
    const v = this.idVinculo ?? this.model?.autor?.idVinculo;
    const motivo = this.motivoReabertura.trim();
    if (!id || !v || !motivo || this.saving) return;
    this.saving = true;
    const arquivos = this.imagensReabertura.length ? arquivosDasImagensLocal(this.imagensReabertura) : undefined;
    const chave = crypto.randomUUID();
    this.morador.solicitarReabertura(id, motivo, v, arquivos, chave).subscribe({
      next: () => {
        liberarImagensLocal(this.imagensReabertura);
        this.imagensReabertura = [];
        this.modalMorador = null;
        this.concluirMovimentacao(String(id), CHAMADO_FEEDBACK_SUCESSO.reaberturaSolicitada);
      },
      error: () => {
        this.rolarHistoricoAposRender = false;
        this.saving = false;
        this.toast.showError('Não foi possível solicitar reabertura.');
      },
    });
  }

  seguir(): void {
    const id = this.model?.idChamado;
    const v = this.idVinculo;
    if (!id || !v || this.saving) return;
    this.saving = true;
    this.morador.seguir(id, v).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess('Você passou a acompanhar este chamado.');
        this.recarregar(String(id));
      },
      error: () => {
        this.saving = false;
        this.toast.showError('Não foi possível seguir.');
      },
    });
  }

  deixarDeSeguir(): void {
    const id = this.model?.idChamado;
    const v = this.idVinculo;
    if (!id || !v || this.saving) return;
    this.saving = true;
    this.morador.deixarDeSeguir(id, v).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess('Você deixou de acompanhar.');
        this.recarregar(String(id));
      },
      error: () => {
        this.saving = false;
        this.toast.showError('Não foi possível atualizar.');
      },
    });
  }

  confirmarCancelar(): void {
    const id = this.model?.idChamado;
    const v = this.idVinculo ?? this.model?.autor?.idVinculo;
    if (!id || !v || this.saving) return;
    this.saving = true;
    this.morador.cancelar(id, v).subscribe({
      next: () => {
        this.modalMorador = null;
        this.concluirMovimentacao(String(id), CHAMADO_FEEDBACK_SUCESSO.cancelado);
      },
      error: () => {
        this.rolarHistoricoAposRender = false;
        this.saving = false;
        this.toast.showError('Não foi possível cancelar.');
      },
    });
  }

  voltar(): void {
    this.router.navigate(['/meus-chamados']);
  }
}
