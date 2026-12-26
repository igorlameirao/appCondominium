import {
  AfterViewChecked,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import {
  COMBO_DEPENDENTE_ROTULOS,
  SequenciaCarregamentoOpcoes,
} from '../../shared/combobox-customizada/combobox-dependente.util';
import { VeiculoService } from './veiculo.service';
import { VeiculoCatalogoService } from './veiculo-catalogo.service';
import { VeiculoDetalhe } from './veiculo.model';
import { MENSAGEM_PLACA_JA_CADASTRADA, rotuloCorVeiculo, VEICULO_COR_OPCOES } from './veiculo.constants';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { mensagemErroApi } from '../veiculos/veiculo-catalogo.model';
import { descricaoModeloVeiculo } from './veiculo-exibicao.util';
import {
  chaveComparacaoPlaca,
  entradaPlacaEmMaiusculas,
  mesmaPlacaVeiculo,
  placaPreenchidaParaConsulta,
} from './veiculo-placa.util';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';

@Component({
  selector: 'app-veiculo-form',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    Icone,
    ListLoadingModalComponent,
    FormsModule,
    ComboboxCustomizadaComponent,
    AnexarAoBodyDirective,
  ],
  host: {
    class: 'form-page',
    '[class.veiculo-form--painel-modal]': 'incorporadoNoPainel',
  },
  styles: [`
    :host.veiculo-form--painel-modal .content-wrapper.cad-wrapper {
      padding: 0;
      margin: 0;
      width: 100%;
      max-width: none;
    }
    :host.veiculo-form--painel-modal .cad-page {
      width: 100%;
    }
    :host.veiculo-form--painel-modal .cad-card.form-page {
      border: none;
      box-shadow: none;
      padding: 0;
    }
    :host.veiculo-form--painel-modal .cad-form-scroll {
      max-height: min(52dvh, 520px);
      overflow-y: auto;
    }
    /* Overlay no body: garante centro da viewport (ancestrais da rota usam overflow/transform). */
    .confirm-overlay.veic-placa-dup-overlay {
      position: fixed;
      inset: 0;
      width: 100vw;
      max-width: 100vw;
      height: 100dvh;
      margin: 0;
      padding: 16px;
      box-sizing: border-box;
      display: grid;
      place-items: center;
      justify-items: center;
    }
    .veic-placa-dup-modal.confirm-modal.modal-sge-form {
      width: min(560px, 94vw);
      max-width: min(560px, 94vw);
      margin: 0;
      justify-self: center;
    }
    .veic-placa-dup-modal__topo { align-items: flex-start; }
    .veic-placa-dup-modal__titulo-grupo {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      min-width: 0;
      flex: 1 1 auto;
    }
    .veic-placa-dup-modal__titulo-icone {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: #fffbeb;
      color: #d97706;
    }
    .veic-placa-dup-modal__titulo-texto { min-width: 0; }
    .veic-placa-dup-modal__titulo-texto h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.35;
    }
    .veic-placa-dup-modal__corpo {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .veic-placa-dup-modal__dados {
      margin: 0;
      padding: 14px 16px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px 20px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: var(--cad-campo-raio, 8px);
      font-size: 13px;
      line-height: 1.45;
      color: #0f172a;
    }
    .veic-placa-dup-modal__dados dt {
      margin: 0;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: #64748b;
    }
    .veic-placa-dup-modal__dados dd {
      margin: 4px 0 0;
      font-weight: 600;
    }
    .veic-placa-dup-modal__pergunta {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: #0f172a;
      line-height: 1.45;
    }
    @media (max-width: 520px) {
      .veic-placa-dup-modal__dados { grid-template-columns: 1fr; }
    }
  `],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho" *ngIf="!incorporadoNoPainel">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/veiculo">Veículos</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Novo' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar' : 'Novo' }} veículo</h1>
          <p class="cad-subtitulo">Placa, unidade, modelo e cor do veículo</p>
        </header>

        <section class="cad-card form-page" [attr.inert]="formularioInerte ? '' : null">
          <div class="cad-abas" role="tablist" aria-label="Seções do cadastro">
            <button type="button" role="tab" class="cad-aba cad-aba--ativa" aria-selected="true">
              <app-icone nome="car" [tamanho]="16" />
              <span>Dados</span>
            </button>
          </div>
          <div class="cad-conteudo" role="tabpanel">
            <div class="cad-secao">
              <app-icone class="cad-secao__icone" nome="car" [tamanho]="26" />
              <div>
                <h2 class="cad-secao__titulo">Dados do veículo</h2>
                <p class="cad-secao__texto">Informe placa, vínculo com unidade e características</p>
              </div>
            </div>
            <div class="form-scroll cad-form-scroll">
              <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm">
                <div class="form-grid">
                  <div class="form-group fg-col-4">
                    <label for="veic-placa">Placa <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <input
                      id="veic-placa"
                      name="placa"
                      type="text"
                      maxlength="20"
                      [(ngModel)]="placa"
                      (ngModelChange)="aoAlterarPlaca()"
                      autocapitalize="characters"
                      spellcheck="false"
                      (blur)="aoSairPlaca()"
                      [readonly]="!podeGravar"
                      required
                    />
                  </div>
                  <div class="form-group" style="grid-column: span 8">
                    <label for="veic-unidade-host">Unidade</label>
                    <app-combobox-customizada
                      inputId="veic-unidade-host"
                      [options]="opcoesUnidade"
                      [(value)]="idUnidade"
                      [disabled]="!podeGravar"
                      [allowClear]="true"
                      ariaLabel="Unidade"
                    />
                  </div>
                  <div class="form-group fg-col-4">
                    <label for="veic-tipo-host">Tipo de veículo <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <app-combobox-customizada
                      inputId="veic-tipo-host"
                      [options]="opcoesTipo"
                      [(value)]="idTipo"
                      (valueChange)="aoMudarTipo()"
                      [disabled]="!podeGravar"
                      [required]="true"
                      ariaLabel="Tipo de veículo"
                    />
                  </div>
                  <div class="form-group fg-col-4">
                    <label for="veic-fabricante-host">Fabricante <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <app-combobox-customizada
                      inputId="veic-fabricante-host"
                      [options]="opcoesFabricante"
                      [(value)]="idFabricante"
                      (valueChange)="aoMudarFabricante()"
                      [disabled]="!podeGravar"
                      [required]="true"
                      ariaLabel="Fabricante"
                    />
                  </div>
                  <div class="form-group fg-col-4">
                    <label for="veic-modelo-host">Modelo <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <app-combobox-customizada
                      inputId="veic-modelo-host"
                      [options]="opcoesModelo"
                      [(value)]="idVeiculoModelo"
                      [optionsBlocked]="idFabricante == null || idTipo == null"
                      [optionsLoading]="carregandoModelos"
                      [disabled]="!podeGravar"
                      [required]="true"
                      [placeholder]="COMBO_ROTULOS.selecione"
                      ariaLabel="Modelo"
                    />
                  </div>
                  <div class="form-group fg-col-6">
                    <label for="veic-cor-host">Cor <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <app-combobox-customizada
                      inputId="veic-cor-host"
                      [options]="opcoesCor"
                      [(value)]="cor"
                      [disabled]="!podeGravar"
                      [required]="true"
                      [placeholder]="COMBO_ROTULOS.selecione"
                      ariaLabel="Cor"
                    />
                  </div>
                  <div class="form-group fg-col-6 fg-label-nowrap">
                    <label id="veic-situacao-label">Situação</label>
                    <div
                      class="cad-segment"
                      role="radiogroup"
                      aria-labelledby="veic-situacao-label"
                      [class.cad-segment--desabilitado]="!podeGravar || !isEdit">
                      <button
                        type="button"
                        role="radio"
                        class="cad-segment__opcao"
                        [class.cad-segment__opcao--ativa]="ativo"
                        [attr.aria-checked]="ativo"
                        [disabled]="!podeGravar || !isEdit"
                        (click)="definirAtivo(true)">Ativo</button>
                      <button
                        type="button"
                        role="radio"
                        class="cad-segment__opcao"
                        [class.cad-segment__opcao--ativa]="!ativo"
                        [attr.aria-checked]="!ativo"
                        [disabled]="!podeGravar || !isEdit"
                        (click)="definirAtivo(false)">Inativo</button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
          <div class="actions form-actions cad-acoes">
            <button type="submit" class="btn-gravar" form="entityForm" [class.is-loading]="saving" [disabled]="saving || !podeGravar || gravacaoBloqueadaPorPlaca">Salvar</button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="cancel()">Voltar</button>
          </div>
        </section>
      </div>
    </div>
    <div class="confirm-overlay" *ngIf="confirmarRestauracao">
      <div class="confirm-modal">
        <p>Existe um veículo inativo com esta placa. Deseja reativá-lo com os dados informados?</p>
        <div class="confirm-actions">
          <button type="button" class="btn-cancelar-modal" (click)="confirmarRestauracao = false" [disabled]="saving">Cancelar</button>
          <button type="button" class="btn-confirm-danger" (click)="gravar(true)" [disabled]="saving">Reativar</button>
        </div>
      </div>
    </div>
    <div
      class="confirm-overlay veic-placa-dup-overlay"
      appAnexarAoBody
      *ngIf="modalPlacaDuplicada as dup"
      role="presentation"
    >
      <div
        class="confirm-modal modal-sge-form veic-placa-dup-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="veic-placa-dup-titulo"
        aria-describedby="veic-placa-dup-msg veic-placa-dup-pergunta"
        (click)="$event.stopPropagation()"
      >
        <header class="captura-modal__topo veic-placa-dup-modal__topo">
          <div class="veic-placa-dup-modal__titulo-grupo">
            <span class="veic-placa-dup-modal__titulo-icone" aria-hidden="true">
              <app-icone nome="alert" [tamanho]="20" />
            </span>
            <div class="veic-placa-dup-modal__titulo-texto">
              <h2 id="veic-placa-dup-titulo">Veículo já cadastrado</h2>
              <p id="veic-placa-dup-msg" class="modal-sge-texto-ajuda">A placa informada já está cadastrada neste condomínio.</p>
            </div>
          </div>
        </header>
        <div class="modal-sge-form__corpo veic-placa-dup-modal__corpo">
          <dl class="veic-placa-dup-modal__dados">
            <div>
              <dt>Placa</dt>
              <dd>{{ dup.placa }}</dd>
            </div>
            <div>
              <dt>Veículo</dt>
              <dd>{{ descricaoVeiculo(dup) }}</dd>
            </div>
            <div>
              <dt>Cor</dt>
              <dd>{{ rotuloCor(dup.cor) }}</dd>
            </div>
            <div>
              <dt>Unidade</dt>
              <dd>{{ dup.unidadeRotulo || '—' }}</dd>
            </div>
            <div>
              <dt>Situação</dt>
              <dd>{{ dup.ativo ? 'Ativo' : 'Inativo' }}</dd>
            </div>
          </dl>
          <p id="veic-placa-dup-pergunta" class="veic-placa-dup-modal__pergunta">Deseja abrir o cadastro deste veículo para edição?</p>
        </div>
        <footer class="modal-sge-form__rodape captura-acoes">
          <button type="button" class="btn-secondary" (click)="voltarModalPlacaDuplicada()">
            <app-icone nome="chevron-left" [tamanho]="16" />
            Voltar
          </button>
          <button type="button" class="btn-primary" (click)="editarVeiculoDuplicado()" [disabled]="!podeEditarVeiculoEncontrado">
            <app-icone nome="pencil" [tamanho]="16" />
            Editar veículo
          </button>
        </footer>
      </div>
    </div>
    <app-list-loading-modal [visible]="validandoPlaca" message="Validando placa..." [delayMs]="0" />
    <app-list-loading-modal [visible]="pageLoad.loading" message="Aguarde, carregando..." [delayMs]="0" />
  `,
})
export class VeiculoFormComponent implements OnInit, AfterViewChecked {
  /** Exibe o formulário embutido no modal do Controle veicular (sem navegação de rota). */
  @Input() incorporadoNoPainel = false;
  @Input() placaInicialPainel: string | null = null;
  /** Chave da placa já consultada no painel como inexistente (evita nova consulta no blur). */
  @Input() placaChavePrevalidadaPainel: string | null = null;
  @Input() focarSelecionarPlacaPainel = false;
  @Output() painelEncerrado = new EventEmitter<'cancelado' | 'salvo'>();

  placa = '';
  idUnidade: number | null = null;
  idFabricante: number | null = null;
  idTipo: number | null = null;
  idVeiculoModelo: number | null = null;
  cor: number | null = null;
  ativo = true;
  isEdit = false;
  idVeiculo = 0;
  saving = false;
  confirmarRestauracao = false;
  carregandoModelos = false;
  validandoPlaca = false;
  placaDuplicadaBloqueio = false;
  modalPlacaDuplicada: VeiculoDetalhe | null = null;
  readonly rotuloCor = rotuloCorVeiculo;
  readonly descricaoVeiculo = descricaoModeloVeiculo;
  readonly opcoesCor: ComboboxOption[] = [...VEICULO_COR_OPCOES]
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    .map(c => ({ value: c.value, label: c.label }));
  readonly COMBO_ROTULOS = COMBO_DEPENDENTE_ROTULOS;
  readonly pageLoad = new FormInitialLoad();
  readonly permissionKey = 'VEICULO';
  opcoesUnidade: ComboboxOption[] = [];
  opcoesFabricante: ComboboxOption[] = [];
  opcoesTipo: ComboboxOption[] = [];
  opcoesModelo: ComboboxOption[] = [];
  private readonly seqModelos = new SequenciaCarregamentoOpcoes();
  private seqConsultaPlaca = 0;
  private pendenteFocoPlaca = false;
  private pendenteFocoPlacaSelecionar = false;
  private pendenteFocoUnidade = false;
  private suprimirBlurValidacaoPlaca = false;
  private focoPlacaAposCarregar = false;
  private placaOriginalChave: string | null = null;
  private placaConsultaCacheChave: string | null = null;
  private placaConsultaCacheDisponivel = false;
  private placaConsultaUltimaFalhou = false;
  private readonly toast = inject(ToastService);

  constructor(
    private service: VeiculoService,
    private catalogo: VeiculoCatalogoService,
    private unidadeService: UnidadeService,
    private route: ActivatedRoute,
    private router: Router,
    private permissions: PermissionService,
  ) {}

  get podeGravar(): boolean {
    return this.isEdit
      ? this.permissions.can(this.permissionKey, 'Alterar')
      : this.permissions.can(this.permissionKey, 'Incluir');
  }

  get podeEditarVeiculoEncontrado(): boolean {
    return this.permissions.can(this.permissionKey, 'Alterar');
  }

  get gravacaoBloqueadaPorPlaca(): boolean {
    return this.validandoPlaca || this.placaDuplicadaBloqueio;
  }

  get formularioInerte(): boolean {
    return this.validandoPlaca || this.placaDuplicadaBloqueio;
  }

  aoAlterarPlaca(): void {
    const maiuscula = entradaPlacaEmMaiusculas(this.placa);
    if (maiuscula !== this.placa) {
      this.placa = maiuscula;
    }
    this.seqConsultaPlaca++;
    this.validandoPlaca = false;
    this.placaDuplicadaBloqueio = false;
    this.modalPlacaDuplicada = null;
    this.pendenteFocoUnidade = false;
    this.invalidarCacheConsultaPlaca();
  }

  aoSairPlaca(): void {
    if (this.suprimirBlurValidacaoPlaca) return;
    if (!this.podeGravar) return;
    const texto = this.placa.trim();
    if (!placaPreenchidaParaConsulta(texto)) {
      this.placaDuplicadaBloqueio = false;
      this.invalidarCacheConsultaPlaca();
      return;
    }
    const chave = chaveComparacaoPlaca(texto);
    if (this.isEdit && this.placaOriginalChave && mesmaPlacaVeiculo(chave, this.placaOriginalChave)) {
      return;
    }
    if (
      !this.placaConsultaUltimaFalhou &&
      this.placaConsultaCacheDisponivel &&
      this.placaConsultaCacheChave &&
      mesmaPlacaVeiculo(chave, this.placaConsultaCacheChave)
    ) {
      return;
    }
    const seq = ++this.seqConsultaPlaca;
    this.modalPlacaDuplicada = null;
    this.placaDuplicadaBloqueio = false;
    this.prepararValidacaoPlaca();
    this.validandoPlaca = true;
    this.service.porPlaca(texto).subscribe({
      next: veiculo => {
        if (seq !== this.seqConsultaPlaca) return;
        this.validandoPlaca = false;
        this.placaConsultaUltimaFalhou = false;
        if (!veiculo || (this.isEdit && veiculo.idVeiculo === this.idVeiculo)) {
          this.placaConsultaCacheChave = chave;
          this.placaConsultaCacheDisponivel = true;
          if (!this.isEdit) {
            this.pendenteFocoUnidade = true;
          }
          return;
        }
        this.invalidarCacheConsultaPlaca();
        this.placaDuplicadaBloqueio = true;
        this.modalPlacaDuplicada = veiculo;
      },
      error: err => {
        if (seq !== this.seqConsultaPlaca) return;
        this.validandoPlaca = false;
        this.placaConsultaUltimaFalhou = true;
        this.placaConsultaCacheDisponivel = false;
        this.placaConsultaCacheChave = null;
        this.toast.showError(mensagemErroApi(err));
      },
    });
  }

  private invalidarCacheConsultaPlaca(): void {
    this.placaConsultaCacheChave = null;
    this.placaConsultaCacheDisponivel = false;
    this.placaConsultaUltimaFalhou = false;
  }

  private prepararValidacaoPlaca(): void {
    const ativo = document.activeElement;
    if (ativo instanceof HTMLElement) ativo.blur();
    document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  }

  voltarModalPlacaDuplicada(): void {
    this.seqConsultaPlaca++;
    this.validandoPlaca = false;
    this.modalPlacaDuplicada = null;
    this.placaDuplicadaBloqueio = false;
    this.placa = '';
    this.pendenteFocoPlaca = true;
  }

  editarVeiculoDuplicado(): void {
    const veiculo = this.modalPlacaDuplicada;
    if (!veiculo) return;
    if (!this.podeEditarVeiculoEncontrado) {
      this.toast.showError('Você não tem permissão para alterar veículos.');
      return;
    }
    this.seqConsultaPlaca++;
    this.validandoPlaca = false;
    this.modalPlacaDuplicada = null;
    this.placaDuplicadaBloqueio = false;
    if (this.incorporadoNoPainel) {
      this.painelEncerrado.emit('cancelado');
    }
    void this.router.navigate(['/veiculo', veiculo.idVeiculo], {
      state: { focoPlacaAposCarregar: true },
    });
  }

  ngAfterViewChecked(): void {
    if (this.pendenteFocoPlacaSelecionar) {
      if (this.formularioInerte || this.validandoPlaca || this.pageLoad.loading) return;
      const inputSel = document.getElementById('veic-placa');
      if (!(inputSel instanceof HTMLInputElement) || inputSel.readOnly) return;
      if (inputSel.closest('[inert]')) return;
      this.pendenteFocoPlacaSelecionar = false;
      this.suprimirBlurValidacaoPlaca = true;
      inputSel.focus({ preventScroll: true });
      inputSel.select();
      requestAnimationFrame(() => {
        this.suprimirBlurValidacaoPlaca = false;
      });
      return;
    }

    if (this.pendenteFocoUnidade) {
      if (this.formularioInerte || this.validandoPlaca || this.pageLoad.loading) return;
      if (this.modalPlacaDuplicada) return;
      const unidade = document.getElementById('veic-unidade-host');
      if (!(unidade instanceof HTMLInputElement) || unidade.disabled) return;
      if (unidade.closest('[inert]')) return;
      this.pendenteFocoUnidade = false;
      unidade.focus({ preventScroll: true });
      return;
    }

    if (!this.pendenteFocoPlaca) return;
    if (this.formularioInerte || this.validandoPlaca || this.pageLoad.loading) return;

    const input = document.getElementById('veic-placa');
    if (!(input instanceof HTMLInputElement) || input.readOnly) return;
    if (input.closest('[inert]')) return;

    this.pendenteFocoPlaca = false;
    this.suprimirBlurValidacaoPlaca = true;
    input.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      this.suprimirBlurValidacaoPlaca = false;
    });
  }

  private lerFocoPlacaAposCarregarDaNavegacao(): void {
    const hist =
      typeof history !== 'undefined'
        ? (history.state as { focoPlacaAposCarregar?: boolean } | undefined)
        : undefined;
    if (hist?.focoPlacaAposCarregar) {
      this.focoPlacaAposCarregar = true;
    }
  }

  definirAtivo(valor: boolean): void {
    if (!this.isEdit && !valor) return;
    this.ativo = valor;
  }

  ngOnInit(): void {
    this.lerFocoPlacaAposCarregarDaNavegacao();
    this.pageLoad.beginEdit();
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.opcoesUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => !!o)
        .map(o => ({ value: o.value, label: o.label }));
    });
    this.catalogo.fabricantes().subscribe(items => {
      this.opcoesFabricante = items
        .map(f => ({ value: f.idVeiculoFabricante, label: f.nome }))
        .sort((a, b) => String(a.label).localeCompare(String(b.label), 'pt-BR'));
    });
    this.catalogo.tipos().subscribe(items => {
      this.opcoesTipo = items
        .map(t => ({ value: t.idVeiculoTipo, label: t.nome }))
        .sort((a, b) => String(a.label).localeCompare(String(b.label), 'pt-BR'));
    });

    const idParam = this.incorporadoNoPainel
      ? null
      : this.route.snapshot.paramMap.get('idVeiculo');
    if (idParam && idParam !== 'novo') {
      this.isEdit = true;
      this.idVeiculo = Number(idParam);
      this.pageLoad.run(
        this.service.getById(this.idVeiculo),
        v => {
          this.aplicarDetalhe(v);
          if (this.focoPlacaAposCarregar) {
            this.focoPlacaAposCarregar = false;
            this.seqConsultaPlaca++;
            this.pendenteFocoPlaca = true;
          }
        },
        () => this.toast.showError('Registro não encontrado.'),
      );
    } else {
      this.ativo = true;
      const placaIni = this.placaInicialPainel?.trim();
      if (this.incorporadoNoPainel && placaIni) {
        this.placa = entradaPlacaEmMaiusculas(placaIni);
      }
      const chavePre = this.placaChavePrevalidadaPainel?.trim();
      if (this.incorporadoNoPainel && chavePre) {
        this.placaConsultaCacheChave = chavePre;
        this.placaConsultaCacheDisponivel = true;
        this.placaConsultaUltimaFalhou = false;
      }
      if (this.incorporadoNoPainel && this.focarSelecionarPlacaPainel) {
        this.pendenteFocoPlacaSelecionar = true;
      }
    }
    this.pageLoad.seal();
  }

  private aplicarDetalhe(v: VeiculoDetalhe): void {
    this.placa = v.placa;
    this.placaOriginalChave = chaveComparacaoPlaca(v.placa);
    this.invalidarCacheConsultaPlaca();
    this.idUnidade = v.idUnidade ?? null;
    this.idVeiculoModelo = v.idVeiculoModelo;
    this.cor = v.cor;
    this.ativo = v.ativo;
    this.catalogo.modelos().subscribe(modelos => {
      const m = modelos.find(x => x.idVeiculoModelo === v.idVeiculoModelo);
      if (m) {
        this.idFabricante = m.idVeiculoFabricante;
        this.idTipo = m.idVeiculoTipo;
        this.carregarModelos();
      }
    });
  }

  aoMudarFabricante(): void {
    this.idVeiculoModelo = null;
    this.opcoesModelo = [];
    this.carregarModelos();
  }

  aoMudarTipo(): void {
    this.idVeiculoModelo = null;
    this.opcoesModelo = [];
    this.carregarModelos();
  }

  private carregarModelos(): void {
    if (this.idFabricante == null || this.idTipo == null) {
      this.opcoesModelo = [];
      return;
    }
    const seq = this.seqModelos.proxima();
    this.carregandoModelos = true;
    this.catalogo.modelos(this.idFabricante, this.idTipo).subscribe({
      next: items => {
        if (this.seqModelos.obsoleta(seq)) return;
        this.opcoesModelo = items
          .map(m => ({ value: m.idVeiculoModelo, label: m.nome }))
          .sort((a, b) => String(a.label).localeCompare(String(b.label), 'pt-BR'));
        this.carregandoModelos = false;
      },
      error: () => {
        if (this.seqModelos.obsoleta(seq)) return;
        this.opcoesModelo = [];
        this.carregandoModelos = false;
      },
    });
  }

  submit(f: NgForm): void {
    f.control.markAllAsTouched();
    if (this.gravacaoBloqueadaPorPlaca) {
      if (this.placaDuplicadaBloqueio) this.toast.showError(MENSAGEM_PLACA_JA_CADASTRADA);
      return;
    }
    if (!f.valid || this.cor == null || this.idVeiculoModelo == null || this.idFabricante == null || this.idTipo == null) {
      this.toast.showError('Preencha os campos obrigatórios antes de gravar.');
      return;
    }
    this.gravar(false);
  }

  gravar(confirmarRestauracao: boolean): void {
    if (this.validandoPlaca || this.placaDuplicadaBloqueio) {
      if (this.placaDuplicadaBloqueio) this.toast.showError(MENSAGEM_PLACA_JA_CADASTRADA);
      return;
    }
    this.saving = true;
    this.confirmarRestauracao = false;
    const bodyBase = {
      placa: this.placa.trim(),
      idUnidade: this.idUnidade,
      idVeiculoModelo: this.idVeiculoModelo!,
      cor: this.cor!,
      ativo: this.ativo,
    };
    const req$ = this.isEdit
      ? this.service.update(this.idVeiculo, bodyBase)
      : this.service.create({ ...bodyBase, confirmarRestauracao });

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess(this.isEdit ? 'Alterações salvas com sucesso.' : 'Veículo gravado com sucesso.');
        if (this.incorporadoNoPainel) {
          this.painelEncerrado.emit('salvo');
          return;
        }
        this.router.navigate(['/veiculo']);
      },
      error: e => {
        this.saving = false;
        const msg = mensagemErroApi(e);
        if (!this.isEdit && (msg.includes('reativação') || msg.includes('Confirme a reativação'))) {
          this.confirmarRestauracao = true;
          return;
        }
        if (msg.includes(MENSAGEM_PLACA_JA_CADASTRADA) || msg.includes('já está cadastrada')) {
          this.placaDuplicadaBloqueio = true;
        }
        this.toast.showError(msg);
      },
    });
  }

  cancel(): void {
    if (this.incorporadoNoPainel) {
      this.painelEncerrado.emit('cancelado');
      return;
    }
    this.router.navigate(['/veiculo']);
  }
}