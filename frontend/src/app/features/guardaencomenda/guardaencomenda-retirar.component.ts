import {
  AfterViewChecked,
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { ToastService } from '../../core/services/toast.service';
import { PermissionService } from '../../core/services/permission.service';
import { GuardaEncomendaService } from './guardaencomenda.service';
import {
  ConfirmarRetiradaPassaporteRequest,
  EncomendaAutorizacaoRetirada,
  GuardaEncomendaDetalhe,
  GuardaEncomendaResumo,
  PassaporteEncomendaElegivel,
  ValidarPassaporteRetiradaResponse,
} from './guardaencomenda.model';
import { autorizacaoExpiradaPorValidade } from './autorizacao-validade.util';
import {
  autorizacaoPermanenteOperacional,
  rotuloTipoAutorizacao,
  SITUACAO_AUTORIZACAO,
  SITUACAO_ENCOMENDA,
  TIPO_AUTORIZACAO,
  TIPO_RETIRANTE,
} from './encomenda.constants';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { focarCampoFormulario } from '../../shared/form-campo-sequencia.util';
import { UnidadeService } from '../unidade/unidade.service';
import { rotuloUnidadeExibicao } from '../unidade/unidade-rotulo.util';
import { forkJoin } from 'rxjs';
import { BrowserQRCodeReader, IScannerControls } from '@zxing/browser';
import {
  SEQUENCIA_MODOS_RETIRADA_VISUAL,
  modoRetiradaAdjacenteCircular,
} from './guardaencomenda-retirada-modo-nav.util';

type ModoRetirada = 'destinatario' | 'terceiro' | 'passaporte';
type ModalQrFase = 'aguardando' | 'consultando' | 'sucesso' | 'erro' | '';

interface LinhaEncomendaRetirada {
  idGuardaEncomenda: number;
  codigoEncomenda?: string;
  transportadora?: string;
  rotuloLocal?: string;
  dataHoraEntrada?: string;
}

@Component({
  selector: 'app-guardaencomenda-retirar',
  standalone: true,
  host: { class: 'form-page' },
  imports: [
    CommonModule,
    RouterLink,
    Icone,
    FormsModule,
    ComboboxCustomizadaComponent,
    ListLoadingModalComponent,
    AnexarAoBodyDirective,
  ],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page ge-ret">
        <header class="cad-cabecalho ge-ret__cab">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/guardaencomenda">Encomendas</a>
            <ng-container *ngIf="model.codigoEncomenda">
              <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
              <a [routerLink]="['/guardaencomenda', model.idGuardaEncomenda]">{{ model.codigoEncomenda }}</a>
            </ng-container>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Retirada</span>
          </nav>
          <div class="ge-ret__titulo-linha">
            <div>
              <h1 class="cad-titulo">Retirada de encomenda</h1>
              <p class="cad-subtitulo">Valide o autorizado, selecione as encomendas e confirme a retirada.</p>
            </div>
            <span class="lst-badge lst-badge--aviso ge-ret__badge" role="status" *ngIf="model.situacao === situacaoPendente || !model.idGuardaEncomenda">
              <app-icone nome="clock" [tamanho]="12" aria-hidden="true" /> Pendente
            </span>
          </div>
        </header>

        <div class="ge-ret__resumo" *ngIf="model.idGuardaEncomenda" role="group" aria-label="Resumo da encomenda">
          <span class="ge-ret__resumo-item">
            <app-icone nome="package" [tamanho]="14" aria-hidden="true" />
            <span class="ge-ret__resumo-rotulo">Encomenda</span>
            <strong>{{ model.codigoEncomenda }}</strong>
          </span>
          <span class="ge-ret__resumo-item">
            <app-icone nome="building" [tamanho]="14" aria-hidden="true" />
            <span class="ge-ret__resumo-rotulo">Unidade</span>
            <strong>{{ rotuloUnidade || '—' }}</strong>
          </span>
          <span class="ge-ret__resumo-item">
            <app-icone nome="user" [tamanho]="14" aria-hidden="true" />
            <span class="ge-ret__resumo-rotulo">Destinatário</span>
            <strong>{{ rotuloDestinatario || '—' }}</strong>
          </span>
        </div>

        <section class="cad-card form-page cad-card--secao-unica ge-ret__card" *ngIf="!pageLoad.loading || model.idGuardaEncomenda">
          <div class="ge-ret__bloco-topo">
            <section class="ge-ret__groupbox ge-ret__col--id" aria-labelledby="ge-ret-id-titulo">
              <div class="cad-secao ge-ret__secao-cab">
                <app-icone class="cad-secao__icone ge-ret__secao-icone" nome="user-check" [tamanho]="22" aria-hidden="true" />
                <div>
                  <h2 id="ge-ret-id-titulo" class="cad-secao__titulo">Identificação do autorizado</h2>
                  <p class="ge-ret__secao-sub">Escolha uma forma de validação.</p>
                </div>
              </div>

              <div class="ge-mor-det__tipos ge-ret__tipos" role="radiogroup" aria-label="Tipo de retirada">
                <button type="button" class="ge-mor-det__tipo ge-ret__tipo-card" #modoBtnDest
                  [class.ge-mor-det__tipo--ativo]="modo === 'destinatario'"
                  role="radio" [attr.aria-checked]="modo === 'destinatario'"
                  [attr.tabindex]="modoTabParada === 'destinatario' ? 0 : -1"
                  [disabled]="saving || validandoPassaporte"
                  (click)="selecionarModo('destinatario')"
                  (focus)="onModoFoco('destinatario')"
                  (keydown)="onModoKeydown($event, 'destinatario')">
                  <span class="ge-mor-det__tipo-marca" aria-hidden="true"><app-icone *ngIf="modo === 'destinatario'" nome="check" [tamanho]="12" /></span>
                  <span class="ge-mor-det__tipo-texto ge-ret__tipo-texto">
                    <span class="ge-ret__tipo-titulo-linha">
                      <app-icone class="ge-ret__tipo-icone" nome="user" [tamanho]="18" aria-hidden="true" />
                      <strong>Próprio destinatário</strong>
                    </span>
                    <small>Identifica o morador destinatário da encomenda.</small>
                  </span>
                </button>
                <button type="button" class="ge-mor-det__tipo ge-ret__tipo-card" #modoBtnTerc
                  [class.ge-mor-det__tipo--ativo]="modo === 'terceiro'"
                  role="radio" [attr.aria-checked]="modo === 'terceiro'"
                  [attr.tabindex]="modoTabParada === 'terceiro' ? 0 : -1"
                  [disabled]="saving || validandoPassaporte"
                  (click)="selecionarModo('terceiro')"
                  (focus)="onModoFoco('terceiro')"
                  (keydown)="onModoKeydown($event, 'terceiro')">
                  <span class="ge-mor-det__tipo-marca" aria-hidden="true"><app-icone *ngIf="modo === 'terceiro'" nome="check" [tamanho]="12" /></span>
                  <span class="ge-mor-det__tipo-texto ge-ret__tipo-texto">
                    <span class="ge-ret__tipo-titulo-linha">
                      <app-icone class="ge-ret__tipo-icone" nome="user-check" [tamanho]="18" aria-hidden="true" />
                      <strong>Terceiro autorizado</strong>
                    </span>
                    <small>Autorização pontual ou permanente vigente.</small>
                  </span>
                </button>
                <button type="button" class="ge-mor-det__tipo ge-ret__tipo-card" #modoBtnPass
                  [class.ge-mor-det__tipo--ativo]="modo === 'passaporte'"
                  role="radio" [attr.aria-checked]="modo === 'passaporte'"
                  [attr.tabindex]="modoTabParada === 'passaporte' ? 0 : -1"
                  [disabled]="saving || validandoPassaporte"
                  (click)="selecionarModo('passaporte')"
                  (focus)="onModoFoco('passaporte')"
                  (keydown)="onModoKeydown($event, 'passaporte')">
                  <span class="ge-mor-det__tipo-marca" aria-hidden="true"><app-icone *ngIf="modo === 'passaporte'" nome="check" [tamanho]="12" /></span>
                  <span class="ge-mor-det__tipo-texto ge-ret__tipo-texto">
                    <span class="ge-ret__tipo-titulo-linha">
                      <app-icone class="ge-ret__tipo-icone" nome="qr-code" [tamanho]="18" aria-hidden="true" />
                      <strong>Passaporte Digital</strong>
                    </span>
                    <small>QR Code ou código AC-XXXXXXXX.</small>
                  </span>
                </button>
              </div>

              <div class="ge-ret__painel-mod ge-ret__painel-pass" *ngIf="modo === 'passaporte'" aria-labelledby="ge-ret-pass-val-titulo">
                <h3 id="ge-ret-pass-val-titulo" class="ge-ret__pass-sec-titulo">Validação do Passaporte Digital</h3>
                <div class="ge-ret__pass-wrap">
                  <div class="ge-ret__pass-grid">
                    <div class="ge-ret__pass-painel ge-ret__pass-painel--qr">
                      <p class="ge-ret__pass-titulo">
                        <app-icone nome="camera" [tamanho]="16" aria-hidden="true" /> Leitura por QR Code
                      </p>
                      <div class="ge-ret__pass-corpo">
                        <p class="ge-mor-det__hint ge-ret__pass-orient">Use a câmera para ler o QR do passaporte.</p>
                        <button type="button" id="ge-ret-btn-scan" class="btn-secondary ge-ret__btn-scan" #btnScan
                          (click)="abrirModalLeituraQr()" [disabled]="validandoPassaporte || modalQrAberto">
                          <app-icone nome="camera" [tamanho]="14" aria-hidden="true" /> Ativar câmera
                        </button>
                      </div>
                    </div>
                    <span class="ge-ret__pass-divisor" aria-hidden="true">ou</span>
                    <div class="ge-ret__pass-painel ge-ret__pass-painel--manual">
                      <p class="ge-ret__pass-titulo">
                        <app-icone nome="keyboard" [tamanho]="16" aria-hidden="true" /> Digitação manual
                      </p>
                      <div class="ge-ret__pass-corpo ge-ret__pass-corpo--manual">
                        <p class="ge-mor-det__hint ge-ret__pass-orient ge-ret__pass-orient--vazio" aria-hidden="true">&#8203;</p>
                        <div class="form-group ge-ret__form-compact ge-ret__pass-cod-grupo">
                          <label for="credencialPassaporte">Código do passaporte *</label>
                          <div class="ge-ret__pass-cod-linha">
                            <input #credencialInput id="credencialPassaporte" type="text" name="credencial" [(ngModel)]="credencial"
                              maxlength="11" placeholder="AC-XXXXXXXX" autocapitalize="characters"
                              [disabled]="validandoPassaporte"
                              (keydown.enter)="aoEnterCredencial($event)" />
                            <button type="button" id="ge-ret-btn-validar" class="btn-secondary ge-ret__btn-validar-inline"
                              (click)="validarPassaporte()"
                              [class.is-loading]="validandoPassaporte"
                              [disabled]="validandoPassaporte || !credencial.trim()">
                              <app-icone nome="check" [tamanho]="14" aria-hidden="true" /> Validar código
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <p class="ge-ret__pass-faixa-tecnica" *ngIf="cameraErro && !modalQrAberto" role="alert">{{ cameraErro }}</p>
                </div>
              </div>

            </section>

            <section class="ge-ret__groupbox ge-ret__col--conf" aria-labelledby="ge-ret-conf-titulo">
              <div class="cad-secao ge-ret__secao-cab ge-ret__secao-cab--conf">
                <app-icone class="cad-secao__icone ge-ret__secao-icone" nome="clipboard-list" [tamanho]="22" aria-hidden="true" />
                <div>
                  <h2 id="ge-ret-conf-titulo" class="cad-secao__titulo">Conferência</h2>
                  <p class="ge-ret__secao-sub" *ngIf="modo === 'passaporte' && !identificacaoValida">Valide o passaporte para conferir a retirada.</p>
                  <p class="ge-ret__secao-sub" *ngIf="modo !== 'passaporte' || identificacaoValida">Informe os dados da retirada.</p>
                </div>
              </div>

              <div class="ge-ret__ok ge-ret__faixa-val" role="status" *ngIf="identificacaoValida">
                <app-icone nome="check-circle" [tamanho]="20" class="ge-ret__ok-icone" />
                <div class="ge-ret__ok-texto">
                  <strong>Autorizado validado!</strong>
                  <p *ngIf="nomeAutorizadoReferencia">Autorizado: <strong>{{ nomeAutorizadoReferencia }}</strong>
                    <span class="lst-badge lst-badge--sucesso ge-ret__ok-badge" *ngIf="rotuloTipoAuth">{{ rotuloTipoAuth }}</span>
                  </p>
                </div>
              </div>

              <div class="ge-ret__conf-campos" *ngIf="modo !== 'passaporte' || identificacaoValida">
                <div class="form-group ge-ret__form-compact ge-ret__conf-nome" *ngIf="modo !== 'terceiro'">
                  <label for="nomeRetiradoPor">Retirado por *</label>
                  <input id="nomeRetiradoPor" type="text" name="nomeRetiradoPor" required [(ngModel)]="nomeRetiradoPor"
                    maxlength="200" autocomplete="name" [disabled]="!identificacaoValida"
                    [class.ge-ret__campo-pendente]="marcarPendentesConferencia && !nomeRetiradoPor.trim()"
                    (ngModelChange)="marcarPendentesConferencia = false"
                    (keydown.enter)="aoEnterCampoTexto($event, 'nome')" />
                </div>
                <div class="form-group ge-ret__form-compact ge-ret__conf-nome fg-label-nowrap" *ngIf="modo === 'terceiro'">
                  <label for="ge-ret-campo-autorizacao">Autorização vigente *</label>
                  <app-combobox-customizada
                    inputId="ge-ret-campo-autorizacao"
                    [options]="fkAutorizacao"
                    [(value)]="idAutorizacao"
                    (valueChange)="aoSelecionarAutorizacao($event)"
                    [required]="true" />
                </div>
                <div class="form-group ge-ret__form-compact ge-ret__conf-doc"
                  *ngIf="modo !== 'passaporte' || identificacaoValida">
                  <label for="documentoRetirante">Documento conferido <span *ngIf="documentoObrigatorio">*</span></label>
                  <input id="documentoRetirante" type="text" name="documentoRetirante" [(ngModel)]="documentoRetirante"
                    maxlength="40" [required]="documentoObrigatorio" [attr.aria-required]="documentoObrigatorio"
                    [disabled]="!identificacaoValida"
                    [class.ge-ret__campo-pendente]="marcarPendentesConferencia && documentoObrigatorio && !documentoRetirante.trim()"
                    (ngModelChange)="marcarPendentesConferencia = false"
                    (keydown.enter)="aoEnterCampoTexto($event, 'documento')" />
                </div>
              </div>
            </section>
          </div>

          <ng-container *ngIf="identificacaoValida">
            <div class="ge-ret__lista-secao">
              <div class="ge-ret__lista-cab">
                <div class="ge-ret__lista-cab-esq">
                  <div class="cad-secao ge-ret__secao-cab ge-ret__secao-cab--inline">
                    <app-icone class="cad-secao__icone ge-ret__secao-icone" nome="package" [tamanho]="22" aria-hidden="true" />
                    <div>
                      <h2 class="cad-secao__titulo">Encomendas para retirada</h2>
                      <p class="ge-ret__secao-sub">Selecione os volumes que serão entregues nesta operação.</p>
                    </div>
                  </div>
                </div>
                <span class="lst-badge lst-badge--info ge-ret__contador" *ngIf="selecionados.size">{{ selecionados.size }} selecionada{{ selecionados.size === 1 ? '' : 's' }}</span>
              </div>
              <div class="ge-ret__lista-scroll" role="group" aria-label="Seleção de encomendas">
                <table class="lst-grade ge-ret__tabela" *ngIf="encomendasElegiveis.length; else listaVazia">
                  <thead>
                    <tr>
                      <th scope="col" class="ge-ret__col-check ge-ret__cel-check">
                        <div class="ge-ret__check-wrap">
                          <input #checkTodas type="checkbox" class="ge-ret__check" aria-label="Selecionar todas as encomendas elegíveis"
                            [checked]="todasSelecionadas"
                            (change)="alternarTodas(($any($event.target)).checked)" />
                        </div>
                      </th>
                      <th scope="col">Código</th>
                      <th scope="col">Transportadora</th>
                      <th scope="col">Local de armazenamento</th>
                      <th scope="col">Recebida em</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let e of encomendasElegiveis" class="ge-ret__linha"
                      [class.ge-ret__linha--sel]="estaSelecionada(e.idGuardaEncomenda)">
                      <td class="ge-ret__cel-check">
                        <div class="ge-ret__check-wrap">
                          <input type="checkbox" class="ge-ret__check" [id]="'enc-' + e.idGuardaEncomenda"
                            [checked]="estaSelecionada(e.idGuardaEncomenda)"
                            (change)="toggleSelecao(e.idGuardaEncomenda)"
                            (keydown.enter)="suprimirEnterNaTabela($event)" />
                        </div>
                      </td>
                      <td><label [for]="'enc-' + e.idGuardaEncomenda">{{ e.codigoEncomenda || e.idGuardaEncomenda }}</label></td>
                      <td>{{ e.transportadora || '—' }}</td>
                      <td>{{ e.rotuloLocal || '—' }}</td>
                      <td>{{ e.dataHoraEntrada | date:'dd/MM/yyyy HH:mm' }}</td>
                    </tr>
                  </tbody>
                </table>
                <ng-template #listaVazia>
                  <p class="ge-mor-det__hint ge-mor-det__hint--vazio ge-ret__lista-vazia" role="status">Nenhuma encomenda elegível para este tipo de retirada.</p>
                </ng-template>
              </div>
            </div>
          </ng-container>

          <div class="ge-ret__rodape">
            <p class="ge-ret__atalhos" aria-label="Atalhos de teclado">
              <span><kbd>Enter</kbd> Confirmar retirada</span>
              <span class="ge-ret__atalhos-sep">|</span>
              <span><kbd>Esc</kbd> Voltar</span>
            </p>
            <div class="actions form-actions cad-acoes ge-ret__acoes">
              <span class="cad-acoes__espaco"></span>
              <button type="button" id="ge-ret-btn-confirmar" class="btn-gravar" (click)="abrirConfirmacao()"
                (keydown.enter)="aoEnterBotaoConfirmarRetirada($event)"
                [class.is-loading]="saving"
                [disabled]="saving || !podeAlterar">
                <app-icone nome="check" [tamanho]="14" /> Confirmar retirada
              </button>
              <button type="button" class="btn-cancelar" (click)="voltar()" [disabled]="saving">Voltar</button>
            </div>
          </div>
        </section>
      </div>
    </div>

    <div *ngIf="modalQrAberto" class="confirm-overlay ge-ret__qr-overlay" role="dialog" aria-modal="true" aria-labelledby="ge-ret-qr-modal-titulo">
      <div class="confirm-modal captura-modal modal-sge-form ge-ret__qr-modal" (click)="$event.stopPropagation()">
        <header class="ge-ret__qr-modal-cab">
          <span class="ge-ret__qr-modal-cab-ico" aria-hidden="true">
            <app-icone nome="qr-code" [tamanho]="22" />
          </span>
          <div class="ge-ret__qr-modal-cab-texto">
            <h2 id="ge-ret-qr-modal-titulo">Leitura do Passaporte Digital</h2>
            <p class="modal-sge-texto-ajuda ge-ret__qr-modal-sub">Posicione o QR Code dentro da área de leitura.</p>
          </div>
        </header>
        <div class="ge-ret__qr-modal-corpo">
          <div class="ge-ret__qr-enquadramento" [class.ge-ret__qr-enquadramento--overlay]="modalQrComOverlay">
            <video #videoPreview class="ge-ret__qr-video" [class.ge-ret__qr-video--oculto]="quadroCameraCongelado"
              playsinline muted aria-label="Pré-visualização da câmera para leitura do QR"></video>
            <img *ngIf="quadroCameraCongelado" class="ge-ret__qr-quadro-congelado" [src]="quadroCameraCongelado" alt="" />
            <span class="ge-ret__qr-moldura" *ngIf="modalQrFase === 'aguardando' || modalQrFase === ''" aria-hidden="true"></span>
            <div *ngIf="modalQrComOverlay" class="ge-ret__qr-vid-overlay" aria-hidden="true">
              <app-icone *ngIf="modalQrFase === 'consultando'" class="ge-ret__qr-vid-overlay-ico ge-ret__qr-vid-overlay-ico--qr"
                nome="qr-code" [tamanho]="80" />
              <app-icone *ngIf="modalQrFase === 'sucesso'" class="ge-ret__qr-vid-overlay-ico ge-ret__qr-vid-overlay-ico--ok"
                nome="check-circle" [tamanho]="80" />
              <app-icone *ngIf="modalQrFase === 'erro'" class="ge-ret__qr-vid-overlay-ico ge-ret__qr-vid-overlay-ico--erro"
                nome="alert" [tamanho]="80" />
            </div>
          </div>
          <div class="ge-ret__qr-feedback" role="status" aria-live="polite">
            <p class="ge-ret__qr-modal-status ge-ret__qr-feedback-linha"
              *ngIf="modalQrFase === 'aguardando' && !modalQrErro">
              Aguardando QR Code…
            </p>
            <ng-container *ngIf="modalQrFase === 'consultando'">
              <p class="ge-ret__qr-feedback-linha ge-ret__qr-feedback-linha--reconhecido">QR Code reconhecido!</p>
              <p class="ge-ret__qr-feedback-linha ge-ret__qr-feedback-linha--consulta">
                <span class="ge-ret__qr-feedback-spinner" aria-hidden="true"></span>
                Consultando autorização, aguarde…
              </p>
            </ng-container>
            <p class="ge-ret__qr-feedback-linha ge-ret__qr-feedback-linha--sucesso"
              *ngIf="modalQrFase === 'sucesso'">
              Passaporte validado!
            </p>
            <div *ngIf="modalQrFase === 'erro'" class="ge-ret__qr-feedback-erro" role="alert">
              <p class="ge-ret__qr-feedback-erro-titulo">Não foi possível validar o passaporte</p>
              <p class="ge-ret__qr-feedback-erro-detalhe" *ngIf="modalQrErroDetalhe">{{ modalQrErroDetalhe }}</p>
            </div>
            <p class="ge-ret__qr-modal-erro" *ngIf="modalQrErro && modalQrFase !== 'erro'" role="alert">{{ modalQrErro }}</p>
          </div>
        </div>
        <footer class="modal-sge-form__rodape ge-ret__qr-modal-rodape">
          <button type="button" class="btn-cancelar" id="ge-ret-qr-btn-cancelar"
            (click)="fecharModalQr()"
            [disabled]="modalQrFase === 'sucesso'">
            Cancelar
          </button>
          <button *ngIf="modalQrFase === 'erro'" type="button" class="btn-gravar" id="ge-ret-qr-btn-retry" #btnQrRetry
            (click)="tentarNovamenteLeituraQr()">
            Tentar novamente
          </button>
        </footer>
      </div>
    </div>

    <div *ngIf="modalConfirmar" class="confirm-overlay ge-ret__conf-overlay" appAnexarAoBody role="presentation">
      <div class="confirm-modal modal-sge-form ge-ret__conf-modal" role="dialog" aria-modal="true"
        aria-labelledby="ge-ret-conf-modal-titulo" aria-describedby="ge-ret-conf-modal-resumo"
        (click)="$event.stopPropagation()"
        (keydown)="onConfirmacaoModalKeydown($event)">
        <header class="ge-ret__conf-modal-cab">
          <span class="ge-ret__conf-modal-ico" aria-hidden="true">
            <app-icone nome="package-check" [tamanho]="22" />
          </span>
          <h2 id="ge-ret-conf-modal-titulo">Confirmar retirada?</h2>
        </header>
        <div class="modal-sge-form__corpo ge-ret__conf-modal-corpo">
          <p id="ge-ret-conf-modal-resumo" class="ge-ret__conf-modal-resumo">
            <strong>{{ nomeRetiradoPor.trim() }}</strong> retirará <strong>{{ selecionados.size }}</strong>
            encomenda{{ selecionados.size === 1 ? '' : 's' }} nesta operação.
          </p>
        </div>
        <footer class="modal-sge-form__rodape ge-ret__conf-modal-rodape">
          <button type="button" class="btn-cancelar-modal" id="ge-ret-conf-btn-cancelar"
            (click)="fecharConfirmacao()" [disabled]="saving">Cancelar</button>
          <button type="button" class="btn-gravar" id="ge-ret-conf-btn-ok"
            (click)="confirmarRetirada()" [class.is-loading]="saving" [disabled]="saving">
            Confirmar retirada
          </button>
        </footer>
      </div>
    </div>

    <app-list-loading-modal [visible]="pageLoad.loading" message="Aguarde, carregando..." [delayMs]="0" />
  `,
})
export class GuardaEncomendaRetirarComponent implements OnInit, OnDestroy, AfterViewInit, AfterViewChecked {
  @ViewChild('credencialInput') credencialInput?: ElementRef<HTMLInputElement>;
  @ViewChild('videoPreview') videoPreview?: ElementRef<HTMLVideoElement>;
  @ViewChild('btnQrRetry') btnQrRetry?: ElementRef<HTMLButtonElement>;
  @ViewChild('checkTodas') checkTodas?: ElementRef<HTMLInputElement>;
  @ViewChild('modoBtnDest') modoBtnDest?: ElementRef<HTMLButtonElement>;
  @ViewChild('modoBtnTerc') modoBtnTerc?: ElementRef<HTMLButtonElement>;
  @ViewChild('modoBtnPass') modoBtnPass?: ElementRef<HTMLButtonElement>;

  private readonly modosOrdem: readonly ModoRetirada[] = SEQUENCIA_MODOS_RETIRADA_VISUAL;
  private origemDesdeDetalhe = false;
  private idsPreselecionadosListagem: number[] = [];
  private selecaoInicialAplicada = false;
  private selecaoPassaporteAplicada = false;
  private idEncomendaOrigem?: number;

  model: GuardaEncomendaDetalhe = { idGuardaEncomenda: 0 };
  modo: ModoRetirada = 'destinatario';
  modoTabParada: ModoRetirada = 'destinatario';
  private focoInicialModoAplicado = false;
  readonly situacaoPendente = SITUACAO_ENCOMENDA.pendente;

  idAutorizacao?: number;
  nomeRetiradoPor = '';
  nomeAutorizadoReferencia = '';
  rotuloTipoAuth = '';
  documentoRetirante = '';
  credencial = '';
  validandoPassaporte = false;
  previewPassaporte: ValidarPassaporteRetiradaResponse | null = null;

  fkAutorizacao: ComboboxOption[] = [];
  private autorizacoesElegiveis: EncomendaAutorizacaoRetirada[] = [];
  private pendentes: GuardaEncomendaResumo[] = [];
  encomendasElegiveis: LinhaEncomendaRetirada[] = [];
  selecionados = new Set<number>();

  rotuloUnidade = '';
  rotuloDestinatario = '';

  saving = false;
  modalConfirmar = false;
  private elementoOrigemConfirmacao: HTMLElement | null = null;
  modalQrAberto = false;
  modalQrErro = '';
  modalQrErroDetalhe = '';
  modalQrFase: ModalQrFase = '';
  marcarPendentesConferencia = false;
  quadroCameraCongelado = '';
  cameraAtiva = false;
  cameraErro = '';
  private stream: MediaStream | null = null;
  private scanTimer: ReturnType<typeof setInterval> | null = null;
  private qrDetector: { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } | null = null;
  private zxingReader: BrowserQRCodeReader | null = null;
  private zxingControls: IScannerControls | null = null;
  private qrLeituraPendente = false;
  private validacaoQrSeq = 0;
  private qrRetryEmAndamento = false;
  private readonly cdr = inject(ChangeDetectorRef);

  readonly pageLoad = new FormInitialLoad();
  private readonly toast = inject(ToastService);
  readonly permissionKey = 'GUARDAENCOMENDA';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly service: GuardaEncomendaService,
    private readonly permissions: PermissionService,
    private readonly unidades: UnidadeService,
  ) {}

  get podeAlterar(): boolean { return this.permissions.can(this.permissionKey, 'Alterar'); }

  get identificacaoValida(): boolean {
    if (this.modo === 'destinatario') return !!this.model.idVinculoDestinatario;
    if (this.modo === 'terceiro') return !!this.idAutorizacao && !!this.nomeAutorizadoReferencia;
    return !!this.previewPassaporte;
  }

  get documentoObrigatorio(): boolean { return this.modo !== 'passaporte'; }

  get todasSelecionadas(): boolean {
    return this.encomendasElegiveis.length > 0
      && this.encomendasElegiveis.every(e => this.estaSelecionada(e.idGuardaEncomenda));
  }

  get selecaoParcial(): boolean {
    const n = this.selecionados.size;
    return n > 0 && n < this.encomendasElegiveis.length;
  }

  estaSelecionada(id: number): boolean {
    return this.selecionados.has(this.normId(id));
  }

  private normId(id: number | undefined | null): number {
    return id == null ? 0 : Number(id);
  }

  private commitSelecao(novo: Set<number>): void {
    this.selecionados = new Set(novo);
  }

  get modalQrComOverlay(): boolean {
    return this.modalQrFase === 'consultando' || this.modalQrFase === 'sucesso' || this.modalQrFase === 'erro';
  }

  get podeConfirmar(): boolean {
    if (!this.identificacaoValida || this.selecionados.size === 0) return false;
    if (!this.nomeRetiradoPor.trim()) return false;
    if (this.documentoObrigatorio && !this.documentoRetirante.trim()) return false;
    if (this.modo === 'terceiro' && !this.idAutorizacao) return false;
    return true;
  }

  ngOnInit(): void {
    const qpModo = this.route.snapshot.queryParamMap.get('modo');
    if (qpModo === 'passaporte' || qpModo === 'terceiro' || qpModo === 'destinatario') {
      this.modo = qpModo;
      this.modoTabParada = qpModo;
    }
    const idsRaw = this.route.snapshot.queryParamMap.get('ids');
    if (idsRaw?.trim()) {
      this.idsPreselecionadosListagem = idsRaw.split(',').map(s => Number(s.trim())).filter(n => !Number.isNaN(n) && n > 0);
    }

    const id = this.route.snapshot.paramMap.get('idGuardaEncomenda');
    this.pageLoad.beginEdit();
    const pendentes$ = this.service.listarPendentes();

    if (id) {
      this.origemDesdeDetalhe = true;
      this.idEncomendaOrigem = Number(id);
      this.pageLoad.run(
        forkJoin({ m: this.service.obter(id), pendentes: pendentes$ }),
        ({ m, pendentes }) => {
          this.pendentes = pendentes;
          this.model = m;
          if (m.situacao !== SITUACAO_ENCOMENDA.pendente) {
            this.toast.showError('Esta encomenda não está pendente.');
            this.router.navigate(['/guardaencomenda', id]);
            return;
          }
          this.carregarRotulos(m);
          this.carregarAutorizacoes(m);
          this.aplicarIdentificacaoModo();
        },
        () => this.toast.showError('Encomenda não encontrada.'));
    } else {
      this.pageLoad.run(pendentes$, pendentes => {
        this.pendentes = pendentes;
        if (this.modo === 'passaporte') return;
        this.toast.showError('Selecione uma encomenda pendente para retirada presencial.');
        this.router.navigate(['/guardaencomenda']);
      });
    }
    this.pageLoad.seal();
  }

  ngAfterViewInit(): void {
    this.atualizarCheckTodasIndeterminado();
  }

  ngAfterViewChecked(): void {
    this.atualizarCheckTodasIndeterminado();
    this.aplicarFocoInicialModoSeNecessario();
  }

  private atualizarCheckTodasIndeterminado(): void {
    const el = this.checkTodas?.nativeElement;
    if (!el) return;
    el.indeterminate = this.selecaoParcial;
  }

  ngOnDestroy(): void { this.fecharModalQr(); }

  @HostListener('document:keydown', ['$event'])
  onKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      if (this.modalQrAberto) {
        this.fecharModalQr();
        ev.preventDefault();
        return;
      }
      if (this.modalConfirmar) {
        this.fecharConfirmacao();
        ev.preventDefault();
        return;
      }
      if (document.querySelector('.combo.aberto')) {
        return;
      }
      const alvo = ev.target as HTMLElement | null;
      if (alvo?.closest('.combo-input')) {
        return;
      }
      this.voltar();
      ev.preventDefault();
      return;
    }
    if (ev.key !== 'Enter' || ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (this.modalConfirmar || document.querySelector('.combo.aberto')) return;
    const alvoTecla = ev.target as HTMLElement | null;
    if (alvoTecla?.closest('.combo-input')) return;
    if (this.modalQrAberto) {
      if (this.modalQrFase === 'erro') {
        if (alvoTecla?.id === 'ge-ret-qr-btn-cancelar') return;
        ev.preventDefault();
        this.tentarNovamenteLeituraQr();
      }
      return;
    }
  }

  onModoFoco(m: ModoRetirada): void {
    this.modoTabParada = m;
  }

  private aplicarFocoInicialModoSeNecessario(): void {
    if (this.focoInicialModoAplicado || this.pageLoad.loading || this.modalConfirmar || this.modalQrAberto) return;
    const secaoVisivel = !this.pageLoad.loading || !!this.model.idGuardaEncomenda;
    if (!secaoVisivel) return;
    if (this.focoEmCampoEditavel()) return;
    const m = this.resolverModoInicialFoco();
    const map: Record<ModoRetirada, ElementRef<HTMLButtonElement> | undefined> = {
      destinatario: this.modoBtnDest,
      terceiro: this.modoBtnTerc,
      passaporte: this.modoBtnPass,
    };
    const btn = map[m]?.nativeElement;
    if (!btn || btn.disabled) return;
    this.modoTabParada = m;
    btn.focus();
    this.focoInicialModoAplicado = true;
  }

  private resolverModoInicialFoco(): ModoRetirada {
    if (this.modoHabilitado(this.modo)) return this.modo;
    for (const m of this.modosOrdem) {
      if (this.modoHabilitado(m)) return m;
    }
    return 'destinatario';
  }

  private focoEmCampoEditavel(): boolean {
    const alvo = document.activeElement as HTMLElement | null;
    if (!alvo) return false;
    const tag = alvo.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return !!alvo.closest('.combo-input');
  }

  selecionarModo(m: ModoRetirada): void {
    if (!this.modoHabilitado(m)) return;
    const mudou = this.modo !== m;
    this.modo = m;
    this.modoTabParada = m;
    if (!mudou) return;
    this.previewPassaporte = null;
    this.selecaoPassaporteAplicada = false;
    this.credencial = '';
    this.idAutorizacao = undefined;
    this.nomeAutorizadoReferencia = '';
    this.rotuloTipoAuth = '';
    if (m === 'passaporte') {
      this.nomeRetiradoPor = '';
      this.documentoRetirante = '';
    }
    this.fecharModalQr();
    this.aplicarIdentificacaoModo();
    this.focarBotaoModo(m);
  }

  onModoKeydown(ev: KeyboardEvent, alvo: ModoRetirada): void {
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown' || ev.key === 'Home' || ev.key === 'End') {
      this.onRadiogroupKeydown(ev);
      return;
    }
    if (ev.key === ' ') {
      ev.preventDefault();
      this.selecionarModo(alvo);
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (this.modo !== alvo) {
        this.selecionarModo(alvo);
      }
      if (this.modo === alvo) {
        setTimeout(() => this.avancarAposModo(alvo), 0);
      }
      return;
    }
  }

  onRadiogroupKeydown(ev: KeyboardEvent): void {
    if (this.modalConfirmar || this.modalQrAberto) return;
    if (this.focoEmCampoEditavel()) return;
    const focoEmCartao = (ev.target as HTMLElement | null)?.closest?.('.ge-ret__tipo-card');
    if (!focoEmCartao) return;
    const modoAtual = this.modo;
    let proximo: ModoRetirada | null = null;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
      proximo = modoRetiradaAdjacenteCircular(modoAtual, 1);
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
      proximo = modoRetiradaAdjacenteCircular(modoAtual, -1);
    } else if (ev.key === 'Home') {
      proximo = this.modosOrdem[0];
    } else if (ev.key === 'End') {
      proximo = this.modosOrdem[this.modosOrdem.length - 1];
    }
    if (!proximo) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.selecionarModo(proximo);
  }

  private avancarAposModo(m: ModoRetirada): void {
    if (m === 'destinatario') {
      focarCampoFormulario('nomeRetiradoPor', { aguardarHabilitado: true });
      return;
    }
    if (m === 'terceiro') {
      focarCampoFormulario('ge-ret-campo-autorizacao', { aguardarHabilitado: true });
      return;
    }
    const scan = document.getElementById('ge-ret-btn-scan');
    if (scan && !scan.hasAttribute('disabled')) {
      scan.focus();
      return;
    }
    focarCampoFormulario('credencialPassaporte', { aguardarHabilitado: true });
  }

  aoEnterCredencial(ev: Event): void {
    const tecla = ev as KeyboardEvent;
    if (tecla.shiftKey) return;
    tecla.preventDefault();
    tecla.stopPropagation();
    if (this.credencial.trim()) {
      this.validarPassaporte();
      return;
    }
    document.getElementById('ge-ret-btn-validar')?.focus();
  }

  aoEnterCampoTexto(ev: Event, campo: 'nome' | 'documento'): void {
    const tecla = ev as KeyboardEvent;
    if (tecla.shiftKey) return;
    tecla.preventDefault();
    tecla.stopPropagation();
    if (campo === 'nome') {
      if (!this.nomeRetiradoPor.trim()) {
        this.marcarPendentesConferencia = true;
        focarCampoFormulario('nomeRetiradoPor', { aguardarHabilitado: true });
        return;
      }
      if (this.identificacaoValida && document.getElementById('documentoRetirante')) {
        focarCampoFormulario('documentoRetirante', { aguardarHabilitado: true });
        return;
      }
    }
    this.avancarConferenciaPeloEnter();
  }

  aoEnterBotaoConfirmarRetirada(ev: Event): void {
    const tecla = ev as KeyboardEvent;
    if (tecla.shiftKey) return;
    tecla.preventDefault();
    tecla.stopPropagation();
    this.abrirConfirmacao();
  }

  suprimirEnterNaTabela(ev: Event): void {
    const tecla = ev as KeyboardEvent;
    tecla.preventDefault();
    tecla.stopPropagation();
  }

  private avancarConferenciaPeloEnter(): void {
    const pendente = this.primeiroCampoConferenciaPendente();
    if (pendente) {
      this.marcarPendentesConferencia = true;
      focarCampoFormulario(pendente, { aguardarHabilitado: true });
      return;
    }
    if (this.selecionados.size === 0) {
      if (this.encomendasElegiveis.length > 0) {
        this.toast.showError('Selecione ao menos uma encomenda para retirada.');
        focarCampoFormulario(`enc-${this.encomendasElegiveis[0].idGuardaEncomenda}`);
      } else {
        this.toast.showError('Não há encomendas elegíveis para esta retirada.');
      }
      return;
    }
    if (!this.podeConfirmar) {
      this.marcarPendentesConferencia = true;
      const id = this.primeiroCampoConferenciaPendente();
      if (id) focarCampoFormulario(id, { aguardarHabilitado: true });
      return;
    }
    this.focarBotaoConfirmarRetirada();
  }

  private primeiroCampoConferenciaPendente(): string | null {
    if (!this.identificacaoValida) return null;
    if (this.modo !== 'terceiro' && !this.nomeRetiradoPor.trim()) return 'nomeRetiradoPor';
    if (this.documentoObrigatorio && !this.documentoRetirante.trim()) return 'documentoRetirante';
    return null;
  }

  private focarBotaoConfirmarRetirada(): void {
    focarCampoFormulario('ge-ret-btn-confirmar', { aguardarHabilitado: true });
  }

  private modoHabilitado(m: ModoRetirada): boolean {
    return !this.saving && !this.validandoPassaporte;
  }

  private focarBotaoModo(m: ModoRetirada): void {
    const map: Record<ModoRetirada, ElementRef<HTMLButtonElement> | undefined> = {
      destinatario: this.modoBtnDest,
      terceiro: this.modoBtnTerc,
      passaporte: this.modoBtnPass,
    };
    setTimeout(() => map[m]?.nativeElement.focus(), 0);
  }

  private aplicarIdentificacaoModo(): void {
    this.montarElegiveis();
    if (this.modo === 'destinatario') {
      this.nomeAutorizadoReferencia = this.rotuloDestinatario !== '—' ? this.rotuloDestinatario : '';
      this.nomeRetiradoPor = this.nomeAutorizadoReferencia;
    }
  }

  private carregarRotulos(m: GuardaEncomendaDetalhe): void {
    if (m.idUnidade) {
      this.unidades.getById(m.idUnidade).subscribe({
        next: (u) => { this.rotuloUnidade = rotuloUnidadeExibicao(u); },
        error: () => { this.rotuloUnidade = `Unidade ${m.idUnidade}`; },
      });
    }
    if (m.idVinculoDestinatario && m.idUnidade) {
      this.service.moradoresPorUnidade(m.idUnidade).subscribe({
        next: moradores => {
          const dest = moradores.find(x => x.idVinculo === m.idVinculoDestinatario);
          this.rotuloDestinatario = dest?.nome?.trim() || `Vínculo ${m.idVinculoDestinatario}`;
          if (this.modo === 'destinatario') {
            this.nomeAutorizadoReferencia = this.rotuloDestinatario;
            this.nomeRetiradoPor = this.rotuloDestinatario;
          }
        },
      });
    }
  }

  private carregarAutorizacoes(m: GuardaEncomendaDetalhe): void {
    if (!m.idVinculoDestinatario) return;
    this.service.listarAutorizacoes(m.idVinculoDestinatario, SITUACAO_AUTORIZACAO.ativa).subscribe({
      next: lista => {
        const elegiveis = lista.filter(a =>
          autorizacaoPermanenteOperacional(a.tipoAutorizacao, a.idPessoaTerceiro)
          && this.autorizacaoElegivelParaContexto(a));
        this.autorizacoesElegiveis = elegiveis;
        this.fkAutorizacao = elegiveis
          .filter(a => a.idAutorizacaoRetirada != null)
          .map(a => ({
            value: a.idAutorizacaoRetirada!,
            label: `${a.nomeTerceiro} — ${a.tipoAutorizacao === TIPO_AUTORIZACAO.pontual ? 'Pontual' : 'Permanente'}`,
          }));
      },
    });
  }

  private autorizacaoElegivelParaContexto(a: EncomendaAutorizacaoRetirada): boolean {
    if (autorizacaoExpiradaPorValidade(a.dataValidade)) return false;
    if (a.tipoAutorizacao === TIPO_AUTORIZACAO.pontual) {
      if (!this.model.idGuardaEncomenda) return true;
      return a.idGuardaEncomenda === this.model.idGuardaEncomenda;
    }
    return true;
  }

  aoSelecionarAutorizacao(id?: number | string | null): void {
    const idNum = typeof id === 'number' ? id : id != null && id !== '' ? Number(id) : undefined;
    this.idAutorizacao = idNum;
    const auth = this.autorizacoesElegiveis.find(a => a.idAutorizacaoRetirada === idNum);
    if (!auth) return;
    this.nomeAutorizadoReferencia = auth.nomeTerceiro?.trim() || '';
    this.nomeRetiradoPor = this.nomeAutorizadoReferencia;
    this.rotuloTipoAuth = rotuloTipoAutorizacao(auth.tipoAutorizacao);
    this.montarElegiveis();
    setTimeout(() => focarCampoFormulario('documentoRetirante', { aguardarHabilitado: true }), 0);
  }

  validarPassaporte(): void {
    const c = this.credencial.trim().toUpperCase();
    if (!c) return;
    if (this.previewPassaporte) {
      this.limparEstadoPassaporteParaNovaLeitura(false);
    }
    this.validandoPassaporte = true;
    this.service.validarPassaporte({ credencial: c }).subscribe({
      next: resp => {
        this.aplicarRespostaValidacaoPassaporte(resp);
        this.pararCamera();
        this.validandoPassaporte = false;
        setTimeout(() => document.getElementById('nomeRetiradoPor')?.focus(), 80);
      },
      error: err => {
        this.validandoPassaporte = false;
        this.toast.showError(mensagemErroHttp(err, 'Credencial inválida ou expirada.'));
      },
    });
  }

  private aplicarRespostaValidacaoPassaporte(resp: ValidarPassaporteRetiradaResponse): void {
    this.previewPassaporte = resp;
    this.nomeAutorizadoReferencia = resp.nomeTerceiroExibicao?.trim() || this.rotuloDestinatario || '';
    this.nomeRetiradoPor = this.nomeAutorizadoReferencia;
    this.rotuloTipoAuth = resp.nomeTerceiroExibicao ? 'Autorização (passaporte)' : 'Destinatário (passaporte)';
    this.selecaoPassaporteAplicada = false;
    this.montarElegiveisPassaporte(resp.encomendasElegiveis);
    this.aplicarSelecaoPassaporte();
    if (resp.idUnidade && !this.rotuloUnidade) {
      this.unidades.getById(resp.idUnidade).subscribe({
        next: (u) => { this.rotuloUnidade = rotuloUnidadeExibicao(u); },
      });
    }
    if (resp.rotuloUnidade && !this.rotuloUnidade) {
      this.rotuloUnidade = resp.rotuloUnidade;
    }
  }

  private limparEstadoPassaporteParaNovaLeitura(limparCredencial = true): void {
    this.previewPassaporte = null;
    this.selecaoPassaporteAplicada = false;
    this.nomeAutorizadoReferencia = '';
    this.rotuloTipoAuth = '';
    this.nomeRetiradoPor = '';
    this.documentoRetirante = '';
    this.modalConfirmar = false;
    this.encomendasElegiveis = [];
    this.commitSelecao(new Set());
    if (limparCredencial) {
      this.credencial = '';
    }
  }

  private aplicarQrDetectado(cred: string): void {
    if (this.qrLeituraPendente || this.validandoPassaporte) return;
    this.qrLeituraPendente = true;
    this.credencial = cred;
    this.modalQrErro = '';
    this.modalQrErroDetalhe = '';
    this.pausarLeituraQr();
    this.congelarQuadroCamera();
    this.modalQrFase = 'consultando';
    this.cdr.detectChanges();
    const seq = this.validacaoQrSeq;
    this.executarValidacaoPassaporteQr(seq);
  }

  private congelarQuadroCamera(): void {
    const video = this.videoPreview?.nativeElement;
    if (!video || video.videoWidth < 1) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    this.quadroCameraCongelado = canvas.toDataURL('image/jpeg', 0.88);
    video.pause();
  }

  tentarNovamenteLeituraQr(): void {
    if (!this.modalQrAberto || this.modalQrFase !== 'erro' || this.qrRetryEmAndamento) return;
    this.qrRetryEmAndamento = true;
    this.modalQrErro = '';
    this.modalQrErroDetalhe = '';
    this.quadroCameraCongelado = '';
    this.qrLeituraPendente = false;
    this.credencial = '';
    this.modalQrFase = 'aguardando';
    const video = this.videoPreview?.nativeElement;
    if (video && this.stream) {
      void video.play();
      this.retomarLeituraQr();
      this.qrRetryEmAndamento = false;
    } else {
      void this.iniciarCameraNoModal().finally(() => {
        this.qrRetryEmAndamento = false;
      });
    }
    this.cdr.detectChanges();
  }

  private focarBotaoTentarNovamenteQr(): void {
    setTimeout(() => {
      this.btnQrRetry?.nativeElement?.focus()
        ?? document.getElementById('ge-ret-qr-btn-retry')?.focus();
    }, 0);
  }

  private mensagemErroValidacaoPassaporteQr(err: unknown): string {
    const status = (err as { status?: number })?.status;
    if (status === 0) {
      return mensagemErroHttp(
        err,
        'Não foi possível contactar o servidor. Verifique sua conexão e tente novamente.',
      );
    }
    return mensagemErroHttp(
      err,
      'Verifique se o passaporte ainda é válido ou se o código foi digitado corretamente.',
    );
  }

  private executarValidacaoPassaporteQr(seq: number): void {
    if (!this.modalQrAberto || seq !== this.validacaoQrSeq) {
      this.qrLeituraPendente = false;
      return;
    }
    const c = this.credencial.trim().toUpperCase();
    if (!c) {
      this.qrLeituraPendente = false;
      this.modalQrFase = 'aguardando';
      this.retomarLeituraQr();
      return;
    }
    this.validandoPassaporte = true;
    this.service.validarPassaporte({ credencial: c }).subscribe({
      next: resp => {
        if (!this.modalQrAberto || seq !== this.validacaoQrSeq) {
          this.validandoPassaporte = false;
          return;
        }
        this.aplicarRespostaValidacaoPassaporte(resp);
        this.validandoPassaporte = false;
        this.modalQrFase = 'sucesso';
        this.cdr.detectChanges();
        window.setTimeout(() => {
          if (seq !== this.validacaoQrSeq) return;
          this.fecharModalQr();
          setTimeout(() => document.getElementById('nomeRetiradoPor')?.focus(), 80);
        }, 750);
      },
      error: err => {
        if (!this.modalQrAberto || seq !== this.validacaoQrSeq) {
          this.validandoPassaporte = false;
          return;
        }
        this.validandoPassaporte = false;
        this.qrLeituraPendente = false;
        this.modalQrFase = 'erro';
        this.modalQrErroDetalhe = this.mensagemErroValidacaoPassaporteQr(err);
        this.cdr.detectChanges();
        this.focarBotaoTentarNovamenteQr();
      },
    });
  }

  private montarElegiveisPassaporte(lista: PassaporteEncomendaElegivel[]): void {
    const mapaPend = new Map(this.pendentes.map(p => [this.normId(p.idGuardaEncomenda), p]));
    this.encomendasElegiveis = lista.map(e => {
      const p = mapaPend.get(this.normId(e.idGuardaEncomenda));
      if (p) return this.mapLinhaPendente(p);
      return {
        idGuardaEncomenda: this.normId(e.idGuardaEncomenda),
        codigoEncomenda: e.codigoEncomenda,
        transportadora: e.transportadora,
        rotuloLocal: undefined,
        dataHoraEntrada: undefined,
      };
    });
    this.podarSelecaoInelegiveis();
  }

  private montarElegiveis(): void {
    if (this.modo === 'passaporte') {
      if (this.previewPassaporte) {
        this.montarElegiveisPassaporte(this.previewPassaporte.encomendasElegiveis);
      } else {
        this.encomendasElegiveis = [];
      }
      return;
    }
    const vinc = this.model.idVinculoDestinatario;
    if (!vinc) { this.encomendasElegiveis = []; return; }

    const vincNum = this.normId(vinc);
    let lista = this.pendentes.filter(p =>
      p.situacao === SITUACAO_ENCOMENDA.pendente && this.normId(p.idVinculoDestinatario) === vincNum);

    if (this.modo === 'terceiro' && this.idAutorizacao) {
      const auth = this.autorizacoesElegiveis.find(a => a.idAutorizacaoRetirada === this.idAutorizacao);
      if (auth?.tipoAutorizacao === TIPO_AUTORIZACAO.pontual && auth.idGuardaEncomenda) {
        lista = lista.filter(p => p.idGuardaEncomenda === auth.idGuardaEncomenda);
      }
    }

    this.encomendasElegiveis = lista.map(p => this.mapLinhaPendente(p));
    this.sincronizarSelecaoAposElegiveis();
  }

  private sincronizarSelecaoAposElegiveis(): void {
    this.podarSelecaoInelegiveis();
    if (this.modo === 'passaporte') {
      if (!this.selecaoPassaporteAplicada) this.aplicarSelecaoPassaporte();
      return;
    }
    if (!this.selecaoInicialAplicada && this.encomendasElegiveis.length > 0) {
      this.aplicarSelecaoContextualInicial();
      this.selecaoInicialAplicada = true;
    } else if (!this.selecaoInicialAplicada && !this.origemDesdeDetalhe && !this.idsPreselecionadosListagem.length) {
      this.selecaoInicialAplicada = true;
    }
  }

  private mapLinhaPendente(p: GuardaEncomendaResumo): LinhaEncomendaRetirada {
    const id = this.normId(p.idGuardaEncomenda);
    let rotuloLocal = p.rotuloLocalArmazenamento?.trim();
    if (!rotuloLocal && this.normId(this.model.idGuardaEncomenda) === id) {
      rotuloLocal = this.model.rotuloLocalArmazenamento?.trim();
    }
    return {
      idGuardaEncomenda: id,
      codigoEncomenda: p.codigoEncomenda,
      transportadora: p.transportadora,
      rotuloLocal,
      dataHoraEntrada: p.dataHoraEntrada ?? (this.normId(this.model.idGuardaEncomenda) === id ? this.model.dataHoraEntrada : undefined),
    };
  }

  private podarSelecaoInelegiveis(): void {
    const elegivel = new Set(this.encomendasElegiveis.map(e => this.normId(e.idGuardaEncomenda)));
    const podado = new Set<number>();
    for (const id of this.selecionados) {
      const n = this.normId(id);
      if (elegivel.has(n)) podado.add(n);
    }
    this.commitSelecao(podado);
  }

  private aplicarSelecaoContextualInicial(): void {
    const elegivel = new Set(this.encomendasElegiveis.map(e => this.normId(e.idGuardaEncomenda)));
    const idOrigem = this.normId(this.idEncomendaOrigem ?? this.model.idGuardaEncomenda);
    if (this.origemDesdeDetalhe && idOrigem > 0) {
      if (elegivel.has(idOrigem)) this.commitSelecao(new Set([idOrigem]));
      return;
    }
    if (this.idsPreselecionadosListagem.length) {
      const ids = this.idsPreselecionadosListagem.map(i => this.normId(i)).filter(i => elegivel.has(i));
      if (ids.length) this.commitSelecao(new Set(ids));
      return;
    }
    this.commitSelecao(new Set());
  }

  private aplicarSelecaoPassaporte(): void {
    this.commitSelecao(new Set(this.encomendasElegiveis.map(e => this.normId(e.idGuardaEncomenda))));
    this.selecaoPassaporteAplicada = true;
  }

  toggleSelecao(id: number): void {
    const n = this.normId(id);
    const next = new Set(this.selecionados);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    this.commitSelecao(next);
  }

  alternarTodas(marcar: boolean): void {
    if (marcar) {
      this.commitSelecao(new Set(this.encomendasElegiveis.map(e => this.normId(e.idGuardaEncomenda))));
    } else {
      this.commitSelecao(new Set());
    }
  }

  abrirConfirmacao(): void {
    if (this.saving || !this.podeAlterar) return;
    if (!this.podeConfirmar) {
      this.avancarConferenciaPeloEnter();
      return;
    }
    this.marcarPendentesConferencia = false;
    this.elementoOrigemConfirmacao = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    this.modalConfirmar = true;
    setTimeout(() => document.getElementById('ge-ret-conf-btn-cancelar')?.focus(), 0);
  }

  fecharConfirmacao(): void {
    if (!this.modalConfirmar) return;
    this.modalConfirmar = false;
    const origem = this.elementoOrigemConfirmacao;
    this.elementoOrigemConfirmacao = null;
    if (origem?.isConnected) {
      setTimeout(() => origem.focus(), 0);
    }
  }

  onConfirmacaoModalKeydown(ev: KeyboardEvent): void {
    if (!this.modalConfirmar) return;
    const cancelar = document.getElementById('ge-ret-conf-btn-cancelar') as HTMLButtonElement | null;
    const confirmar = document.getElementById('ge-ret-conf-btn-ok') as HTMLButtonElement | null;
    if (!cancelar || !confirmar) return;

    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      if (!this.saving) this.fecharConfirmacao();
      return;
    }

    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopPropagation();
      const ativo = document.activeElement;
      if (ativo === cancelar) {
        confirmar.focus();
      } else if (ativo === confirmar) {
        cancelar.focus();
      } else {
        cancelar.focus();
      }
      return;
    }

    if (ev.key === 'Enter' || ev.key === ' ') {
      const ativo = document.activeElement;
      if (ativo !== cancelar && ativo !== confirmar) return;
      if (this.saving) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        if (ativo === cancelar) this.fecharConfirmacao();
        else if (ativo === confirmar) this.confirmarRetirada();
      }
    }
  }

  confirmarRetirada(): void {
    if (!this.podeConfirmar || this.saving) return;
    this.saving = true;
    const ids = [...this.selecionados];
    const nome = this.nomeRetiradoPor.trim();
    const nomeAuth = this.nomeAutorizadoReferencia.trim() || undefined;
    const doc = this.documentoRetirante.trim();

    if (this.modo === 'passaporte' && this.previewPassaporte) {
      const tipo = this.previewPassaporte.nomeTerceiroExibicao
        ? TIPO_RETIRANTE.terceiro
        : TIPO_RETIRANTE.destinatario;
      const body: ConfirmarRetiradaPassaporteRequest = {
        sessaoValidacao: this.previewPassaporte.sessaoValidacao,
        idsGuardaEncomenda: ids,
        tipoRetirante: tipo,
        nomeRetirante: nome,
        documentoRetirante: doc || undefined,
      };
      this.service.confirmarRetiradaPassaporte(body).subscribe({
        next: () => {
          this.saving = false;
          this.modalConfirmar = false;
          this.toast.showSuccess(`${ids.length} encomenda(s) retirada(s).`);
          this.router.navigate(['/guardaencomenda']);
        },
        error: err => {
          this.saving = false;
          this.toast.showError(mensagemErroHttp(err, 'Não foi possível confirmar a retirada.'));
        },
      });
      return;
    }

    const tipo = this.modo === 'destinatario' ? TIPO_RETIRANTE.destinatario : TIPO_RETIRANTE.terceiro;
    this.service.retirarManualLote({
      idsGuardaEncomenda: ids,
      tipoRetirante: tipo,
      nomeRetirante: nome,
      nomeAutorizadoReferencia: nomeAuth !== nome ? nomeAuth : undefined,
      documentoRetirante: doc,
      idAutorizacaoRetirada: this.modo === 'terceiro' ? this.idAutorizacao : undefined,
    }).subscribe({
      next: resp => {
        this.saving = false;
        this.modalConfirmar = false;
        const qtd = resp.idsGuardaEncomendaRetiradas?.length ?? ids.length;
        this.toast.showSuccess(`${qtd} encomenda(s) retirada(s).`);
        const dest = this.model.idGuardaEncomenda ?? ids[0];
        this.router.navigate(['/guardaencomenda', dest]);
      },
      error: err => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(err));
      },
    });
  }

  voltar(): void {
    if (this.modalQrAberto) { this.fecharModalQr(); return; }
    if (this.modalConfirmar) { this.fecharConfirmacao(); return; }
    const id = this.model.idGuardaEncomenda;
    if (id) this.router.navigate(['/guardaencomenda', id]);
    else this.router.navigate(['/guardaencomenda']);
  }

  async abrirModalLeituraQr(): Promise<void> {
    if (this.validandoPassaporte || this.modalQrAberto) return;
    if (this.previewPassaporte) {
      this.limparEstadoPassaporteParaNovaLeitura();
    }
    this.cameraErro = '';
    if (!this.leituraQrSuportada()) {
      this.cameraErro = this.leituraQrSuportada(true) as string;
      return;
    }
    this.modalQrErro = '';
    this.modalQrErroDetalhe = '';
    this.quadroCameraCongelado = '';
    this.modalQrFase = '';
    this.validacaoQrSeq++;
    this.modalQrAberto = true;
    this.cdr.detectChanges();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    await this.iniciarCameraNoModal();
  }

  fecharModalQr(): void {
    const estavaAberto = this.modalQrAberto;
    this.validacaoQrSeq++;
    this.modalQrAberto = false;
    this.modalQrErro = '';
    this.modalQrErroDetalhe = '';
    this.quadroCameraCongelado = '';
    this.modalQrFase = '';
    this.validandoPassaporte = false;
    this.qrLeituraPendente = false;
    this.qrRetryEmAndamento = false;
    this.pararCamera();
    if (estavaAberto) {
      setTimeout(() => document.getElementById('ge-ret-btn-scan')?.focus(), 0);
    }
  }

  private async iniciarCameraNoModal(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      this.stream = stream;
      this.cameraAtiva = true;
      this.cdr.detectChanges();
      const video = this.videoPreview?.nativeElement;
      if (!video) {
        throw new Error('VIDEO_ELEMENT');
      }
      video.srcObject = stream;
      await video.play();
      this.modalQrFase = 'aguardando';
      this.iniciarLeituraQr(video);
    } catch (err) {
      this.pararCamera();
      this.modalQrFase = '';
      this.modalQrErro = this.mensagemErroCamera(err);
    }
  }

  /** Retorna false ou a mensagem de indisponibilidade. */
  private leituraQrSuportada(mensagem = false): boolean | string {
    const proto = typeof window !== 'undefined' ? window.location.protocol : '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const contextoSeguro =
      proto === 'https:' || host === 'localhost' || host === '127.0.0.1';
    if (!contextoSeguro) {
      return mensagem
        ? 'A câmera exige HTTPS ou localhost. Use a digitação manual.'
        : false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return mensagem
        ? 'Câmera indisponível neste navegador. Digite o código manualmente.'
        : false;
    }
    return mensagem ? '' : true;
  }

  private iniciarLeituraQr(video: HTMLVideoElement): void {
    this.qrLeituraPendente = false;
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      this.qrDetector = new (window as unknown as {
        BarcodeDetector: new (o: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }).BarcodeDetector({ formats: ['qr_code'] });
      this.scanTimer = setInterval(() => void this.varrerQuadroQr(), 500);
      return;
    }
    this.zxingReader = new BrowserQRCodeReader();
    void this.zxingReader.decodeFromVideoElement(video, (result) => {
      if (this.qrLeituraPendente || this.validandoPassaporte) return;
      const raw = result?.getText();
      if (!raw) return;
      const cred = this.credencialDeQr(raw);
      if (!cred) return;
      this.aplicarQrDetectado(cred);
    }).then(controls => {
      this.zxingControls = controls;
    }).catch(() => {
      this.modalQrErro = 'Não foi possível iniciar a leitura do QR. Feche e tente novamente.';
    });
  }

  private mensagemErroCamera(err: unknown): string {
    const nome = (err as DOMException)?.name;
    if (nome === 'NotAllowedError' || nome === 'PermissionDeniedError') {
      return 'Permissão de câmera negada. Permita o acesso ou digite o código.';
    }
    if (nome === 'NotFoundError' || nome === 'DevicesNotFoundError') {
      return 'Nenhuma câmera encontrada neste dispositivo.';
    }
    if (nome === 'NotReadableError' || nome === 'TrackStartError') {
      return 'A câmera está em uso por outro aplicativo.';
    }
    if (err instanceof Error && err.message === 'VIDEO_ELEMENT') {
      return 'Não foi possível iniciar a visualização da câmera.';
    }
    return 'Não foi possível acessar a câmera. Digite o código manualmente.';
  }

  private credencialDeQr(raw: string): string | null {
    const t = raw.trim().toUpperCase();
    if (/^AC-\d{8}$/.test(t)) return t;
    const m = t.match(/AC-\d{8}/);
    return m ? m[0] : null;
  }

  private async varrerQuadroQr(): Promise<void> {
    const el = this.videoPreview?.nativeElement;
    const detector = this.qrDetector;
    if (!el || !detector || el.readyState < 2) return;
    if (this.qrLeituraPendente || this.validandoPassaporte) return;
    try {
      const codes = await detector.detect(el);
      const raw = codes[0]?.rawValue;
      if (!raw) return;
      const cred = this.credencialDeQr(raw);
      if (!cred) return;
      this.aplicarQrDetectado(cred);
    } catch {
      /* quadro sem QR legível */
    }
  }

  private pausarLeituraQr(): void {
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
    this.zxingControls?.stop();
    this.zxingControls = null;
    this.zxingReader = null;
    this.qrDetector = null;
  }

  private retomarLeituraQr(): void {
    if (!this.modalQrAberto || !this.stream) return;
    const video = this.videoPreview?.nativeElement;
    if (!video) return;
    this.modalQrFase = 'aguardando';
    this.iniciarLeituraQr(video);
  }

  private pararCamera(): void {
    this.pausarLeituraQr();
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    const video = this.videoPreview?.nativeElement;
    if (video) video.srcObject = null;
    this.cameraAtiva = false;
    if (!this.validandoPassaporte) {
      this.qrLeituraPendente = false;
    }
  }
}