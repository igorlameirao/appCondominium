import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ModalImagemVisualizacaoComponent } from '../../shared/modal-imagem-visualizacao/modal-imagem-visualizacao.component';
import { ToastService } from '../../core/services/toast.service';
import { GuardaEncomendaService } from './guardaencomenda.service';
import { EncomendaEvento, GuardaEncomendaDetalhe } from './guardaencomenda.model';
import {
  rotuloMetodoValidacao,
  rotuloSituacaoEncomenda,
  rotuloTipoEvento,
  rotuloTipoRetirante,
  SITUACAO_ENCOMENDA,
} from './encomenda.constants';
import { PermissionService } from '../../core/services/permission.service';
import { UnidadeService } from '../unidade/unidade.service';
import { rotuloUnidadeExibicao } from '../unidade/unidade-rotulo.util';
import { LocalService } from '../local/local.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { GuardaEncomendaReceberSessaoService } from './guardaencomenda-receber-sessao.service';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';

type FotoPainelEstado = 'idle' | 'carregando' | 'ok' | 'vazio' | 'erro';

@Component({
  selector: 'app-guardaencomenda-detalhe',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ModalImagemVisualizacaoComponent],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/guardaencomenda">Encomendas</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ carregandoPrincipal ? 'Detalhe' : (model.codigoEncomenda || 'Detalhe') }}</span>
          </nav>
          <div class="ge-det__cab">
            <div class="ge-det__cab-titulos">
              <h1 class="cad-titulo">Detalhe da encomenda</h1>
              <div class="ge-det__meta" role="status">
                <ng-container *ngIf="!carregandoPrincipal; else skCabecalho">
                  <p class="ge-det__codigo" id="ge-det-codigo">{{ model.codigoEncomenda || '—' }}</p>
                  <span
                    class="lst-badge ge-det__situacao"
                    [class.lst-badge--aviso]="model.situacao === situacaoPendente"
                    [class.lst-badge--sucesso]="model.situacao === situacaoRetirado">{{ rotuloSituacao(model.situacao) }}</span>
                </ng-container>
                <ng-template #skCabecalho>
                  <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 140px; height: 28px;" aria-hidden="true"></span>
                  <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--badge" aria-hidden="true"></span>
                </ng-template>
              </div>
            </div>
          </div>
        </header>

        <section class="cad-card form-page cad-card--secao-unica">
          <div class="ge-det__principal-grid">
            <div class="ge-det__dados-col">
              <div class="cad-secao ge-mor-det__secao-cab" id="ge-det-dados-titulo">
                <app-icone class="cad-secao__icone" nome="package" [tamanho]="26" aria-hidden="true" />
                <div>
                  <h2 class="cad-secao__titulo">Dados da encomenda</h2>
                </div>
              </div>

              <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-det__faixa--dados1" role="list">
                <div class="ge-mor-det__campo" role="listitem">
                  <span class="ge-mor-det__rotulo">Unidade</span>
                  <span *ngIf="!carregandoPrincipal" class="ge-mor-det__valor">{{ rotuloUnidade }}</span>
                  <span *ngIf="carregandoPrincipal" class="ge-mor-det__valor ge-mor-det__valor--sk" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
                  </span>
                </div>
                <div class="ge-mor-det__campo" role="listitem">
                  <span class="ge-mor-det__rotulo">Destinatário</span>
                  <span *ngIf="!carregandoPrincipal" class="ge-mor-det__valor">{{ rotuloDestinatario }}</span>
                  <span *ngIf="carregandoPrincipal" class="ge-mor-det__valor ge-mor-det__valor--sk" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
                  </span>
                </div>
              </div>

              <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados2" role="list">
                <div class="ge-mor-det__campo" role="listitem">
                  <span class="ge-mor-det__rotulo">Recebida em</span>
                  <span *ngIf="!carregandoPrincipal" class="ge-mor-det__valor">{{ model.dataHoraEntrada | date:'dd/MM/yyyy HH:mm' }}</span>
                  <span *ngIf="carregandoPrincipal" class="ge-mor-det__valor ge-mor-det__valor--sk" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
                  </span>
                </div>
                <div class="ge-mor-det__campo ge-mor-det__campo--transportadora" role="listitem">
                  <span class="ge-mor-det__rotulo">Transportadora</span>
                  <span *ngIf="!carregandoPrincipal" class="ge-mor-det__valor">{{ model.transportadora || '—' }}</span>
                  <span *ngIf="carregandoPrincipal" class="ge-mor-det__valor ge-mor-det__valor--sk" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
                  </span>
                </div>
              </div>

              <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados3" role="list">
                <div class="ge-mor-det__campo ge-mor-det__campo--rastreio" role="listitem">
                  <span class="ge-mor-det__rotulo">Rastreio</span>
                  <span *ngIf="!carregandoPrincipal" class="ge-mor-det__valor">{{ model.codigoRastreio || '—' }}</span>
                  <span *ngIf="carregandoPrincipal" class="ge-mor-det__valor ge-mor-det__valor--sk" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
                  </span>
                </div>
                <div class="ge-mor-det__campo ge-mor-det__campo--local" role="listitem">
                  <span class="ge-mor-det__rotulo">Local de armazenamento</span>
                  <span *ngIf="!carregandoPrincipal" class="ge-mor-det__valor">{{ rotuloLocal }}</span>
                  <span *ngIf="carregandoPrincipal" class="ge-mor-det__valor ge-mor-det__valor--sk" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
                  </span>
                </div>
              </div>
            </div>

            <aside class="ge-det__foto" aria-labelledby="ge-det-foto-titulo">
              <div class="ge-det__foto-cab">
                <app-icone nome="camera" [tamanho]="20" aria-hidden="true" />
                <h3 class="ge-det__foto-titulo" id="ge-det-foto-titulo">Fotografia da encomenda</h3>
              </div>
              <div
                *ngIf="fotoPainelEstado !== 'ok'"
                class="ge-det__foto-area"
                [attr.aria-busy]="fotoPainelEstado === 'carregando' ? true : null">
                <ng-container [ngSwitch]="fotoPainelEstado">
                  <ng-container *ngSwitchCase="'carregando'">
                    <span class="ge-mor-det__pass-spinner" aria-hidden="true"></span>
                    <span class="sr-only">Carregando fotografia…</span>
                  </ng-container>
                  <div *ngSwitchCase="'vazio'" class="ge-det__foto-vazio" role="status">
                    <app-icone nome="image" [tamanho]="28" aria-hidden="true" />
                    <span>Nenhuma fotografia disponível</span>
                  </div>
                  <div *ngSwitchCase="'erro'" class="ge-det__foto-vazio" role="alert">
                    <app-icone nome="alert-circle" [tamanho]="24" aria-hidden="true" />
                    <span>Não foi possível carregar a fotografia</span>
                    <button type="button" class="btn-secondary btn-sm" (click)="recarregarFotoPainel()">Tentar novamente</button>
                  </div>
                  <div *ngSwitchDefault class="ge-det__foto-vazio" aria-hidden="true">
                    <span class="ge-mor-det__pass-sk" style="width: 48px; height: 48px; border-radius: 8px;"></span>
                  </div>
                </ng-container>
              </div>
              <button
                *ngIf="fotoPainelEstado === 'ok'"
                type="button"
                class="ge-det__foto-area ge-det__foto-area--clicavel"
                (click)="abrirFotoModal()"
                [attr.aria-label]="'Ampliar fotografia da encomenda ' + (model.codigoEncomenda || '')">
                <img class="ge-det__foto-img" [src]="urlFotoPainel" alt="Fotografia da encomenda" />
              </button>
            </aside>
          </div>

          <div class="ge-det__retirada" *ngIf="!carregandoPrincipal && !pendente" aria-labelledby="ge-det-retirada-titulo">
            <div class="cad-secao ge-mor-det__secao-cab" id="ge-det-retirada-titulo">
              <app-icone class="cad-secao__icone" nome="upload" [tamanho]="22" aria-hidden="true" />
              <div>
                <h2 class="cad-secao__titulo">Retirada</h2>
              </div>
            </div>
            <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados2" role="list">
              <div class="ge-mor-det__campo" role="listitem">
                <span class="ge-mor-det__rotulo">Retirada em</span>
                <span class="ge-mor-det__valor">{{ model.dataHoraRetirada | date:'dd/MM/yyyy HH:mm' }}</span>
              </div>
              <div class="ge-mor-det__campo" role="listitem">
                <span class="ge-mor-det__rotulo">Tipo de retirante</span>
                <span class="ge-mor-det__valor">{{ rotuloTipoRetirante(model.tipoRetirante) }}</span>
              </div>
            </div>
            <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados3" role="list">
              <div class="ge-mor-det__campo" role="listitem">
                <span class="ge-mor-det__rotulo">Nome</span>
                <span class="ge-mor-det__valor">{{ model.nomeRetirante || '—' }}</span>
              </div>
              <div class="ge-mor-det__campo" role="listitem">
                <span class="ge-mor-det__rotulo">Método</span>
                <span class="ge-mor-det__valor">{{ rotuloMetodo(model.metodoValidacao) }}</span>
              </div>
            </div>
            <div class="ge-mor-det__faixa ge-mor-det__faixa--retirada" *ngIf="podeVerDocumento && model.documentoRetirante" role="list">
              <div class="ge-mor-det__campo" role="listitem">
                <span class="ge-mor-det__rotulo">Documento</span>
                <span class="ge-mor-det__valor">{{ model.documentoRetirante }}</span>
              </div>
            </div>
          </div>

          <section class="cad-painel-card ge-det__historico-panel" aria-labelledby="ge-det-historico-titulo">
            <button
              type="button"
              class="cad-secao cad-secao--com-acao ge-mor-det__auth-toggle ge-det__historico-toggle"
              id="ge-det-historico-titulo"
              (click)="alternarHistoricoExpandido()"
              [attr.aria-expanded]="historicoExpandido"
              aria-controls="ge-det-historico-corpo"
              [disabled]="carregandoPrincipal">
              <span class="cad-secao__inicio">
                <app-icone class="cad-secao__icone" nome="clock" [tamanho]="26" aria-hidden="true" />
                <div>
                  <h2 class="cad-secao__titulo">Histórico da encomenda</h2>
                  <p *ngIf="!historicoExpandido" class="cad-secao__texto">
                    <ng-container *ngIf="rotuloContagemEventos; else historicoRecolherHint">{{ rotuloContagemEventos }}</ng-container>
                    <ng-template #historicoRecolherHint>Clique para consultar os eventos</ng-template>
                  </p>
                </div>
              </span>
              <span *ngIf="rotuloContagemEventos && historicoExpandido" class="ge-det__historico-badge">{{ rotuloContagemEventos }}</span>
              <span class="cad-secao__acao ge-mor-det__auth-toggle__seta" aria-hidden="true">
                <app-icone [nome]="historicoExpandido ? 'chevron-up' : 'chevron-down'" [tamanho]="16" />
              </span>
            </button>

            <div class="cad-painel-card__corpo" id="ge-det-historico-corpo" *ngIf="historicoExpandido">
              <div *ngIf="carregandoHistorico" class="ge-det__historico-aguarde" role="status" aria-live="polite">
                <span class="ge-mor-det__pass-spinner ge-mor-det__pass-spinner--sm" aria-hidden="true"></span>
                <span>Carregando eventos…</span>
              </div>

              <div
                *ngIf="erroHistorico && !carregandoHistorico"
                class="lst-vazio lst-vazio--bloco lst-vazio--erro ge-det__historico-erro"
                role="alert">
                <app-icone nome="alert-circle" [tamanho]="24" />
                <p class="lst-vazio__titulo">Não foi possível carregar o histórico</p>
                <p class="lst-vazio__texto">{{ erroHistorico }}</p>
                <button type="button" class="btn-secondary" (click)="recarregarHistorico()">Tentar novamente</button>
              </div>

              <ng-container *ngIf="!carregandoHistorico && !erroHistorico && eventosHistorico !== null">
                <div class="ge-det__historico-scroll" *ngIf="eventosHistorico.length; else historicoVazio">
                  <table class="ge-det__eventos">
                    <thead>
                      <tr>
                        <th scope="col">Data e hora</th>
                        <th scope="col">Evento</th>
                        <th scope="col">Detalhe</th>
                        <th scope="col">Responsável</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr *ngFor="let ev of eventosHistorico">
                        <td>{{ ev.dataHoraEvento | date:'dd/MM/yyyy HH:mm' }}</td>
                        <td>{{ rotuloEvento(ev.tipoEvento) }}</td>
                        <td>{{ ev.detalhe || '—' }}</td>
                        <td>{{ rotuloResponsavelEvento(ev) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <ng-template #historicoVazio>
                  <p class="ge-det__historico-vazio" role="status">Nenhum evento registrado.</p>
                </ng-template>
              </ng-container>
            </div>
          </section>

          <div class="actions form-actions cad-acoes">
            <span class="cad-acoes__espaco"></span>
            <button
              *ngIf="!carregandoPrincipal && pendente && podeAlterar"
              type="button"
              class="btn-gravar ge-det__btn-retirada"
              (click)="irRetirar()">
              <app-icone nome="upload" [tamanho]="16" /> Registrar retirada
            </button>
            <button type="button" class="btn-cancelar" (click)="voltar()">
              <app-icone nome="chevron-left" [tamanho]="16" /> Voltar
            </button>
          </div>
        </section>
      </div>
    </div>

    <app-modal-imagem-visualizacao
      *ngIf="modalFotoAberto && urlFotoModal"
      [url]="urlFotoModal"
      [titulo]="tituloFotoModal"
      (fechar)="fecharFoto()" />
  `,
  styles: [`
    .ge-det__retirada {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
    }
    .cad-acoes .btn-gravar app-icone,
    .cad-acoes .btn-cancelar app-icone { margin-right: 4px; vertical-align: middle; }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `],
})
export class GuardaEncomendaDetalheComponent implements OnInit, OnDestroy {
  model: GuardaEncomendaDetalhe = { idGuardaEncomenda: 0 };
  carregandoPrincipal = true;
  private readonly toast = inject(ToastService);

  rotuloUnidade = '—';
  rotuloDestinatario = '—';
  rotuloLocal = '—';

  fotoPainelEstado: FotoPainelEstado = 'idle';
  urlFotoPainel: string | null = null;

  urlFotoModal: string | null = null;
  modalFotoAberto = false;

  historicoExpandido = false;
  carregandoHistorico = false;
  eventosHistorico: EncomendaEvento[] | null = null;
  erroHistorico: string | null = null;

  readonly situacaoPendente = SITUACAO_ENCOMENDA.pendente;
  readonly situacaoRetirado = SITUACAO_ENCOMENDA.retirado;
  readonly rotuloSituacao = rotuloSituacaoEncomenda;
  readonly rotuloTipoRetirante = rotuloTipoRetirante;
  readonly rotuloMetodo = rotuloMetodoValidacao;
  readonly rotuloEvento = rotuloTipoEvento;
  readonly permissionKey = 'GUARDAENCOMENDA';

  private idEncomenda: string | null = null;

  private readonly sessaoReceber = inject(GuardaEncomendaReceberSessaoService);

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly service: GuardaEncomendaService,
    private readonly permissions: PermissionService,
    private readonly unidadeService: UnidadeService,
    private readonly localService: LocalService,
  ) {}

  get pendente(): boolean { return this.model.situacao === SITUACAO_ENCOMENDA.pendente; }
  get podeAlterar(): boolean { return this.permissions.can(this.permissionKey, 'Alterar'); }
  get podeVerDocumento(): boolean { return this.permissions.can(this.permissionKey, 'Visualizar'); }
  get temFotografia(): boolean { return !!this.model.chaveFotoEncomenda?.trim(); }
  get tituloFotoModal(): string {
    return this.model.codigoEncomenda ? `Foto — ${this.model.codigoEncomenda}` : 'Fotografia da encomenda';
  }

  get rotuloContagemEventos(): string | null {
    if (this.eventosHistorico === null) return null;
    const n = this.eventosHistorico.length;
    return n === 1 ? '1 evento' : `${n} eventos`;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('idGuardaEncomenda');
    if (!id) { this.voltar(); return; }
    this.idEncomenda = id;
    this.carregarDetalhe(id);
  }

  ngOnDestroy(): void {
    this.revogarUrlFoto();
    this.revogarUrlFotoPainel();
  }

  rotuloResponsavelEvento(ev: EncomendaEvento): string {
    const nome = ev.nomeResponsavel?.trim();
    if (nome) return nome;
    if (ev.idPessoaAtor) return `Pessoa #${ev.idPessoaAtor}`;
    if (ev.idVinculoAtor) return `Vínculo #${ev.idVinculoAtor}`;
    return '—';
  }

  alternarHistoricoExpandido(): void {
    if (this.carregandoPrincipal) return;
    this.historicoExpandido = !this.historicoExpandido;
    if (this.historicoExpandido && this.eventosHistorico === null && !this.carregandoHistorico) {
      this.carregarHistorico();
    }
  }

  abrirFotoModal(): void {
    if (this.urlFotoPainel) {
      this.urlFotoModal = this.urlFotoPainel;
      this.modalFotoAberto = true;
    }
  }

  fecharFoto(): void {
    this.modalFotoAberto = false;
    this.urlFotoModal = null;
  }

  recarregarFotoPainel(): void {
    this.iniciarFotoPainel();
  }

  recarregarHistorico(): void {
    this.eventosHistorico = null;
    this.erroHistorico = null;
    this.carregarHistorico();
  }

  irRetirar(): void {
    this.router.navigate(['/guardaencomenda', this.model.idGuardaEncomenda, 'retirar']);
  }

  voltar(): void {
    const id = this.idEncomenda ?? this.route.snapshot.paramMap.get('idGuardaEncomenda');
    if (id && this.sessaoReceber.consumirRetornoDetalheParaReceber(id)) {
      const snap = this.sessaoReceber.lerConfirmacao();
      if (snap) {
        void this.router.navigate(['/guardaencomenda/receber'], {
          state: { restaurarConfirmacao: true },
        });
        return;
      }
    }
    void this.router.navigate(['/guardaencomenda']);
  }

  private carregarDetalhe(id: string): void {
    this.carregandoPrincipal = true;
    this.model = { idGuardaEncomenda: 0 };
    this.rotuloUnidade = '—';
    this.rotuloDestinatario = '—';
    this.rotuloLocal = '—';

    this.service.obter(id).pipe(
      switchMap(m => {
        if (!m?.idGuardaEncomenda) {
          throw new Error('not_found');
        }
        const rotuloLocal$ = m.rotuloLocalArmazenamento?.trim()
          ? of(m.rotuloLocalArmazenamento.trim())
          : m.idLocal
            ? this.localService.getById(m.idLocal).pipe(
              map(l => String(l.descricao ?? m.idLocal)),
              catchError(() => of('—')),
            )
            : of('—');

        const unidade$ = m.idUnidade
          ? this.unidadeService.getById(m.idUnidade).pipe(catchError(() => of(null)))
          : of(null);

        const moradores$ = m.idUnidade && m.idVinculoDestinatario
          ? this.service.moradoresPorUnidade(m.idUnidade).pipe(catchError(() => of([])))
          : of([]);

        return forkJoin({
          model: of(m),
          unidade: unidade$,
          moradores: moradores$,
          local: rotuloLocal$,
        });
      }),
    ).subscribe({
      next: ({ model, unidade, moradores, local }) => {
        this.model = model;
        this.rotuloUnidade = unidade ? rotuloUnidadeExibicao(unidade) : '—';
        if (model.idVinculoDestinatario) {
          const dest = moradores.find(x => x.idVinculo === model.idVinculoDestinatario);
          this.rotuloDestinatario = dest?.nome?.trim() || `Vínculo ${model.idVinculoDestinatario}`;
        } else {
          this.rotuloDestinatario = '—';
        }
        this.rotuloLocal = local || '—';
        this.carregandoPrincipal = false;
        this.iniciarFotoPainel();
      },
      error: () => {
        this.carregandoPrincipal = false;
        this.fotoPainelEstado = 'vazio';
        this.toast.showError('Encomenda não encontrada.');
        this.voltar();
      },
    });
  }

  private iniciarFotoPainel(): void {
    this.revogarUrlFotoPainel();
    if (!this.idEncomenda || !this.temFotografia) {
      this.fotoPainelEstado = 'vazio';
      return;
    }
    this.fotoPainelEstado = 'carregando';
    this.service.baixarFoto(this.idEncomenda).subscribe({
      next: blob => {
        if (!blob?.size) {
          this.fotoPainelEstado = 'vazio';
          return;
        }
        this.urlFotoPainel = URL.createObjectURL(blob);
        this.fotoPainelEstado = 'ok';
      },
      error: () => {
        this.fotoPainelEstado = 'erro';
      },
    });
  }

  private carregarHistorico(): void {
    if (!this.idEncomenda || this.carregandoHistorico) return;
    this.carregandoHistorico = true;
    this.erroHistorico = null;
    this.service.listarEventos(this.idEncomenda).subscribe({
      next: ev => {
        this.eventosHistorico = ev ?? [];
        this.carregandoHistorico = false;
      },
      error: err => {
        this.carregandoHistorico = false;
        this.eventosHistorico = null;
        this.erroHistorico = mensagemErroHttp(err, 'Falha ao consultar eventos.');
      },
    });
  }

  private revogarUrlFoto(): void {
    if (this.urlFotoModal?.startsWith('blob:') && this.urlFotoModal !== this.urlFotoPainel) {
      URL.revokeObjectURL(this.urlFotoModal);
    }
    this.urlFotoModal = null;
  }

  private revogarUrlFotoPainel(): void {
    if (this.urlFotoPainel?.startsWith('blob:')) {
      URL.revokeObjectURL(this.urlFotoPainel);
    }
    this.urlFotoPainel = null;
  }
}