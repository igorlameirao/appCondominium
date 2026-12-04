import { Component, EventEmitter, HostListener, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { MoradorEncomendaService } from './morador-encomenda.service';
import {
  GuardaEncomendaResumo,
  PassaporteRetiradaConsultaMorador,
  PassaporteRetiradaEmitido,
  PassaporteRetiradaResumoMorador,
} from '../guardaencomenda/guardaencomenda.model';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { SITUACAO_PASSAPORTE, TIPO_VINCULO_PASSAPORTE } from '../guardaencomenda/encomenda.constants';
import { baixarBlob, gerarQrDataUrl, montarImagemPassaporte } from '../../shared/passaporte-qr.util';
import { Icone } from '../../shared/icone';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';

@Component({
  selector: 'app-morador-encomenda-passaporte-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, ComboboxCustomizadaComponent, Icone, AnexarAoBodyDirective],
  template: `
    <div class="confirm-overlay pass-dialog-overlay" *ngIf="aberto" appAnexarAoBody role="presentation">
      <div
        class="confirm-modal modal-sge-form pass-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-pass-titulo"
        (click)="$event.stopPropagation()"
      >
        <header class="pass-dialog__cabecalho">
          <div class="pass-dialog__cabecalho-ico" aria-hidden="true">
            <app-icone nome="qr-code" [tamanho]="22" />
          </div>
          <div class="pass-dialog__cabecalho-texto">
            <h2 id="dlg-pass-titulo">Passaporte Digital</h2>
            <p class="pass-dialog__subtitulo" *ngIf="!emitido && !modoConsulta">
              Gere um QR Code e um código de autorização para retirar as encomendas selecionadas na portaria
            </p>
            <p class="pass-dialog__subtitulo" *ngIf="emitido || modoConsulta">
              Compartilhe o mesmo QR Code e código enquanto o passaporte estiver válido
            </p>
          </div>
        </header>

        <div class="pass-dialog__grade">
          <div class="pass-dialog__col pass-dialog__col--form">
            <ng-container *ngIf="exibirFormularioEmissao">
              <section class="pass-dialog__enc-sel" *ngIf="encomendasResumo.length" aria-labelledby="pass-enc-sel-titulo">
                <div class="pass-dialog__enc-sel-cab">
                  <span class="pass-dialog__grp-ico" aria-hidden="true"><app-icone nome="package" [tamanho]="18" /></span>
                  <h3 id="pass-enc-sel-titulo" class="pass-dialog__enc-sel-titulo">
                    Encomendas selecionadas ({{ encomendasResumo.length }})
                  </h3>
                </div>
                <ul class="pass-dialog__lista-enc pass-dialog__lista-enc--sel">
                  <li *ngFor="let e of encomendasResumo">
                    <span class="pass-dialog__enc-bullet" aria-hidden="true"></span>
                    <span>{{ e.codigoEncomenda || e.idGuardaEncomenda }}</span>
                  </li>
                </ul>
              </section>

              <div class="pass-dialog__aviso-compativel" *ngIf="passaporteCompativel" role="status">
                <p>
                  Já existe passaporte ativo (até {{ passaporteCompativel.dataValidade | date:'dd/MM/yyyy HH:mm' }}).
                  Visualize o código atual ou reemita com confirmação.
                </p>
                <div class="pass-dialog__aviso-acoes">
                  <button type="button" class="btn-secondary btn-sm" [disabled]="salvando" (click)="visualizarCompativel()">
                    Visualizar passaporte
                  </button>
                  <button type="button" class="btn-secondary btn-sm" [disabled]="salvando" (click)="reemitirCompativel()">
                    Reemitir passaporte
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label for="nomeAutorizadoPass">Nome completo do autorizado <span class="req">*</span></label>
                <input
                  id="nomeAutorizadoPass"
                  type="text"
                  [(ngModel)]="nomeAutorizado"
                  required
                  placeholder="Nome como na portaria"
                  [disabled]="salvando"
                  (ngModelChange)="atualizarCompativel()"
                />
              </div>

              <div class="form-group">
                <label for="validadePassHoras">Validade do passaporte</label>
                <app-combobox-customizada
                  inputId="validadePassHoras"
                  [options]="fkValidade"
                  [(value)]="validadeHoras"
                  [disabled]="salvando"
                  ariaLabel="Validade do passaporte"
                />
              </div>

              <div class="pass-dialog__info-caixa" role="note">
                <app-icone nome="info" [tamanho]="16" />
                <p>
                  Este passaporte é pontual, válido apenas para a retirada das encomendas selecionadas.
                </p>
              </div>
              <p class="pass-dialog__info-extra">
                <app-icone nome="shield" [tamanho]="14" />
                <span>O código poderá ser consultado e compartilhado novamente enquanto estiver válido.</span>
              </p>
            </ng-container>

            <div class="pass-dialog__load-esq" *ngIf="carregandoConsulta" role="status" aria-live="polite">
              <div class="pass-dialog__load-ico" aria-hidden="true">
                <span class="pass-dialog__spinner pass-dialog__spinner--cab"></span>
              </div>
              <p class="pass-dialog__load-titulo">Preparando seu Passaporte Digital</p>
              <p class="pass-dialog__load-sub">Recuperando os dados com segurança...</p>
              <div class="pass-dialog__skeletons" aria-hidden="true">
                <div class="pass-dialog__sk-card">
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--ico"></span>
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--lg"></span>
                </div>
                <div class="pass-dialog__sk-card">
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--ico"></span>
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--md"></span>
                </div>
                <div class="pass-dialog__sk-card">
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--ico"></span>
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--sm"></span>
                  <span class="pass-dialog__sk-line pass-dialog__sk-line--full"></span>
                </div>
              </div>
            </div>

            <ng-container *ngIf="passaporteCarregado">
              <section class="pass-dialog__grupo" aria-labelledby="pass-grp-autorizado">
                <div class="pass-dialog__grp-cab">
                  <span class="pass-dialog__grp-ico" aria-hidden="true"><app-icone nome="user" [tamanho]="18" /></span>
                  <div class="pass-dialog__grp-texto">
                    <h3 id="pass-grp-autorizado" class="pass-dialog__grp-rotulo">Autorizado(a) para retirada</h3>
                    <p class="pass-dialog__grp-valor">{{ nomeAutorizadoExibicao }}</p>
                  </div>
                  <span class="pass-dialog__badge pass-dialog__badge--ok" *ngIf="exibirBadgeValido">
                    <app-icone nome="check" [tamanho]="12" />
                    Passaporte válido
                  </span>
                </div>
              </section>

              <section class="pass-dialog__grupo" aria-labelledby="pass-grp-validade">
                <div class="pass-dialog__grp-cab">
                  <span class="pass-dialog__grp-ico" aria-hidden="true"><app-icone nome="calendar" [tamanho]="18" /></span>
                  <div class="pass-dialog__grp-texto">
                    <h3 id="pass-grp-validade" class="pass-dialog__grp-rotulo">Validade</h3>
                    <p class="pass-dialog__grp-valor">
                      Até {{ emitido!.dataValidade | date:'dd/MM/yyyy' }} às {{ emitido!.dataValidade | date:'HH:mm' }}
                    </p>
                  </div>
                  <span class="pass-dialog__badge pass-dialog__badge--tempo" *ngIf="rotuloTempoRestante">
                    <app-icone nome="clock" [tamanho]="12" />
                    {{ rotuloTempoRestante }}
                  </span>
                </div>
              </section>

              <section class="pass-dialog__grupo" aria-labelledby="pass-grp-encomendas">
                <div class="pass-dialog__grp-cab pass-dialog__grp-cab--col">
                  <span class="pass-dialog__grp-ico" aria-hidden="true"><app-icone nome="package" [tamanho]="18" /></span>
                  <h3 id="pass-grp-encomendas" class="pass-dialog__grp-rotulo">
                    Encomendas autorizadas ({{ encomendasResumo.length }})
                  </h3>
                </div>
                <ul class="pass-dialog__lista-enc" *ngIf="encomendasResumo.length">
                  <li *ngFor="let e of encomendasResumo">
                    <app-icone nome="package" [tamanho]="14" />
                    <span>{{ e.codigoEncomenda || e.idGuardaEncomenda }}</span>
                  </li>
                </ul>
              </section>
            </ng-container>
          </div>

          <aside class="pass-dialog__col pass-dialog__col--previa">
            <ng-container *ngIf="exibirFormularioEmissao && !carregandoEmissao">
              <h3 class="pass-dialog__previa-titulo">Prévia do passaporte</h3>
              <div class="pass-dialog__previa-wrap">
                <div class="pass-dialog__previa-fundo">
                  <div class="pass-dialog__previa-card">
                    <span class="pass-dialog__previa-qr-ico" aria-hidden="true">
                      <app-icone nome="qr-code" [tamanho]="48" />
                    </span>
                    <p class="pass-dialog__previa-msg">O QR Code será gerado após a confirmação</p>
                  </div>
                </div>
              </div>
            </ng-container>

            <ng-container *ngIf="carregandoEmissao">
              <h3 class="pass-dialog__previa-titulo">Prévia do passaporte</h3>
              <div class="pass-dialog__previa-wrap">
                <div class="pass-dialog__previa-fundo pass-dialog__previa-fundo--load">
                  <div class="pass-dialog__previa-card pass-dialog__previa-card--load">
                    <div class="pass-dialog__qr-ring" aria-hidden="true">
                      <app-icone nome="qr-code" [tamanho]="36" />
                      <span class="pass-dialog__spinner pass-dialog__spinner--qr"></span>
                    </div>
                    <p class="pass-dialog__previa-msg pass-dialog__previa-msg--load">{{ textoCarregamentoQr }}</p>
                  </div>
                </div>
              </div>
            </ng-container>

            <ng-container *ngIf="exibirCarregamentoQr && !carregandoEmissao">
              <h3 class="pass-dialog__previa-titulo">QR Code do passaporte</h3>
              <div class="pass-dialog__qr-painel pass-dialog__qr-painel--load">
                <div class="pass-dialog__qr-ring" aria-hidden="true">
                  <app-icone nome="qr-code" [tamanho]="36" />
                  <span class="pass-dialog__spinner pass-dialog__spinner--qr"></span>
                </div>
                <p class="pass-dialog__qr-load-txt">{{ textoCarregamentoQr }}</p>
              </div>
            </ng-container>

            <ng-container *ngIf="passaporteCarregado && !exibirCarregamentoQr">
              <h3 class="pass-dialog__previa-titulo">QR Code do passaporte</h3>
              <div class="pass-dialog__qr-painel">
                <ng-container *ngIf="qrDataUrl">
                  <div class="pass-dialog__qr-area">
                    <img [src]="qrDataUrl" width="200" height="200" alt="QR Code do passaporte" class="pass-dialog__qr-img" />
                  </div>
                </ng-container>
                <ng-container *ngIf="emitido?.credencial">
                  <div class="pass-dialog__codigo-manual">
                    <span class="pass-dialog__codigo-rotulo">Código manual</span>
                    <div class="pass-dialog__codigo-linha">
                      <strong class="pass-dialog__codigo-valor">{{ emitido!.credencial }}</strong>
                      <button
                        type="button"
                        class="pass-dialog__btn-ico"
                        title="Copiar código"
                        aria-label="Copiar código"
                        (click)="copiarCodigo()"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                          <rect width="14" height="14" x="8" y="8" rx="2"/>
                          <path d="M4 16c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2h8c1.1 0 2 .9 2 2"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                  <div class="pass-dialog__acoes-qr">
                    <button type="button" class="btn-secondary btn-sm" (click)="copiarCodigo()">Copiar código</button>
                    <button type="button" class="btn-gravar btn-sm" (click)="compartilhar()">Compartilhar</button>
                  </div>
                </ng-container>
                <p class="pass-dialog__credencial-ausente" *ngIf="emitidoSemCredencial" role="status">
                  Credencial indisponível para recuperação.
                </p>
              </div>
            </ng-container>
          </aside>
        </div>

        <footer
          class="confirm-actions pass-dialog__rodape"
          [class.pass-dialog__rodape--fim]="passaporteCarregado || modoConsulta || exibirFormularioEmissao"
        >
          <button type="button" class="btn-cancelar pass-dialog__btn-fechar" (click)="fecharDialog()">
            <app-icone *ngIf="exibirFormularioEmissao" nome="chevron-left" [tamanho]="16" />
            Fechar
          </button>
          <button
            *ngIf="exibirFormularioEmissao"
            type="button"
            class="btn-gravar pass-dialog__btn-emitir"
            [disabled]="salvando || !podeEmitir"
            (click)="emitir()"
          >
            <app-icone *ngIf="!salvando" nome="qr-code" [tamanho]="16" />
            <span class="pass-dialog__spinner pass-dialog__spinner--btn" *ngIf="salvando" aria-hidden="true"></span>
            {{ salvando ? 'Gerando...' : 'Gerar passaporte' }}
          </button>
        </footer>
      </div>
    </div>
  `,
})
export class MoradorEncomendaPassaporteDialogComponent implements OnChanges {
  @Input() aberto = false;
  @Input() encomendas: GuardaEncomendaResumo[] = [];
  @Input() idPassaporteVisualizar: number | null = null;
  @Output() fechar = new EventEmitter<void>();
  @Output() emitidoEvento = new EventEmitter<PassaporteRetiradaEmitido>();

  nomeAutorizado = '';
  validadeHoras: number | string = 24;
  passaporteCompativel: PassaporteRetiradaResumoMorador | null = null;
  emitido: PassaporteRetiradaEmitido | null = null;
  emitidoSemCredencial = false;
  qrDataUrl = '';
  salvando = false;
  private passaportesAtivos: PassaporteRetiradaResumoMorador[] = [];
  private encomendasConsulta: GuardaEncomendaResumo[] = [];

  readonly fkValidade: ComboboxOption[] = [
    { value: 2, label: '2 horas' },
    { value: 6, label: '6 horas' },
    { value: 24, label: '24 horas' },
    { value: 48, label: '48 horas' },
  ];

  private readonly service = inject(MoradorEncomendaService);
  private readonly toast = inject(ToastService);

  get modoConsulta(): boolean {
    return this.idPassaporteVisualizar != null && this.idPassaporteVisualizar > 0;
  }

  get encomendasResumo(): GuardaEncomendaResumo[] {
    if (this.emitido?.encomendas?.length) {
      return this.emitido.encomendas.map(e => ({
        idGuardaEncomenda: e.idGuardaEncomenda,
        codigoEncomenda: e.codigoEncomenda,
      }));
    }
    if (this.encomendasConsulta.length) return this.encomendasConsulta;
    return this.encomendas;
  }

  get podeEmitir(): boolean {
    return this.nomeAutorizado.trim().length >= 3 && this.encomendas.length > 0 && !this.salvando;
  }

  get rotuloValidade(): string {
    const v = Number(this.validadeHoras);
    return this.fkValidade.find(o => Number(o.value) === v)?.label ?? `${v} horas`;
  }

  get passaporteCarregado(): boolean {
    return this.emitido != null;
  }

  get exibirFormularioEmissao(): boolean {
    return !this.passaporteCarregado && !this.modoConsulta;
  }

  get carregandoConsulta(): boolean {
    return this.salvando && this.modoConsulta && !this.passaporteCarregado;
  }

  get carregandoEmissao(): boolean {
    return this.salvando && !this.modoConsulta && !this.passaporteCarregado;
  }

  get aguardandoQr(): boolean {
    return this.passaporteCarregado && !!this.emitido?.credencial && !this.qrDataUrl;
  }

  get exibirCarregamentoQr(): boolean {
    return this.carregandoConsulta || this.carregandoEmissao || this.aguardandoQr;
  }

  get textoCarregamentoQr(): string {
    if (this.carregandoEmissao) return 'Gerando seu Passaporte Digital...';
    return 'Carregando QR Code...';
  }

  get nomeAutorizadoExibicao(): string {
    const nome = (this.emitido?.nomeTerceiroExibicao ?? this.nomeAutorizado).trim();
    return nome || '—';
  }

  get exibirBadgeValido(): boolean {
    return !!this.emitido?.credencial && !this.passaporteExpirado;
  }

  get rotuloTempoRestante(): string {
    if (!this.emitido?.dataValidade) return '';
    const diff = new Date(this.emitido.dataValidade).getTime() - Date.now();
    if (diff <= 0) return 'Expirado';
    const horas = Math.floor(diff / 3_600_000);
    const dias = Math.floor(horas / 24);
    if (dias >= 1) return `${dias} ${dias === 1 ? 'dia' : 'dias'} restante${dias === 1 ? '' : 's'}`;
    if (horas >= 1) return `${horas} ${horas === 1 ? 'hora' : 'horas'} restante${horas === 1 ? '' : 's'}`;
    const mins = Math.max(1, Math.floor(diff / 60_000));
    return `${mins} min restante${mins === 1 ? '' : 's'}`;
  }

  private get passaporteExpirado(): boolean {
    if (!this.emitido?.dataValidade) return true;
    return new Date(this.emitido.dataValidade).getTime() <= Date.now();
  }

  @HostListener('document:keydown.escape', ['$event'])
  bloquearEscape(event: Event): void {
    if (this.aberto) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    const aberto = changes['aberto'];
    if (aberto?.currentValue === true && aberto.previousValue !== true) {
      this.reiniciar();
      if (this.modoConsulta) {
        this.carregarConsulta(this.idPassaporteVisualizar!);
      } else {
        this.carregarPassaportes();
      }
    }
    if (this.aberto && changes['idPassaporteVisualizar'] && this.modoConsulta) {
      this.reiniciar();
      this.carregarConsulta(this.idPassaporteVisualizar!);
    }
  }

  fecharDialog(): void {
    this.fechar.emit();
  }

  atualizarCompativel(): void {
    this.passaporteCompativel = this.buscarCompativel();
  }

  emitir(): void {
    if (this.salvando) return;
    const nome = this.nomeAutorizado.trim();
    if (nome.length < 3) {
      this.toast.showError('Informe o nome completo do autorizado.');
      return;
    }
    const ids = this.encomendas
      .map(e => e.idGuardaEncomenda)
      .filter((id): id is number => id != null && id > 0);
    if (!ids.length) {
      this.toast.showError('Nenhuma encomenda válida na seleção.');
      return;
    }
    if (this.passaporteCompativel) {
      this.toast.showError('Já existe passaporte ativo para esta seleção. Visualize o existente ou reemita com confirmação.');
      return;
    }

    const horas = this.resolverValidadeHoras();
    this.salvando = true;

    const body = {
      idsGuardaEncomenda: ids,
      nomeTerceiro: nome,
      validadeHoras: horas,
    };

    this.service.emitirPassaporte(body).subscribe({
      next: r => this.apresentarEmitido(r),
      error: e => {
        const msg = mensagemErroHttp(e);
        if (msg.includes('passaporte ativo')) {
          this.toast.showError(msg);
          this.carregarPassaportes();
        } else {
          this.toast.showError(msg);
        }
        this.salvando = false;
      },
    });
  }

  visualizarCompativel(): void {
    if (!this.passaporteCompativel || this.salvando) return;
    this.carregarConsulta(this.passaporteCompativel.idPassaporteRetirada);
  }

  reemitirCompativel(): void {
    if (!this.passaporteCompativel || this.salvando) return;
    if (!confirm('Reemitir substitui o código anterior. Continuar?')) return;
    this.salvando = true;
    this.service.reemitirPassaporte(this.passaporteCompativel.idPassaporteRetirada).subscribe({
      next: r => this.apresentarEmitido(r),
      error: e => {
        this.toast.showError(mensagemErroHttp(e));
        this.salvando = false;
      },
    });
  }

  async copiarCodigo(): Promise<void> {
    const texto = this.emitido?.credencial ?? '';
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      this.toast.showSuccess('Código copiado.');
    } catch {
      this.toast.showError('Não foi possível copiar o código.');
    }
  }

  async compartilhar(): Promise<void> {
    if (!this.emitido?.credencial) return;
    const nome = this.emitido.nomeTerceiroExibicao ?? this.nomeAutorizado;
    const validadeTexto = new Date(this.emitido.dataValidade).toLocaleString('pt-BR');
    const codigos = (this.emitido.encomendas ?? []).map(
      e => e.codigoEncomenda || String(e.idGuardaEncomenda),
    );
    const texto =
      `Passaporte Digital ${this.emitido.credencial}\n` +
      `Autorizado: ${nome}\n` +
      `Válido até ${validadeTexto}\n` +
      `Encomendas: ${codigos.join(', ')}`;

    try {
      const blob = await montarImagemPassaporte({
        credencial: this.emitido.credencial,
        nomeAutorizado: nome,
        validadeTexto,
        encomendas: codigos,
      });
      const file = new File([blob], 'passaporte-digital.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({ title: 'Passaporte Digital', text: texto, files: [file] });
      } else {
        baixarBlob(blob, 'passaporte-digital.png');
        this.toast.showSuccess('Imagem do passaporte baixada para compartilhar.');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      this.toast.showError('Não foi possível compartilhar o passaporte.');
    }
  }

  private resolverValidadeHoras(): number {
    const permitidas = [2, 6, 24, 48];
    const horas = Math.trunc(Number(this.validadeHoras));
    return permitidas.includes(horas) ? horas : 24;
  }

  private reiniciar(): void {
    this.nomeAutorizado = '';
    this.validadeHoras = 24;
    this.emitido = null;
    this.emitidoSemCredencial = false;
    this.qrDataUrl = '';
    this.passaporteCompativel = null;
    this.encomendasConsulta = [];
    this.salvando = false;
  }

  private carregarConsulta(idPassaporte: number): void {
    this.salvando = true;
    this.service.consultarPassaporte(idPassaporte).subscribe({
      next: r => this.apresentarConsulta(r),
      error: e => {
        this.toast.showError(mensagemErroHttp(e));
        this.salvando = false;
      },
    });
  }

  private carregarPassaportes(): void {
    this.service.listarPassaportesAtivos().subscribe({
      next: lista => {
        this.passaportesAtivos = lista;
        this.atualizarCompativel();
      },
    });
  }

  private buscarCompativel(): PassaporteRetiradaResumoMorador | null {
    const nome = this.nomeAutorizado.trim().toLowerCase();
    if (!nome || this.encomendas.length === 0) return null;
    const idsSel = new Set(this.encomendas.map(e => e.idGuardaEncomenda));
    return this.passaportesAtivos.find(p => {
      if (p.situacao !== SITUACAO_PASSAPORTE.ativo) return false;
      if (p.tipoVinculo !== TIPO_VINCULO_PASSAPORTE.encomendasMorador
        && p.tipoVinculo !== TIPO_VINCULO_PASSAPORTE.pontualLote) return false;
      if ((p.nomeTerceiroExibicao ?? '').trim().toLowerCase() !== nome) return false;
      const idsPass = new Set(p.idsGuardaEncomendaElegiveis ?? []);
      if (idsPass.size !== idsSel.size) return false;
      for (const id of idsSel) {
        if (!idsPass.has(id)) return false;
      }
      return true;
    }) ?? null;
  }

  private apresentarEmitido(r: PassaporteRetiradaEmitido): void {
    this.emitido = {
      ...r,
      encomendas: r.encomendas?.length ? r.encomendas : this.encomendas.map(e => ({
        idGuardaEncomenda: e.idGuardaEncomenda,
        codigoEncomenda: e.codigoEncomenda,
      })),
    };
    this.emitidoSemCredencial = !r.credencial;
    this.nomeAutorizado = r.nomeTerceiroExibicao ?? this.nomeAutorizado;
    this.salvando = false;
    if (r.credencial) {
      void gerarQrDataUrl(r.credencial).then(url => { this.qrDataUrl = url; });
    }
    this.emitidoEvento.emit(this.emitido);
  }

  private apresentarConsulta(r: PassaporteRetiradaConsultaMorador): void {
    this.emitido = { ...r };
    this.emitidoSemCredencial = !r.credencial;
    this.nomeAutorizado = r.nomeTerceiroExibicao ?? '';
    this.encomendasConsulta = (r.encomendas ?? []).map(e => ({
      idGuardaEncomenda: e.idGuardaEncomenda,
      codigoEncomenda: e.codigoEncomenda,
    }));
    const horas = Math.max(
      2,
      Math.round((new Date(r.dataValidade).getTime() - new Date(r.dataEmissao).getTime()) / 3_600_000),
    );
    this.validadeHoras = this.fkValidade.some(o => Number(o.value) === horas) ? horas : 24;
    this.salvando = false;
    if (r.credencial) {
      void gerarQrDataUrl(r.credencial).then(url => { this.qrDataUrl = url; });
    }
  }
}
