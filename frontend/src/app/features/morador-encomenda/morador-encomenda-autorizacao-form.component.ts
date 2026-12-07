import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/services/auth.service';
import { MoradorEncomendaService } from './morador-encomenda.service';
import { SITUACAO_ENCOMENDA, TIPO_AUTORIZACAO } from '../guardaencomenda/encomenda.constants';
import {
  ModoValidadeAutorizacaoPermanente,
  resolverDataValidadePermanente,
} from '../guardaencomenda/autorizacao-validade.util';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import {
  AutorizacaoEncomendaVinculoMorador,
  GuardaEncomendaResumo,
  PessoaAutorizacaoRetiradaLookup,
} from '../guardaencomenda/guardaencomenda.model';
import { LocalService } from '../local/local.service';
import { catchError, forkJoin, map, of, Subscription, switchMap } from 'rxjs';

@Component({
  selector: 'app-morador-encomenda-autorizacao-form',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    Icone,
    FormsModule,
    ComboboxCustomizadaComponent,
    CampoDataComponent,
  ],
  host: { class: 'form-page form-page--wide' },
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/minhas-encomendas/autorizacoes">Autorizações</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ modoEdicao ? 'Editar' : 'Nova' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ modoEdicao ? 'Editar autorização' : 'Nova autorização' }}</h1>
          <p class="cad-subtitulo">
            {{ modoEdicao ? 'Altere apenas os campos permitidos para esta autorização' : (modoPontual ? 'Pontual — uma encomenda específica' : 'Pontual ou permanente para suas encomendas') }}
          </p>
        </header>

        <section class="cad-card form-page">
          <form id="formMorAuth" novalidate (ngSubmit)="submit(f)" #f="ngForm">
            <div class="form-scroll cad-form-scroll ge-mor-det">
              <section class="cad-painel-card ge-mor-det__auth" aria-labelledby="ge-mor-auth-nova-titulo">
                <div class="cad-secao ge-mor-det__secao-cab ge-mor-auth-nova__secao" id="ge-mor-auth-nova-titulo">
                  <app-icone class="cad-secao__icone" nome="user-round-check" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Autorizar retirada</h2>
                  </div>
                </div>
                <div class="cad-painel-card__corpo">
                  <div
                    *ngIf="!modoPontual && !modoEdicao"
                    class="ge-mor-det__tipos"
                    role="radiogroup"
                    aria-label="Tipo de autorização">
                    <button
                      type="button"
                      class="ge-mor-det__tipo"
                      [class.ge-mor-det__tipo--ativo]="tipoAutorizacao === tipoPontual"
                      role="radio"
                      [attr.aria-checked]="tipoAutorizacao === tipoPontual"
                      (click)="selecionarTipo(tipoPontual)"
                      [disabled]="saving">
                      <span class="ge-mor-det__tipo-marca" aria-hidden="true">
                        <app-icone *ngIf="tipoAutorizacao === tipoPontual" nome="check" [tamanho]="14" />
                      </span>
                      <span class="ge-mor-det__tipo-texto">
                        <strong>Pontual</strong>
                        <small>Somente para encomendas específicas.</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      class="ge-mor-det__tipo"
                      [class.ge-mor-det__tipo--ativo]="tipoAutorizacao === tipoPermanente"
                      role="radio"
                      [attr.aria-checked]="tipoAutorizacao === tipoPermanente"
                      (click)="selecionarTipo(tipoPermanente)"
                      [disabled]="saving">
                      <span class="ge-mor-det__tipo-marca" aria-hidden="true">
                        <app-icone *ngIf="tipoAutorizacao === tipoPermanente" nome="check" [tamanho]="14" />
                      </span>
                      <span class="ge-mor-det__tipo-texto">
                        <strong>Permanente</strong>
                        <small>Para encomendas futuras, até revogação ou término da validade.</small>
                      </span>
                    </button>
                  </div>

                  <div class="form-group" *ngIf="fkVinculo.length > 1 && tipoAutorizacao === tipoPermanente && !modoPontual">
                    <label>Unidade / vínculo *</label>
                    <app-combobox-customizada
                      [options]="fkVinculo"
                      [(value)]="idVinculoConcedente"
                      [required]="true"
                      [disabled]="saving"
                      ariaLabel="Vínculo concedente" />
                  </div>

                  <ng-container *ngIf="tipoAutorizacao === tipoPontual || modoPontual">
                    <div class="form-group" *ngIf="fkVinculo.length > 1">
                      <label>Unidade / vínculo *</label>
                      <app-combobox-customizada
                        [options]="fkVinculo"
                        [(value)]="idVinculoConcedente"
                        [required]="true"
                        [disabled]="saving"
                        (valueChange)="aoTrocarVinculoPontual()"
                        ariaLabel="Vínculo concedente" />
                    </div>

                    <fieldset class="ge-mor-det__selecao-encomendas">
                      <span class="ge-mor-det__rotulo ge-mor-det__rotulo--form">Selecione as encomendas *</span>
                      <span class="ge-mor-det__hint">Escolha uma ou mais encomendas pendentes.</span>
                      <div
                        *ngIf="pendentesElegiveis.length"
                        class="ge-mor-det__selecao-progresso"
                        role="group"
                        [attr.aria-label]="'Encomendas selecionadas: ' + selecaoEncomendasFracao">
                        <div class="ge-mor-det__selecao-progresso-cab">
                          <span class="ge-mor-det__selecao-progresso-titulo">Encomendas selecionadas</span>
                          <span class="ge-mor-det__selecao-progresso-fracao">{{ selecaoEncomendasFracao }}</span>
                        </div>
                        <div
                          class="ge-mor-det__selecao-progresso-trilha"
                          role="progressbar"
                          [attr.aria-valuenow]="selecaoEncomendasSelecionadas"
                          [attr.aria-valuemin]="0"
                          [attr.aria-valuemax]="selecaoEncomendasTotal"
                          [attr.aria-valuetext]="selecaoEncomendasFracao">
                          <div
                            class="ge-mor-det__selecao-progresso-preenchimento"
                            [style.width.%]="selecaoEncomendasProgressoPct"></div>
                        </div>
                        <p class="ge-mor-det__selecao-progresso-hint">{{ selecaoEncomendasRestantesMsg }}</p>
                      </div>
                      <p *ngIf="!pendentesElegiveis.length && idVinculoConcedente" class="ge-mor-det__hint ge-mor-det__hint--vazio">
                        Nenhuma encomenda pendente elegível neste vínculo.
                      </p>
                      <div
                        class="ge-mor-det__lista-scroll"
                        *ngIf="pendentesElegiveis.length"
                        role="region"
                        aria-label="Encomendas pendentes para seleção"
                        tabindex="0">
                        <ul class="ge-mor-det__lista-encomendas">
                          <li *ngFor="let e of pendentesElegiveis">
                            <label
                              class="ge-mor-det__item-encomenda"
                              [class.ge-mor-det__item-encomenda--ativo]="idsEncomendasSelecionadas.has(e.idGuardaEncomenda)">
                              <input
                                type="checkbox"
                                [checked]="idsEncomendasSelecionadas.has(e.idGuardaEncomenda)"
                                (change)="alternarEncomenda(e.idGuardaEncomenda, $event)"
                                [disabled]="saving || encomendaSelecaoBloqueada(e.idGuardaEncomenda)" />
                              <span class="ge-mor-det__item-linha">
                                <strong class="ge-mor-det__item-codigo">{{ e.codigoEncomenda || e.idGuardaEncomenda }}</strong>
                                <span class="ge-mor-det__item-data">{{ e.dataHoraEntrada | date:'dd/MM/yyyy HH:mm' }}</span>
                                <span class="ge-mor-det__item-par" [title]="'Transportadora: ' + (e.transportadora || '—')">
                                  <span class="ge-mor-det__item-par-lbl">Transp.</span>
                                  <span>{{ e.transportadora || '—' }}</span>
                                </span>
                                <span class="ge-mor-det__item-par" [title]="'Local: ' + rotuloLocalEncomenda(e.idGuardaEncomenda)">
                                  <span class="ge-mor-det__item-par-lbl">Local</span>
                                  <span>{{ rotuloLocalEncomenda(e.idGuardaEncomenda) }}</span>
                                </span>
                                <span class="ge-mor-det__item-par" [title]="'Rastreio: ' + (e.codigoRastreio || '—')">
                                  <span class="ge-mor-det__item-par-lbl">Rastreio</span>
                                  <span>{{ e.codigoRastreio || '—' }}</span>
                                </span>
                              </span>
                              <span *ngIf="!encomendaRetiradaVinculo(e.idGuardaEncomenda)" class="lst-badge lst-badge--aviso">Pendente</span>
                              <span *ngIf="encomendaRetiradaVinculo(e.idGuardaEncomenda)" class="lst-badge lst-badge--neutro">Retirada</span>
                            </label>
                          </li>
                        </ul>
                        <ul *ngIf="encomendasBloqueadasExibicao.length" class="ge-mor-det__lista-encomendas ge-mor-det__lista-encomendas--bloqueadas">
                          <li *ngFor="let b of encomendasBloqueadasExibicao">
                            <div class="ge-mor-det__item-encomenda ge-mor-det__item-encomenda--bloqueada">
                              <span class="ge-mor-det__item-linha">
                                <strong class="ge-mor-det__item-codigo">{{ b.codigoEncomenda || b.idGuardaEncomenda }}</strong>
                              </span>
                              <span class="lst-badge">Retirada — somente leitura</span>
                            </div>
                          </li>
                        </ul>
                      </div>
                      <input
                        type="hidden"
                        name="selecaoEncomendas"
                        [ngModel]="idsEncomendasSelecionadas.size ? 'ok' : null"
                        required />
                    </fieldset>

                    <div class="form-group">
                      <label for="nomeTerceiro">Nome do autorizado *</label>
                      <input
                        id="nomeTerceiro"
                        type="text"
                        name="nomeTerceiro"
                        required
                        [(ngModel)]="nomeTerceiro"
                        maxlength="200"
                        placeholder="Nome completo"
                        [disabled]="saving || (modoEdicao && nomeTerceiroBloqueado)" />
                    </div>

                    <p class="ge-mor-det__info-pontual" role="note">
                      <app-icone nome="info" [tamanho]="16" aria-hidden="true" />
                      <span><strong>Autorização pontual</strong> — O autorizado poderá retirar as encomendas selecionadas na portaria.</span>
                    </p>
                  </ng-container>

                  <ng-container *ngIf="tipoAutorizacao === tipoPermanente && !modoPontual">
                    <div class="form-group" *ngIf="modoEdicao">
                      <label>Pessoa autorizada</label>
                      <p class="ge-mor-det__hint ge-mor-det__hint--fixo">{{ pessoaPermanente?.nome || nomeTerceiro || '—' }}</p>
                      <p class="ge-mor-det__hint">A pessoa autorizada não pode ser substituída em autorização permanente.</p>
                    </div>
                    <div class="form-group" *ngIf="!modoEdicao">
                      <label for="pessoaAutorizadaMor">Pessoa autorizada *</label>
                      <p class="ge-mor-det__hint">Busque uma pessoa já cadastrada no condomínio.</p>
                      <app-combobox-customizada
                        inputId="pessoaAutorizadaMor"
                        [options]="fkPessoasAutorizacao"
                        [remoteTotalCount]="pessoaBuscaTotalCount"
                        [(value)]="idPessoaTerceiro"
                        (valueChange)="aoSelecionarPessoaAutorizada($event)"
                        (searchChange)="aoPesquisarPessoaAutorizada($event)"
                        [remoteSearch]="true"
                        [remoteLoading]="pessoaBuscaCarregando"
                        [remoteSearchError]="pessoaBuscaErro"
                        [minSearchLength]="3"
                        [required]="true"
                        [disabled]="saving"
                        placeholder="Pesquise por nome ou documento"
                        loadingMessage="Pesquisando pessoas..."
                        searchErrorMessage="Não foi possível buscar pessoas. Tente novamente."
                        emptyMessage="Nenhuma pessoa encontrada para esta pesquisa."
                        minLengthMessage="Digite pelo menos 3 caracteres para pesquisar."
                        ariaLabel="Pessoa autorizada" />
                      @if (pessoaPermanente) {
                        <p class="ge-mor-det__pessoa-consulta">
                          <a
                            [routerLink]="['/pessoas', pessoaPermanente.idPessoa]"
                            target="_blank"
                            rel="noopener noreferrer">
                            Consultar cadastro da pessoa
                          </a>
                        </p>
                      }
                      <input type="hidden" name="pessoaAutorizadaObrig" [ngModel]="idPessoaTerceiro" required />
                    </div>
                    <input *ngIf="modoEdicao && idPessoaTerceiro" type="hidden" name="pessoaAutorizadaObrigEdit" [ngModel]="idPessoaTerceiro" required />
                    <input type="hidden" name="modoValidadePermanente" [(ngModel)]="modoValidadePermanente" />
                    <section class="ge-mor-det__validade" aria-labelledby="ge-mor-validade-titulo-nova">
                      <div class="ge-mor-det__validade-cabecalho">
                        <span class="ge-mor-det__validade-icone" aria-hidden="true">
                          <app-icone nome="calendar" [tamanho]="18" />
                        </span>
                        <div class="ge-mor-det__validade-titulos">
                          <h3 class="ge-mor-det__validade-titulo" id="ge-mor-validade-titulo-nova">Validade da autorização</h3>
                          <p class="ge-mor-det__validade-subtitulo">Defina o período em que a autorização ficará ativa.</p>
                        </div>
                      </div>
                      <div class="ge-mor-det__validade-linha ge-mor-det__validade-linha--com-data">
                        <div class="ge-mor-det__validade-opcoes" role="radiogroup" aria-label="Modo de validade">
                          <button
                            type="button"
                            class="ge-mor-det__validade-opcao"
                            [class.ge-mor-det__validade-opcao--ativo]="modoValidadePermanente === 'indefinida'"
                            role="radio"
                            [attr.aria-checked]="modoValidadePermanente === 'indefinida'"
                            (click)="selecionarModoValidade('indefinida')"
                            [disabled]="saving">
                            <span class="ge-mor-det__validade-marca" aria-hidden="true">
                              <app-icone *ngIf="modoValidadePermanente === 'indefinida'" nome="check" [tamanho]="14" />
                            </span>
                            <span class="ge-mor-det__validade-icone-opcao" aria-hidden="true">
                              <app-icone nome="infinity" [tamanho]="20" />
                            </span>
                            <span class="ge-mor-det__validade-texto">
                              <strong>Sem data de término</strong>
                              <small>Válida até ser revogada.</small>
                            </span>
                          </button>
                          <button
                            type="button"
                            class="ge-mor-det__validade-opcao"
                            [class.ge-mor-det__validade-opcao--ativo]="modoValidadePermanente === 'comTermino'"
                            role="radio"
                            [attr.aria-checked]="modoValidadePermanente === 'comTermino'"
                            (click)="selecionarModoValidade('comTermino')"
                            [disabled]="saving">
                            <span class="ge-mor-det__validade-marca" aria-hidden="true">
                              <app-icone *ngIf="modoValidadePermanente === 'comTermino'" nome="check" [tamanho]="14" />
                            </span>
                            <span class="ge-mor-det__validade-icone-opcao" aria-hidden="true">
                              <app-icone nome="calendar" [tamanho]="20" />
                            </span>
                            <span class="ge-mor-det__validade-texto">
                              <strong>Por período</strong>
                              <small>Válida até a data informada.</small>
                            </span>
                          </button>
                        </div>
                        <div class="form-group ge-mor-det__validade-data">
                          <label for="dataValidadeTerminoMor">
                            Data de término
                            <span *ngIf="modoValidadePermanente === 'comTermino'" class="cad-obrigatorio" aria-hidden="true">*</span>
                          </label>
                          <app-campo-data
                            id="dataValidadeTerminoMor"
                            [(ngModel)]="dataValidade"
                            name="dataValidadeTermino"
                            [required]="modoValidadePermanente === 'comTermino'"
                            [feedbackVisual]="true"
                            [disabled]="modoValidadePermanente === 'indefinida' || saving" />
                        </div>
                      </div>
                      <p class="ge-mor-det__validade-info" role="note">
                        <app-icone nome="info" [tamanho]="16" aria-hidden="true" />
                        <span>{{ mensagemValidadeInfo }}</span>
                      </p>
                    </section>
                  </ng-container>
                </div>
              </section>
            </div>
          </form>
          <div class="actions form-actions cad-acoes">
            <button type="submit" class="btn-gravar" form="formMorAuth" [class.is-loading]="saving" [disabled]="saving">
              {{ modoEdicao ? 'Salvar alterações' : 'Salvar' }}
            </button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="voltar()" [disabled]="saving">Voltar</button>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .lst-badge--aviso { background: #fef3c7; color: #92400e; }
    .lst-badge--neutro { background: #e2e8f0; color: #475569; }
    .ge-mor-det__item-encomenda--bloqueada { opacity: 0.85; cursor: default; }
    .ge-mor-det__lista-encomendas--bloqueadas { margin-top: 8px; }
  `],
})
export class MoradorEncomendaAutorizacaoFormComponent implements OnInit {
  tipoAutorizacao: number = TIPO_AUTORIZACAO.permanente;
  readonly tipoPontual = TIPO_AUTORIZACAO.pontual;
  readonly tipoPermanente = TIPO_AUTORIZACAO.permanente;
  readonly pendente = SITUACAO_ENCOMENDA.pendente;
  idVinculoConcedente?: number;
  idGuardaEncomendaFixo?: number;
  nomeTerceiro = '';
  pessoaPermanente?: PessoaAutorizacaoRetiradaLookup;
  idPessoaTerceiro: number | null = null;
  fkPessoasAutorizacao: ComboboxOption[] = [];
  pessoaBuscaTotalCount: number | null = null;
  pessoaBuscaCarregando = false;
  pessoaBuscaErro = false;
  modoValidadePermanente: ModoValidadeAutorizacaoPermanente = 'indefinida';
  dataValidade?: string;
  fkVinculo: ComboboxOption[] = [];
  pendentes: GuardaEncomendaResumo[] = [];
  idsEncomendasSelecionadas = new Set<number>();
  locaisPorEncomenda = new Map<number, string>();
  saving = false;
  modoPontual = false;
  modoEdicao = false;
  idAutorizacaoReferencia?: number;
  nomeTerceiroBloqueado = false;
  encomendasBloqueadasExibicao: AutorizacaoEncomendaVinculoMorador[] = [];
  private readonly idsEncomendasRetiradas = new Set<number>();

  private readonly pessoasAutorizacaoPorId = new Map<number, PessoaAutorizacaoRetiradaLookup>();
  private buscaPessoaAutSub?: Subscription;
  private buscaPessoaAutSeq = 0;

  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  constructor(
    private readonly service: MoradorEncomendaService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly localService: LocalService,
  ) {}

  get pendentesElegiveis(): GuardaEncomendaResumo[] {
    if (this.idVinculoConcedente == null) return [];
    return this.pendentes.filter(e => e.idVinculoDestinatario === this.idVinculoConcedente);
  }

  get selecaoEncomendasTotal(): number {
    return this.pendentesElegiveis.length;
  }

  get selecaoEncomendasSelecionadas(): number {
    let n = 0;
    for (const e of this.pendentesElegiveis) {
      if (this.idsEncomendasSelecionadas.has(e.idGuardaEncomenda)) n++;
    }
    return n;
  }

  get selecaoEncomendasFracao(): string {
    return `${this.selecaoEncomendasSelecionadas} de ${this.selecaoEncomendasTotal}`;
  }

  get selecaoEncomendasProgressoPct(): number {
    const total = this.selecaoEncomendasTotal;
    if (total <= 0) return 0;
    return Math.round((this.selecaoEncomendasSelecionadas / total) * 100);
  }

  get selecaoEncomendasRestantesMsg(): string {
    const total = this.selecaoEncomendasTotal;
    const sel = this.selecaoEncomendasSelecionadas;
    if (total <= 0) return '';
    if (sel >= total) return 'Todas as encomendas disponíveis foram selecionadas.';
    const restantes = total - sel;
    if (restantes === 1) return '1 encomenda disponível ainda não selecionada.';
    return `${restantes} encomendas disponíveis ainda não selecionadas.`;
  }

  get mensagemValidadeInfo(): string {
    return this.modoValidadePermanente === 'indefinida'
      ? 'A autorização permanecerá ativa até ser revogada.'
      : 'A autorização permanecerá ativa até a data de término ou até ser revogada.';
  }

  ngOnInit(): void {
    const idAuth = Number(this.route.snapshot.paramMap.get('idAutorizacao'));
    const path = this.route.snapshot.routeConfig?.path ?? '';
    if (Number.isFinite(idAuth) && idAuth > 0 && path.includes('editar')) {
      this.modoEdicao = true;
      this.idAutorizacaoReferencia = idAuth;
      this.carregarEdicao(idAuth);
    }

    const idEnc = Number(this.route.snapshot.paramMap.get('idGuardaEncomenda'));
    if (!this.modoEdicao && Number.isFinite(idEnc) && idEnc > 0) {
      this.modoPontual = true;
      this.tipoAutorizacao = TIPO_AUTORIZACAO.pontual;
      this.idGuardaEncomendaFixo = idEnc;
      this.idsEncomendasSelecionadas.add(idEnc);
    }

    this.auth.listarMinhasUnidades().subscribe(unidades => {
      this.fkVinculo = unidades
        .filter(u => u.idVinculo != null && u.idVinculo > 0)
        .map(u => ({ value: u.idVinculo!, label: u.descricao }));
      if (this.fkVinculo.length === 1) {
        this.idVinculoConcedente = Number(this.fkVinculo[0].value);
      }
      if (!this.fkVinculo.length) {
        this.toast.showError('Nenhum vínculo de morador ativo encontrado.');
      }
    });

    this.service.listar(this.pendente).subscribe({
      next: lista => {
        this.pendentes = lista;
        this.aoTrocarVinculoPontual();
        this.resolverLocaisPendentes();
      },
    });
  }

  buscarPessoas = (filter: string) => this.service.buscarPessoasAutorizacao(filter);

  encomendaSelecaoBloqueada(idGuardaEncomenda: number): boolean {
    if (this.encomendaRetiradaVinculo(idGuardaEncomenda)) return true;
    return this.modoPontual && this.idGuardaEncomendaFixo === idGuardaEncomenda;
  }

  encomendaRetiradaVinculo(idGuardaEncomenda: number): boolean {
    return this.idsEncomendasRetiradas.has(idGuardaEncomenda);
  }

  private carregarEdicao(id: number): void {
    this.service.obterAutorizacao(id).subscribe({
      next: d => {
        if (!d.podeEditar) {
          this.toast.showError('Esta autorização não pode ser editada.');
          void this.router.navigate(['/minhas-encomendas/autorizacoes']);
          return;
        }
        this.tipoAutorizacao = d.tipoAutorizacao;
        this.idVinculoConcedente = d.idVinculoConcedente;
        this.nomeTerceiro = d.nomeTerceiro ?? '';
        this.nomeTerceiroBloqueado = d.nomeTerceiroBloqueado;
        if (d.tipoAutorizacao === TIPO_AUTORIZACAO.permanente) {
          this.modoValidadePermanente = d.dataValidade ? 'comTermino' : 'indefinida';
          this.dataValidade = d.dataValidade;
          if (d.idPessoaTerceiro) {
            this.idPessoaTerceiro = d.idPessoaTerceiro;
            this.pessoaPermanente = { idPessoa: d.idPessoaTerceiro, nome: d.nomeTerceiro ?? '' };
          }
        } else {
          this.modoPontual = true;
          this.encomendasBloqueadasExibicao = d.encomendas.filter(e => e.bloqueadaParaEdicao);
          for (const e of d.encomendas) {
            if (e.bloqueadaParaEdicao) {
              this.idsEncomendasRetiradas.add(e.idGuardaEncomenda);
              this.idsEncomendasSelecionadas.add(e.idGuardaEncomenda);
            } else if (e.situacaoAutorizacao === 0) {
              this.idsEncomendasSelecionadas.add(e.idGuardaEncomenda);
            }
          }
        }
      },
      error: e => {
        this.toast.showError(mensagemErroHttp(e));
        void this.router.navigate(['/minhas-encomendas/autorizacoes']);
      },
    });
  }

  rotuloLocalEncomenda(idGuardaEncomenda: number): string {
    return this.locaisPorEncomenda.get(idGuardaEncomenda) ?? '—';
  }

  selecionarTipo(tipo: number): void {
    if (this.tipoAutorizacao === tipo) return;
    this.tipoAutorizacao = tipo;
    this.aoTrocarTipoAutorizacao();
  }

  aoTrocarTipoAutorizacao(): void {
    if (this.tipoAutorizacao !== this.tipoPermanente) {
      this.reiniciarValidadePermanente();
      this.reiniciarPessoaPermanente();
    } else {
      this.nomeTerceiro = '';
      this.idsEncomendasSelecionadas.clear();
    }
  }

  aoPesquisarPessoaAutorizada(termo: string): void {
    const f = termo.trim();
    this.buscaPessoaAutSub?.unsubscribe();
    if (f.length < 3) {
      this.buscaPessoaAutSeq++;
      this.pessoaBuscaCarregando = false;
      this.pessoaBuscaErro = false;
      this.fkPessoasAutorizacao = [];
      this.pessoaBuscaTotalCount = null;
      return;
    }
    const seq = ++this.buscaPessoaAutSeq;
    this.pessoaBuscaCarregando = true;
    this.pessoaBuscaErro = false;
    this.fkPessoasAutorizacao = [];
    this.pessoaBuscaTotalCount = null;
    this.buscaPessoaAutSub = this.buscarPessoas(f).subscribe({
      next: items => {
        if (seq !== this.buscaPessoaAutSeq) return;
        this.pessoaBuscaCarregando = false;
        this.pessoaBuscaErro = false;
        this.pessoasAutorizacaoPorId.clear();
        this.fkPessoasAutorizacao = items.map(p => {
          this.pessoasAutorizacaoPorId.set(p.idPessoa, p);
          return { value: p.idPessoa, label: this.rotuloPessoaAutorizacao(p) };
        });
        // API devolve lista completa do filtro → lote completo para híbrido.
        this.pessoaBuscaTotalCount = this.fkPessoasAutorizacao.length;
      },
      error: () => {
        if (seq !== this.buscaPessoaAutSeq) return;
        this.pessoaBuscaCarregando = false;
        this.pessoaBuscaErro = true;
        this.fkPessoasAutorizacao = [];
        this.pessoaBuscaTotalCount = null;
      },
    });
  }

  aoSelecionarPessoaAutorizada(id: number | string | null): void {
    if (id == null || id === '') {
      this.pessoaPermanente = undefined;
      this.idPessoaTerceiro = null;
      return;
    }
    const idNum = Number(id);
    this.idPessoaTerceiro = idNum;
    this.pessoaPermanente = this.pessoasAutorizacaoPorId.get(idNum);
  }

  private rotuloPessoaAutorizacao(p: PessoaAutorizacaoRetiradaLookup): string {
    const sec = p.identificacaoSecundaria?.trim();
    return sec ? `${p.nome} — ${sec}` : p.nome;
  }

  private reiniciarPessoaPermanente(): void {
    this.pessoaPermanente = undefined;
    this.idPessoaTerceiro = null;
    this.fkPessoasAutorizacao = [];
    this.pessoaBuscaTotalCount = null;
    this.pessoasAutorizacaoPorId.clear();
    this.pessoaBuscaCarregando = false;
    this.pessoaBuscaErro = false;
    this.buscaPessoaAutSeq++;
    this.buscaPessoaAutSub?.unsubscribe();
  }

  selecionarModoValidade(modo: ModoValidadeAutorizacaoPermanente): void {
    if (this.modoValidadePermanente === modo || this.saving) return;
    this.modoValidadePermanente = modo;
    this.aoMudarModoValidade(modo);
  }

  aoMudarModoValidade(modo: ModoValidadeAutorizacaoPermanente): void {
    if (modo === 'indefinida') {
      this.dataValidade = undefined;
    }
  }

  aoTrocarVinculoPontual(): void {
    const elegiveis = new Set(this.pendentesElegiveis.map(e => e.idGuardaEncomenda));
    for (const id of [...this.idsEncomendasSelecionadas]) {
      if (!elegiveis.has(id)) {
        this.idsEncomendasSelecionadas.delete(id);
      }
    }
    if (this.idGuardaEncomendaFixo != null && elegiveis.has(this.idGuardaEncomendaFixo)) {
      this.idsEncomendasSelecionadas.add(this.idGuardaEncomendaFixo);
    }
  }

  alternarEncomenda(idGuardaEncomenda: number, event: Event): void {
    if (this.encomendaSelecaoBloqueada(idGuardaEncomenda)) return;
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.idsEncomendasSelecionadas.add(idGuardaEncomenda);
    } else {
      this.idsEncomendasSelecionadas.delete(idGuardaEncomenda);
    }
  }

  private reiniciarValidadePermanente(): void {
    this.modoValidadePermanente = 'indefinida';
    this.dataValidade = undefined;
  }

  private resolverLocaisPendentes(): void {
    if (!this.pendentes.length) return;

    const rotuloPorIdLocal = new Map<number, string>();
    const reqs = this.pendentes.map(e =>
      this.service.obter(e.idGuardaEncomenda).pipe(
        switchMap(d => {
          const idEnc = e.idGuardaEncomenda;
          if (!d.idLocal) {
            return of({ idEnc, local: '—' as const });
          }
          const cached = rotuloPorIdLocal.get(d.idLocal);
          if (cached) {
            return of({ idEnc, local: cached });
          }
          return this.localService.getById(d.idLocal).pipe(
            map(l => {
              const local = String(l.descricao ?? d.idLocal);
              rotuloPorIdLocal.set(d.idLocal!, local);
              return { idEnc, local };
            }),
            catchError(() => of({ idEnc, local: '—' as const })),
          );
        }),
        catchError(() => of({ idEnc: e.idGuardaEncomenda, local: '—' as const })),
      ),
    );

    forkJoin(reqs).subscribe({
      next: results => {
        for (const r of results) {
          this.locaisPorEncomenda.set(r.idEnc, r.local);
        }
      },
    });
  }

  submit(f: NgForm): void {
    if (!f.valid || !this.idVinculoConcedente) {
      this.toast.showError('Preencha os campos obrigatórios.');
      return;
    }

    const pontual = this.modoPontual || this.tipoAutorizacao === this.tipoPontual;
    if (this.modoEdicao) {
      if (pontual) this.salvarEdicaoPontual();
      else this.salvarEdicaoPermanente();
      return;
    }
    if (pontual) {
      this.salvarPontual(f);
    } else {
      this.salvarPermanente(f);
    }
  }

  private salvarEdicaoPontual(): void {
    if (!this.idAutorizacaoReferencia) return;
    const ids = [...this.idsEncomendasSelecionadas].sort((a, b) => a - b);
    this.saving = true;
    this.service.editarAutorizacaoPontual({
      idAutorizacaoReferencia: this.idAutorizacaoReferencia,
      nomeTerceiro: this.nomeTerceiroBloqueado ? undefined : this.nomeTerceiro.trim(),
      idsGuardaEncomenda: ids,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess('Alterações salvas. Emita um novo passaporte se necessário.');
        void this.router.navigate(['/minhas-encomendas/autorizacoes']);
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  private salvarEdicaoPermanente(): void {
    if (!this.idAutorizacaoReferencia) return;
    const res = resolverDataValidadePermanente(this.modoValidadePermanente, this.dataValidade);
    if (!res.ok) {
      this.toast.showError(res.mensagem);
      return;
    }
    this.saving = true;
    this.service.editarAutorizacaoPermanente(this.idAutorizacaoReferencia, {
      semDataTermino: this.modoValidadePermanente === 'indefinida',
      dataValidade: res.dataValidade,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess('Validade atualizada.');
        void this.router.navigate(['/minhas-encomendas/autorizacoes']);
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  private salvarPontual(f: NgForm): void {
    if (!f.controls['nomeTerceiro']?.valid && !this.nomeTerceiro.trim()) {
      this.toast.showError('Informe o nome completo do autorizado.');
      return;
    }
    if (!this.idsEncomendasSelecionadas.size) {
      this.toast.showError('Selecione ao menos uma encomenda pendente.');
      return;
    }
    const elegiveis = new Set(this.pendentesElegiveis.map(e => e.idGuardaEncomenda));
    if (![...this.idsEncomendasSelecionadas].every(id => elegiveis.has(id))) {
      this.toast.showError('Uma ou mais encomendas não estão pendentes ou não são elegíveis.');
      return;
    }
    const ids = [...this.idsEncomendasSelecionadas].sort((a, b) => a - b);
    this.saving = true;
    this.service.criarAutorizacoesPontuais({
      idVinculoConcedente: this.idVinculoConcedente!,
      nomeTerceiro: this.nomeTerceiro.trim(),
      idsGuardaEncomenda: ids,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess(ids.length === 1 ? 'Autorização criada.' : 'Autorizações criadas.');
        if (this.modoPontual && this.idGuardaEncomendaFixo) {
          void this.router.navigate(['/minhas-encomendas', this.idGuardaEncomendaFixo]);
        } else {
          void this.router.navigate(['/minhas-encomendas/autorizacoes']);
        }
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  private salvarPermanente(_f: NgForm): void {
    if (!this.pessoaPermanente) {
      this.toast.showError('Selecione a pessoa autorizada.');
      return;
    }
    const res = resolverDataValidadePermanente(this.modoValidadePermanente, this.dataValidade);
    if (!res.ok) {
      this.toast.showError(res.mensagem);
      return;
    }
    this.saving = true;
    this.service.criarAutorizacao({
      tipoAutorizacao: this.tipoPermanente,
      idVinculoConcedente: this.idVinculoConcedente!,
      idPessoaTerceiro: this.pessoaPermanente.idPessoa,
      nomeTerceiro: '',
      dataValidade: res.dataValidade,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess('Autorização criada.');
        void this.router.navigate(['/minhas-encomendas/autorizacoes']);
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  voltar(): void {
    if (this.modoPontual && this.idGuardaEncomendaFixo) {
      void this.router.navigate(['/minhas-encomendas', this.idGuardaEncomendaFixo]);
    } else {
      void this.router.navigate(['/minhas-encomendas/autorizacoes']);
    }
  }
}