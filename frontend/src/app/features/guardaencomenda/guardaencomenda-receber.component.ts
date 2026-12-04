import { AfterViewInit, ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import {
  COMBO_DEPENDENTE_ROTULOS,
  SequenciaCarregamentoOpcoes,
} from '../../shared/combobox-customizada/combobox-dependente.util';
import { HugFileUploadComponent } from '../../shared/hug-file-upload/hug-file-upload.component';
import { ToastService } from '../../core/services/toast.service';
import { PermissionService } from '../../core/services/permission.service';
import { GuardaEncomendaService } from './guardaencomenda.service';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { LocalService } from '../local/local.service';
import { LOCAL_TIPO_ARMAZENAMENTO } from './encomenda.constants';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { environment } from '../../../environments/environment';
import { focarCampoFormulario } from '../../shared/form-campo-sequencia.util';
import {
  GuardaEncomendaReceberConfirmacaoSnapshot,
  GuardaEncomendaReceberContextoContinuidade,
  GuardaEncomendaReceberSessaoService,
} from './guardaencomenda-receber-sessao.service';

@Component({
  selector: 'app-guardaencomenda-receber',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, FormsModule, ComboboxCustomizadaComponent, HugFileUploadComponent],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/guardaencomenda">Encomendas</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Receber</span>
          </nav>
          <h1 class="cad-titulo">Receber encomenda</h1>
          <p class="cad-subtitulo">Unidade, destinatário morador e dados logísticos — use Enter para avançar entre os campos</p>
          @if (contagemSequencia >= 2) {
            <p class="ge-rec__sequencia-cab" aria-live="polite">{{ contagemSequencia }} encomendas nesta sequência</p>
          }
        </header>

        @if (sucesso) {
          <section class="cad-card form-page cad-card--secao-unica ge-rec__sucesso" aria-live="polite">
            <div class="cad-secao ge-rec__sucesso-cab">
              <app-icone class="cad-secao__icone ge-rec__sucesso-icone" nome="check-circle" [tamanho]="28" />
              <div>
                <h2 class="cad-secao__titulo">Encomenda recebida</h2>
                <p class="cad-secao__texto">Registro concluído na portaria</p>
              </div>
            </div>
            <p class="ge-rec__codigo">
              <span class="ge-rec__codigo-rotulo"><app-icone nome="hash" [tamanho]="16" /> Código ENC</span>
              <strong>{{ ultimaCodigo }}</strong>
            </p>
            @if (contagemSequencia >= 2) {
              <p class="ge-rec__sequencia">{{ contagemSequencia }} encomendas nesta sequência</p>
            }
            <div
              class="actions form-actions cad-acoes ge-rec__sucesso-acoes"
              role="toolbar"
              aria-label="Ações após recebimento">
              <button
                type="button"
                id="ge-acao-mesma-unidade"
                class="btn-gravar"
                [attr.tabindex]="tabindexAcaoSucesso(0)"
                (focus)="definirAcaoSucesso(0)"
                (click)="continuarMesmaUnidade()">
                <app-icone nome="package" [tamanho]="16" /> Outra para a mesma unidade
              </button>
              <button
                type="button"
                id="ge-acao-nova"
                class="btn-secondary"
                [attr.tabindex]="tabindexAcaoSucesso(1)"
                (focus)="definirAcaoSucesso(1)"
                (click)="novaEncomenda()">
                <app-icone nome="plus" [tamanho]="16" /> Nova encomenda
              </button>
              <a
                id="ge-acao-listagem"
                class="btn-secondary ge-rec__acao-link"
                [attr.tabindex]="tabindexAcaoSucesso(2)"
                (focus)="definirAcaoSucesso(2)"
                routerLink="/guardaencomenda"
                (click)="encerrarSequencia()">
                <app-icone nome="clipboard-list" [tamanho]="16" /> Voltar à listagem
              </a>
            </div>
            <p class="ge-rec__ver-detalhe">
              <a
                class="ge-rec__ver-detalhe-link"
                [routerLink]="['/guardaencomenda', ultimaId]"
                (click)="registrarOrigemDetalheDesdeConfirmacao()">
                <app-icone nome="eye" [tamanho]="14" /> Ver esta encomenda
              </a>
            </p>
          </section>
        } @else {
          <section class="cad-card form-page cad-card--secao-unica">
            <div class="cad-secao ge-rec__secao">
              <app-icone class="cad-secao__icone" nome="package" [tamanho]="26" />
              <div>
                <h2 class="cad-secao__titulo">Dados do recebimento</h2>
                <p class="cad-secao__texto">Campos com * são obrigatórios</p>
              </div>
            </div>
            <form id="formReceber" novalidate (ngSubmit)="submit(f)" #f="ngForm">
              <div class="form-scroll cad-form-scroll">
                <div class="form-grid ge-rec__grid ge-rec__grid--destino">
                  <div class="form-group" [class.ge-rec__invalido]="erroCampo('unidade')">
                    <label for="ge-campo-unidade">Unidade *</label>
                    <app-combobox-customizada
                      inputId="ge-campo-unidade"
                      [options]="fkUnidade"
                      [(value)]="idUnidade"
                      (valueChange)="aoTrocarUnidade()"
                      (enterAvancar)="avancarAposUnidade()"
                      [required]="true"
                      ariaLabel="Unidade" />
                    <span class="field-error" *ngIf="erroCampo('unidade')" role="alert">Selecione a unidade.</span>
                  </div>
                  <div class="form-group" [class.ge-rec__invalido]="erroCampo('destinatario')">
                    <label for="ge-campo-destinatario">Destinatário (morador) *</label>
                    <app-combobox-customizada
                      inputId="ge-campo-destinatario"
                      [options]="fkDestinatario"
                      [(value)]="idVinculoDestinatario"
                      (enterAvancar)="avancar('local')"
                      [required]="true"
                      [optionsBlocked]="!idUnidade"
                      [optionsLoading]="carregandoMoradores"
                      [placeholder]="COMBO_DEPENDENTE_ROTULOS.selecione"
                      ariaLabel="Destinatário morador" />
                    <span class="field-error" *ngIf="erroCampo('destinatario')" role="alert">Selecione o morador destinatário.</span>
                  </div>
                </div>

                <div class="form-grid ge-rec__grid ge-rec__grid--logistica">
                  <div class="form-group">
                    <label for="ge-campo-local">Local de armazenamento</label>
                    <app-combobox-customizada
                      inputId="ge-campo-local"
                      [options]="fkLocal"
                      [(value)]="idLocal"
                      (enterAvancar)="avancar('transportadora')"
                      ariaLabel="Local de armazenamento" />
                  </div>
                  <div class="form-group">
                    <label for="ge-transp">Transportadora</label>
                    <input
                      id="ge-transp"
                      type="text"
                      name="transportadora"
                      [(ngModel)]="transportadora"
                      maxlength="120"
                      (focus)="aoFocarTransportadora($event)"
                      (keydown.enter)="aoEnterCampo($event, 'rastreio')" />
                  </div>
                  <div class="form-group">
                    <label for="ge-rastreio">Código de rastreio</label>
                    <input
                      id="ge-rastreio"
                      type="text"
                      name="codigoRastreio"
                      [(ngModel)]="codigoRastreio"
                      maxlength="120"
                      (keydown.enter)="aoEnterCampo($event, 'foto')" />
                  </div>
                </div>

                <div
                  id="ge-campo-foto"
                  class="form-group ge-rec__foto ge-rec__foto-foco"
                  tabindex="0"
                  role="group"
                  aria-labelledby="ge-rotulo-foto"
                  [class.ge-rec__foto-foco--desabilitado]="saving"
                  [attr.aria-disabled]="saving"
                  (keydown.enter)="aoEnterCampo($event, 'confirmar')">
                  <span id="ge-rotulo-foto" class="ge-rec__foto-rotulo-visivel">Fotografia da encomenda</span>
                  <app-hug-file-upload
                    label="Fotografia da encomenda"
                    layout="paisagem"
                    [modoImagem]="true"
                    iconeZona="image"
                    [varianteCard]="true"
                    [compacta]="true"
                    [suprimirTabQuadroVazio]="true"
                    [maxMb]="5"
                    accept="image/png,image/jpeg,image/webp"
                    metaFormatos="Formatos: JPG, PNG ou WEBP"
                    [previewUrl]="previewFoto"
                    [nomeArquivo]="nomeFoto"
                    [carregando]="false"
                    [disabled]="saving"
                    tituloVazioPersonalizado="Opcional — toque em anexar ou arraste"
                    (arquivoSelecionado)="selecionarFoto($event)"
                    (removido)="removerFotoPendente()" />
                </div>
              </div>
            </form>
            <div class="actions form-actions cad-acoes">
              <button
                type="submit"
                id="ge-btn-confirmar"
                class="btn-gravar"
                form="formReceber"
                [class.is-loading]="saving"
                [disabled]="saving || !podeIncluir">
                <app-icone nome="check" [tamanho]="16" /> Confirmar recebimento
              </button>
              <span class="cad-acoes__espaco"></span>
              <button type="button" class="btn-cancelar" (click)="voltar()">
                <app-icone nome="chevron-left" [tamanho]="16" /> Voltar
              </button>
            </div>
          </section>
        }
      </div>
    </div>
  `,
  styles: [`
    .ge-rec__secao { margin-bottom: 16px; }
    .ge-rec__grid { display: grid; gap: 12px; margin-bottom: 12px; }
    .ge-rec__grid--destino { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
    .ge-rec__grid--logistica { grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; }
    @media (max-width: 900px) {
      .ge-rec__grid--logistica { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 720px) {
      .ge-rec__grid--destino,
      .ge-rec__grid--logistica { grid-template-columns: 1fr; }
    }
    .ge-rec__invalido .combo:not(.combo--invalido) .combo-display,
    .ge-rec__invalido .combo.combo--invalido .combo-display { border-width: 2px; border-color: var(--cad-campo-erro, #dc3545); }
    .ge-rec__sucesso { text-align: center; }
    .ge-rec__sucesso-cab { justify-content: center; margin-bottom: 20px; }
    .ge-rec__sucesso-icone { color: #16a34a; }
    .ge-rec__codigo {
      margin: 0 0 24px;
      padding: 16px 20px;
      border-radius: var(--cad-campo-raio, 6px);
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      font-size: 15px;
    }
    .ge-rec__codigo strong {
      display: block;
      margin-top: 8px;
      font-size: 22px;
      letter-spacing: 0.04em;
      color: #14532d;
    }
    .ge-rec__codigo-rotulo {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: #166534;
    }
    .ge-rec__sucesso-acoes { justify-content: center; flex-wrap: wrap; }
    .ge-rec__sucesso-acoes .btn-gravar,
    .ge-rec__sucesso-acoes .btn-secondary {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .ge-rec__sequencia,
    .ge-rec__sequencia-cab {
      margin: 0 0 12px;
      font-size: 13px;
      color: #64748b;
    }
    .ge-rec__sequencia-cab { margin-top: 4px; }
    .ge-rec__ver-detalhe { margin: 16px 0 0; font-size: 13px; }
    .ge-rec__ver-detalhe-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #475569;
      text-decoration: none;
    }
    .ge-rec__ver-detalhe-link:hover { color: var(--cad-primary, #2563eb); text-decoration: underline; }
    .ge-rec__sucesso-acoes button:focus-visible,
    .ge-rec__sucesso-acoes .ge-rec__acao-link:focus-visible {
      outline: 2px solid #0f172a;
      outline-offset: 2px;
      box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--cad-primary, #2563eb);
    }
    .ge-rec__sucesso-acoes .btn-gravar:focus-visible {
      background-color: var(--btn-gravar-bg, var(--cad-primary, #2563eb));
      color: #fff;
    }
    .ge-rec__acao-link {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      text-decoration: none;
    }
    .ge-rec__foto-rotulo-visivel {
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
    .ge-rec__foto-foco {
      margin-top: 4px;
      max-width: 100%;
      border-radius: var(--cad-campo-raio, 6px);
    }
    .ge-rec__foto-foco:focus {
      outline: none;
    }
    .ge-rec__foto-foco:focus-visible {
      outline: 2px solid var(--cad-primary, #2563eb);
      outline-offset: 2px;
    }
    .ge-rec__foto-foco--desabilitado { pointer-events: none; opacity: 0.7; }
    .cad-acoes .btn-gravar app-icone,
    .cad-acoes .btn-cancelar app-icone { margin-right: 4px; vertical-align: middle; }
  `],
})
export class GuardaEncomendaReceberComponent implements OnInit, OnDestroy, AfterViewInit {
  private readonly toast = inject(ToastService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly sessaoReceber = inject(GuardaEncomendaReceberSessaoService);
  private restaurarConfirmacaoAoEntrar = false;
  idUnidade?: number;
  idVinculoDestinatario?: number;
  idLocal?: number;
  transportadora = '';
  codigoRastreio = '';
  fotoPendente?: File | null;
  previewFoto: string | null = null;
  nomeFoto: string | null = null;
  saving = false;
  private inicioFluxoReceberMs?: number;
  carregandoMoradores = false;
  readonly COMBO_DEPENDENTE_ROTULOS = COMBO_DEPENDENTE_ROTULOS;
  private readonly seqMoradores = new SequenciaCarregamentoOpcoes();
  tentouEnviar = false;
  sucesso = false;
  ultimaId = 0;
  ultimaCodigo = '';
  contagemSequencia = 0;
  indiceAcaoSucesso = 0;
  private contextoContinuidade?: GuardaEncomendaReceberContextoContinuidade;
  private transpSelecionarAoFoco = false;
  private pendenteFocoDestinatario = false;

  fkUnidade: ComboboxOption[] = [];
  fkDestinatario: ComboboxOption[] = [];
  fkLocal: ComboboxOption[] = [];
  readonly permissionKey = 'GUARDAENCOMENDA';

  private readonly ordemCampos = ['unidade', 'destinatario', 'local', 'transportadora', 'rastreio', 'foto', 'confirmar'] as const;
  private readonly idsCampo: Record<(typeof this.ordemCampos)[number], string> = {
    unidade: 'ge-campo-unidade',
    destinatario: 'ge-campo-destinatario',
    local: 'ge-campo-local',
    transportadora: 'ge-transp',
    rastreio: 'ge-rastreio',
    foto: 'ge-campo-foto',
    confirmar: 'ge-btn-confirmar',
  };
  private readonly idsAcoesSucesso = ['ge-acao-mesma-unidade', 'ge-acao-nova', 'ge-acao-listagem'] as const;

  constructor(
    private readonly service: GuardaEncomendaService,
    private readonly router: Router,
    private readonly permissions: PermissionService,
    private readonly unidadeService: UnidadeService,
    private readonly localService: LocalService,
  ) {
    const navigation = this.router.getCurrentNavigation();
    this.restaurarConfirmacaoAoEntrar = navigation?.extras?.state?.['restaurarConfirmacao'] === true;
  }

  get podeIncluir(): boolean { return this.permissions.can(this.permissionKey, 'Incluir'); }

  ngOnInit(): void {
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.fkUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => o != null);
    });
    this.localService.getPaged(1, 200).subscribe(r => {
      this.fkLocal = r.items
        .filter(l => l.tipoLocal === LOCAL_TIPO_ARMAZENAMENTO && l.idLocal != null)
        .map(l => ({ value: l.idLocal!, label: String(l.descricao ?? l.idLocal) }));
    });
    if (!this.restaurarConfirmacaoAoEntrar) {
      const st = history.state as { restaurarConfirmacao?: boolean } | null;
      this.restaurarConfirmacaoAoEntrar = st?.restaurarConfirmacao === true;
    }
    if (this.restaurarConfirmacaoAoEntrar) {
      const snap = this.sessaoReceber.lerConfirmacao();
      if (snap) {
        this.aplicarSnapshotConfirmacao(snap);
      }
    }
  }

  ngAfterViewInit(): void {
    if (this.sucesso) {
      this.focarAcaoSucessoInicial();
      return;
    }
    this.agendarFocoCampo(this.idsCampo.unidade);
  }

  ngOnDestroy(): void {
    if (this.previewFoto?.startsWith('blob:')) URL.revokeObjectURL(this.previewFoto);
  }

  erroCampo(campo: 'unidade' | 'destinatario'): boolean {
    if (!this.tentouEnviar) return false;
    if (campo === 'unidade') return this.idUnidade == null;
    return this.idVinculoDestinatario == null;
  }

  avancar(proximo: (typeof this.ordemCampos)[number]): void {
    const aguardar = proximo === 'destinatario';
    focarCampoFormulario(this.idsCampo[proximo], aguardar ? { aguardarHabilitado: true } : undefined);
  }

  avancarAposUnidade(): void {
    if (!this.idUnidade) return;
    this.pendenteFocoDestinatario = true;
    this.tentarFocoDestinatarioAposMoradores();
  }

  private tentarFocoDestinatarioAposMoradores(): void {
    if (!this.pendenteFocoDestinatario) return;
    if (this.carregandoMoradores) return;
    this.pendenteFocoDestinatario = false;
    focarCampoFormulario(this.idsCampo.destinatario, { aguardarHabilitado: true });
  }

  aoEnterCampo(ev: Event, proximo: (typeof this.ordemCampos)[number]): void {
    const tecla = ev as KeyboardEvent;
    if (tecla.shiftKey) return;
    tecla.preventDefault();
    tecla.stopPropagation();
    this.avancar(proximo);
  }

  tabindexAcaoSucesso(indice: number): number {
    return this.indiceAcaoSucesso === indice ? 0 : -1;
  }

  definirAcaoSucesso(indice: number): void {
    this.indiceAcaoSucesso = indice;
  }

  @HostListener('document:keydown', ['$event'])
  aoTeclaDocumentoConfirmacao(ev: KeyboardEvent): void {
    if (!this.sucesso) return;
    const alvo = ev.target as HTMLElement | null;
    if (alvo?.closest('.ge-rec__ver-detalhe')) return;

    const seta = ev.key;
    if (seta === 'ArrowDown' || seta === 'ArrowRight' || seta === 'ArrowUp' || seta === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopPropagation();
      const avancar = seta === 'ArrowDown' || seta === 'ArrowRight';
      this.moverAcaoSucesso(avancar ? 1 : -1);
      return;
    }

    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (!alvo?.closest('.ge-rec__sucesso-acoes') || document.activeElement !== alvo) return;
    const idx = this.idsAcoesSucesso.findIndex(id => id === alvo.id);
    if (idx < 0) return;
    if (alvo.tagName === 'BUTTON') return;
    ev.preventDefault();
    ev.stopPropagation();
    this.indiceAcaoSucesso = idx;
    this.dispararAcaoSucesso(idx);
  }

  registrarOrigemDetalheDesdeConfirmacao(): void {
    if (this.ultimaId > 0) {
      this.sessaoReceber.registrarDetalheDesdeReceber(this.ultimaId);
    }
  }

  private moverAcaoSucesso(delta: 1 | -1): void {
    const total = this.idsAcoesSucesso.length;
    this.indiceAcaoSucesso = (this.indiceAcaoSucesso + delta + total) % total;
    this.cd.detectChanges();
    const id = this.idsAcoesSucesso[this.indiceAcaoSucesso];
    queueMicrotask(() => {
      focarCampoFormulario(id);
      if (document.activeElement?.id !== id) {
        requestAnimationFrame(() => focarCampoFormulario(id));
      }
    });
  }

  private aplicarSnapshotConfirmacao(snap: GuardaEncomendaReceberConfirmacaoSnapshot): void {
    this.ultimaId = snap.ultimaId;
    this.ultimaCodigo = snap.ultimaCodigo;
    this.contagemSequencia = snap.contagemSequencia;
    this.contextoContinuidade = { ...snap.contexto };
    this.sucesso = true;
  }

  private focarAcaoSucessoInicial(): void {
    this.indiceAcaoSucesso = 0;
    this.cd.detectChanges();
    const focar = () => focarCampoFormulario(this.idsAcoesSucesso[0]);
    queueMicrotask(() => {
      focar();
      if (document.activeElement?.id !== this.idsAcoesSucesso[0]) {
        requestAnimationFrame(focar);
      }
    });
  }

  private persistirConfirmacaoAtual(): void {
    if (!this.contextoContinuidade || this.ultimaId <= 0) return;
    this.sessaoReceber.persistirConfirmacao({
      ultimaId: this.ultimaId,
      ultimaCodigo: this.ultimaCodigo,
      contagemSequencia: this.contagemSequencia,
      contexto: { ...this.contextoContinuidade },
    });
  }

  private dispararAcaoSucesso(indice: number): void {
    switch (indice) {
      case 0:
        this.continuarMesmaUnidade();
        break;
      case 1:
        this.novaEncomenda();
        break;
      case 2:
        this.encerrarSequencia();
        void this.router.navigate(['/guardaencomenda']);
        break;
      default:
        break;
    }
  }

  aoTrocarUnidade(): void {
    this.idVinculoDestinatario = undefined;
    this.fkDestinatario = [];
    if (!this.idUnidade) {
      this.seqMoradores.cancelarPendentes();
      this.carregandoMoradores = false;
      return;
    }
    const seq = this.seqMoradores.proxima();
    this.carregandoMoradores = true;
    this.service.moradoresPorUnidade(this.idUnidade).subscribe({
      next: m => {
        if (this.seqMoradores.obsoleta(seq)) return;
        this.fkDestinatario = m.map(x => ({
          value: x.idVinculo,
          label: x.nome?.trim() || `Vínculo ${x.idVinculo}`,
        }));
        this.carregandoMoradores = false;
        if (this.fkDestinatario.length === 1) {
          this.idVinculoDestinatario = Number(this.fkDestinatario[0].value);
        }
        this.tentarFocoDestinatarioAposMoradores();
      },
      error: () => {
        if (this.seqMoradores.obsoleta(seq)) return;
        this.carregandoMoradores = false;
        this.toast.showError('Não foi possível carregar moradores da unidade.');
        this.tentarFocoDestinatarioAposMoradores();
      },
    });
  }

  selecionarFoto(arquivo: File): void {
    if (this.previewFoto?.startsWith('blob:')) URL.revokeObjectURL(this.previewFoto);
    this.fotoPendente = arquivo;
    this.nomeFoto = arquivo.name;
    this.previewFoto = URL.createObjectURL(arquivo);
  }

  removerFotoPendente(): void {
    if (this.previewFoto?.startsWith('blob:')) URL.revokeObjectURL(this.previewFoto);
    this.fotoPendente = null;
    this.previewFoto = null;
    this.nomeFoto = null;
  }

  submit(f: NgForm): void {
    if (this.saving) return;
    this.tentouEnviar = true;
    if (!f.valid || !this.idUnidade || !this.idVinculoDestinatario) {
      this.toast.showError('Informe unidade e destinatário.');
      this.focarPrimeiroInvalido();
      return;
    }
    if (!this.destinatarioValidoNaLista()) {
      this.toast.showError('Selecione um morador ativo da unidade.');
      this.idVinculoDestinatario = undefined;
      focarCampoFormulario(this.idsCampo.destinatario);
      return;
    }
    this.saving = true;
    this.inicioFluxoReceberMs = performance.now();
    const inicioReceber = this.inicioFluxoReceberMs;
    this.service.receber({
      idUnidade: this.idUnidade,
      idVinculoDestinatario: this.idVinculoDestinatario,
      idLocal: this.idLocal,
      transportadora: this.transportadora.trim() || undefined,
      codigoRastreio: this.codigoRastreio.trim() || undefined,
    }).subscribe({
      next: criada => {
        if (!environment.production) {
          console.debug(
            `[guardaencomenda] POST receber ${Math.round(performance.now() - inicioReceber)}ms`,
          );
        }
        const id = criada.idGuardaEncomenda;
        if (this.fotoPendente && id) {
          const inicioFoto = performance.now();
          this.service.enviarFoto(id, this.fotoPendente).subscribe({
            next: () => {
              if (!environment.production) {
                console.debug(
                  `[guardaencomenda] PUT foto ${Math.round(performance.now() - inicioFoto)}ms`,
                );
              }
              this.finalizar(id, criada.codigoEncomenda);
            },
            error: () => {
              this.toast.showWarning('Encomenda registrada, mas a foto não foi enviada.');
              this.finalizar(id, criada.codigoEncomenda);
            },
          });
        } else {
          this.finalizar(id!, criada.codigoEncomenda);
        }
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  private finalizar(id: number, codigo?: string): void {
    if (!environment.production && this.inicioFluxoReceberMs != null) {
      console.debug(
        `[guardaencomenda] fluxo até confirmação UI ${Math.round(performance.now() - this.inicioFluxoReceberMs)}ms`,
      );
      this.inicioFluxoReceberMs = undefined;
    }
    this.saving = false;
    this.ultimaId = id;
    this.ultimaCodigo = codigo?.trim() || `ID ${id}`;
    this.contagemSequencia += 1;
    this.contextoContinuidade = {
      idUnidade: this.idUnidade,
      idVinculoDestinatario: this.idVinculoDestinatario,
      idLocal: this.idLocal,
      transportadora: this.transportadora,
    };
    this.sucesso = true;
    this.persistirConfirmacaoAtual();
    this.toast.showSuccess('Encomenda recebida com sucesso.');
    this.focarAcaoSucessoInicial();
  }

  continuarMesmaUnidade(): void {
    const ctx = this.contextoContinuidade;
    if (!ctx?.idUnidade) {
      this.novaEncomenda();
      return;
    }
    this.reabrirFormularioContinuidade();
    this.idUnidade = ctx.idUnidade;
    this.idVinculoDestinatario = ctx.idVinculoDestinatario;
    this.idLocal = ctx.idLocal;
    this.transportadora = ctx.transportadora;
    this.marcarTransportadoraReaproveitada();
    this.garantirMoradoresUnidade(ctx.idUnidade, () => {
      if (ctx.idVinculoDestinatario != null && !this.destinatarioValidoNaLista()) {
        this.idVinculoDestinatario = undefined;
        this.toast.showWarning('Destinatário anterior não está mais ativo na unidade.');
      }
      this.agendarFocoCampo(this.idsCampo.destinatario);
    });
  }

  novaEncomenda(): void {
    this.encerrarSequencia();
    this.reabrirFormularioContinuidade();
    this.idUnidade = undefined;
    this.idVinculoDestinatario = undefined;
    this.idLocal = undefined;
    this.transportadora = '';
    this.fkDestinatario = [];
    this.agendarFocoCampo(this.idsCampo.unidade);
  }

  encerrarSequencia(): void {
    this.contagemSequencia = 0;
    this.contextoContinuidade = undefined;
    this.sessaoReceber.limparConfirmacao();
  }

  aoFocarTransportadora(ev: FocusEvent): void {
    if (!this.transpSelecionarAoFoco || !this.transportadora.trim()) return;
    const input = ev.target as HTMLInputElement | null;
    if (!input) return;
    this.transpSelecionarAoFoco = false;
    queueMicrotask(() => input.select());
  }

  private reabrirFormularioContinuidade(): void {
    this.sucesso = false;
    this.tentouEnviar = false;
    this.codigoRastreio = '';
    this.removerFotoPendente();
    this.cd.detectChanges();
  }

  /** Foca o `.combo-input` (ou controle nativo) após o `@if` recriar o formulário. */
  private agendarFocoCampo(campoId: string): void {
    this.cd.detectChanges();
    focarCampoFormulario(campoId, { aguardarHabilitado: true });
  }

  private marcarTransportadoraReaproveitada(): void {
    this.transpSelecionarAoFoco = !!this.transportadora.trim();
  }

  private destinatarioValidoNaLista(): boolean {
    if (this.idVinculoDestinatario == null) return false;
    return this.fkDestinatario.some(o => Number(o.value) === this.idVinculoDestinatario);
  }

  private garantirMoradoresUnidade(idUnidade: number, aoPronto?: () => void): void {
    if (this.fkDestinatario.length > 0) {
      this.tentarFocoDestinatarioAposMoradores();
      aoPronto?.();
      return;
    }
    const seq = this.seqMoradores.proxima();
    this.carregandoMoradores = true;
    this.service.moradoresPorUnidade(idUnidade).subscribe({
      next: m => {
        if (this.seqMoradores.obsoleta(seq)) return;
        this.fkDestinatario = m.map(x => ({
          value: x.idVinculo,
          label: x.nome?.trim() || `Vínculo ${x.idVinculo}`,
        }));
        this.carregandoMoradores = false;
        this.tentarFocoDestinatarioAposMoradores();
        aoPronto?.();
      },
      error: () => {
        if (this.seqMoradores.obsoleta(seq)) return;
        this.carregandoMoradores = false;
        this.toast.showError('Não foi possível carregar moradores da unidade.');
        this.tentarFocoDestinatarioAposMoradores();
        aoPronto?.();
      },
    });
  }

  private focarPrimeiroInvalido(): void {
    if (this.idUnidade == null) {
      focarCampoFormulario(this.idsCampo.unidade);
      return;
    }
    if (this.idVinculoDestinatario == null) {
      focarCampoFormulario(this.idsCampo.destinatario);
    }
  }

  voltar(): void {
    this.encerrarSequencia();
    this.router.navigate(['/guardaencomenda']);
  }
}