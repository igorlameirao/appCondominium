import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { PerfilAcessoLookupService } from '../../core/services/perfil-acesso-lookup.service';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { PapelVinculoService } from '../papelvinculo/papelvinculo.service';
import { PapelVinculo } from '../papelvinculo/papelvinculo.model';
import { PAPEIS_EXCLUIDOS } from '../pessoas/pessoa-contexto-codigos';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, Observable, of } from 'rxjs';
import { map, switchMap, tap } from 'rxjs/operators';
import {
  combinarDataHoraParaApi,
  extrairDataHoraLocal,
  normalizarInstanteUtcIso,
} from './app-banner-vigencia.util';
import { AppBannerService } from './app-banner.service';
import {
  APP_BANNER_FORMATO,
  APP_BANNER_SITUACAO,
  APP_BANNER_TIPO_DESTINO,
  AppBannerDetalhe,
  AppBannerImagemTipo,
  AppBannerSalvarRequest,
} from './app-banner.model';
import {
  BANNER_DEMO_ASSETS,
  BANNER_DESTINO_AJUDA,
  BANNER_TEXTO_RECOMENDADO,
  CATEGORIA_OPCOES,
  ESTILO_OPCOES,
  MODELO_TEMPLATE_OPCOES,
  formatoDbFromEditor,
  formatoPickerFromDb,
  lateralModoFromFormatoDb,
} from './app-banner.constants';
import {
  AppBannerLateralModoPickerComponent,
  type AppBannerLateralModo,
} from './app-banner-lateral-modo-picker.component';
import { AppBannerRichTextComponent } from './app-banner-rich-text.component';
import { sanitizarHtmlBanner } from './app-banner-html-sanitize.util';
import { AppBannerPreviewComponent } from './app-banner-preview.component';
import { AppBannerEstiloPickerComponent } from './app-banner-estilo-picker.component';
import { AppBannerCoresIconeLinhaComponent } from './app-banner-cores-icone-linha.component';
import { AppBannerFimVigenciaComponent } from './app-banner-fim-vigencia.component';
import { AppBannerPubSecaoComponent } from './app-banner-pub-secao.component';
import { AppBannerFormatoPickerComponent } from './app-banner-formato-picker.component';
import { AppBannerCategoriaSelectComponent } from './app-banner-categoria-select.component';
import { AppBannerPublicoModalComponent } from './app-banner-publico-modal.component';
import { AppBannerIconeSelectComponent } from './app-banner-icone-select.component';
import { AppBannerMidiaUploadComponent } from './app-banner-midia-upload.component';
import { AppBannerSegmentacaoResumoComponent } from './app-banner-segmentacao-resumo.component';
import { AppBannerNotificacaoBlocoComponent } from './app-banner-notificacao-bloco.component';
import { AppBannerSituacaoPubComponent } from './app-banner-situacao-pub.component';
import { AppBannerSituacaoConfirmComponent } from './app-banner-situacao-confirm.component';
import {
  situacaoBannerDestinoDesativar,
  situacaoBannerDestinoReativar,
} from './app-banner-situacao.util';

type AbaEditor = 'conteudo' | 'aparencia' | 'publicacao';
type ModoPublicacao = 'imediata' | 'agendada';

interface AppBannerFormModel {
  formato: number;
  titulo: string;
  subtitulo: string;
  rotuloAcao: string;
  descricaoCompleta: string;
  codigoCategoria: number;
  estiloVisual: number;
  codigoIcone: string;
  corDestaque: string;
  modeloTemplateId: string;
  enquadramentoImagemJson: string | null;
  dataInicio: string;
  dataFim: string | null;
  tipoDestino: number;
  destinoPayload: string;
  segmentacaoAtiva: boolean;
  publicoAlvoPapeisJson: string;
  publicoAlvoPerfisJson: string;
  notificarPush: boolean;
  notificarEmail: boolean;
  notificacaoTitulo: string;
  notificacaoMensagem: string;
}

@Component({
  selector: 'app-app-banner-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ListLoadingModalComponent,
    CampoDataComponent,
    AppBannerRichTextComponent,
    AnexarAoBodyDirective,
    AppBannerPreviewComponent,
    AppBannerEstiloPickerComponent,
    AppBannerCoresIconeLinhaComponent,
    AppBannerFormatoPickerComponent,
    AppBannerLateralModoPickerComponent,
    AppBannerCategoriaSelectComponent,
    AppBannerPublicoModalComponent,
    AppBannerMidiaUploadComponent,
    AppBannerFimVigenciaComponent,
    AppBannerPubSecaoComponent,
    AppBannerSegmentacaoResumoComponent,
    AppBannerNotificacaoBlocoComponent,
    AppBannerSituacaoPubComponent,
    AppBannerSituacaoConfirmComponent,
  ],
  host: { class: 'form-page' },
  template: `
    <div class="content-wrapper cad-wrapper app-banner-form">
      <div class="cad-page cad-page--app-banner">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/app-banner">Banners</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Novo' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar banner' : 'Novo banner' }}</h1>
          <p class="cad-subtitulo">Configure o destaque e acompanhe a prévia em tempo real</p>
        </header>

        <section class="cad-card form-page app-banner-form__card">
          <div class="app-banner-form__layout">
            <div class="app-banner-form__col-config">
              <div class="cad-abas" role="tablist" aria-label="Seções do editor">
                <button type="button" role="tab" class="cad-aba" [class.cad-aba--ativa]="aba === 'conteudo'"
                  [attr.aria-selected]="aba === 'conteudo'" (click)="aba = 'conteudo'">
                  <app-icone nome="file-text" [tamanho]="16" />
                  <span>Conteúdo</span>
                </button>
                <button type="button" role="tab" class="cad-aba" [class.cad-aba--ativa]="aba === 'aparencia'"
                  [attr.aria-selected]="aba === 'aparencia'" (click)="aba = 'aparencia'">
                  <app-icone nome="image" [tamanho]="16" />
                  <span>Aparência</span>
                </button>
                <button type="button" role="tab" class="cad-aba" [class.cad-aba--ativa]="aba === 'publicacao'"
                  [attr.aria-selected]="aba === 'publicacao'" (click)="aba = 'publicacao'">
                  <app-icone nome="rocket" [tamanho]="16" />
                  <span>Publicação</span>
                </button>
              </div>

              <div class="form-scroll cad-form-scroll app-banner-form__scroll">
                <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm"
                  (input)="marcarDirty()" (change)="marcarDirty()">

                  <div class="cad-conteudo app-banner-form__painel" role="tabpanel" [hidden]="aba !== 'conteudo'">
                    <div class="cad-secao">
                      <app-icone class="cad-secao__icone" nome="file-text" [tamanho]="26" />
                      <div>
                        <h2 class="cad-secao__titulo">Conteúdo do banner</h2>
                        <p class="cad-secao__texto">Formato, textos, comportamento e descrição completa.</p>
                      </div>
                    </div>
                    <div class="form-grid app-banner-form__grid">
                      <div class="form-group fg-col-12">
                        <app-app-banner-formato-picker [valor]="formatoPickerUi"
                          (valorChange)="definirFormatoPicker($event)" [disabled]="!canEdit" />
                        <input type="hidden" [(ngModel)]="model.formato" name="formato" tabindex="-1" aria-hidden="true" />
                      </div>
                      <div class="form-group fg-col-12 app-banner-form__linha-25-50-25">
                        <div class="form-group app-banner-form__fld-cat">
                          <app-app-banner-categoria-select [larguraTotal]="true" [valor]="model.codigoCategoria"
                            (valorChange)="onCategoria($event)" [disabled]="!canEdit"
                            label="Categoria *" />
                        </div>
                        <div class="form-group app-banner-form__fld-tit">
                          <label for="ab-titulo">Título <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                          <input id="ab-titulo" type="text" [(ngModel)]="model.titulo" name="titulo" maxlength="120"
                            [readonly]="!canEdit" aria-required="true" autocomplete="off" />
                          <span class="app-banner-form__contador" [class.app-banner-form__contador--alerta]="model.titulo.length > textoRecomendado.titulo">
                            {{ model.titulo.length }}/120 · ideal ≤ {{ textoRecomendado.titulo }}
                          </span>
                        </div>
                        <div class="form-group app-banner-form__fld-rot">
                          <label for="ab-rotulo">Rótulo do botão</label>
                          <input id="ab-rotulo" type="text" [(ngModel)]="model.rotuloAcao" name="rotuloAcao" maxlength="60"
                            [disabled]="rotuloBotaoDesabilitado" />
                          <span class="app-banner-form__contador" [class.app-banner-form__contador--alerta]="model.rotuloAcao.length > textoRecomendado.rotuloAcao">
                            {{ model.rotuloAcao.length }}/60 · ideal ≤ {{ textoRecomendado.rotuloAcao }}
                          </span>
                        </div>
                      </div>
                      <input type="hidden" [(ngModel)]="model.codigoCategoria" name="codigoCategoria" tabindex="-1" aria-hidden="true" />
                      <div class="form-group fg-col-12 app-banner-form__bloco-40-60">
                        <div class="form-group app-banner-form__fld-sub">
                          <label for="ab-subtitulo" class="app-banner-form__lbl-com-dica">
                            <span>Subtítulo</span>
                            <button type="button" class="app-banner-form__lbl-info"
                              *ngIf="!isModeloPersonalizado"
                              [attr.title]="subtituloArteDicaTooltip"
                              [attr.aria-label]="subtituloArteDicaTooltip">
                              <app-icone nome="info" [tamanho]="14" />
                            </button>
                          </label>
                          <input id="ab-subtitulo" type="text" [(ngModel)]="model.subtitulo" name="subtitulo" maxlength="255"
                            [readonly]="!canEdit" />
                          <span class="app-banner-form__contador" [class.app-banner-form__contador--alerta]="model.subtitulo.length > textoRecomendado.subtitulo">
                            {{ model.subtitulo.length }}/255 · ideal ≤ {{ textoRecomendado.subtitulo }}
                          </span>
                        </div>
                        <div class="app-banner-form__cell-dest">
                          <div class="form-group app-banner-form__fld-destino">
                            <label for="ab-destino">Ação ao tocar</label>
                            <select id="ab-destino" [(ngModel)]="model.tipoDestino"
                              name="tipoDestino" [disabled]="!canEdit" (ngModelChange)="ajustarDestino($event)">
                              <option *ngFor="let o of destinoOpcoesUi" [ngValue]="o.valor">{{ o.rotulo }}</option>
                            </select>
                          </div>
                        </div>
                        <div class="app-banner-form__cell-editor">
                          <div class="form-group app-banner-form__fld-desc">
                            <label for="ab-descricao">Descrição completa</label>
                            <div class="app-banner-form__desc-wrap">
                              <app-banner-rich-text [(ngModel)]="model.descricaoCompleta" name="descricaoCompleta" [disabled]="!canEdit" />
                            </div>
                          </div>
                        </div>
                        <p class="app-banner-form__destino-ajuda app-banner-form__ajuda-par"
                          *ngIf="model.tipoDestino !== destinoLink && model.tipoDestino !== destinoRota">
                          {{ explicacaoDestino }}
                        </p>
                        <p class="app-banner-form__descricao-dica app-banner-form__ajuda-par">
                          Exibida na tela de detalhes no mobile e no painel Início e incluída nos e-mails de destaque, quando houver conteúdo.
                        </p>
                        <div class="form-group app-banner-form__fld-rota" *ngIf="model.tipoDestino === destinoRota">
                          <label for="ab-rota">Rota interna</label>
                          <input id="ab-rota" type="text" [(ngModel)]="model.destinoPayload" name="destinoRota" [readonly]="!canEdit" />
                        </div>
                      </div>
                      <div class="form-group fg-col-12 app-banner-form__fld-url"
                        *ngIf="model.tipoDestino === destinoLink">
                        <label for="ab-payload">Endereço do site <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                        <input id="ab-payload" type="url" [(ngModel)]="model.destinoPayload" name="destinoPayload"
                          [readonly]="!canEdit" aria-required="true" placeholder="https://" />
                      </div>
                    </div>
                  </div>

                  <div class="cad-conteudo app-banner-form__painel" role="tabpanel" [hidden]="aba !== 'aparencia'">
                    <div class="cad-secao">
                      <app-icone class="cad-secao__icone" nome="image" [tamanho]="26" />
                      <div>
                        <h2 class="cad-secao__titulo">Aparência</h2>
                        <p class="cad-secao__texto" *ngIf="isModeloPersonalizado">Estilo, cor, ícone ou imagem lateral.</p>
                        <p class="cad-secao__texto" *ngIf="!isModeloPersonalizado">Arte gráfica em tela cheia no carrossel.</p>
                      </div>
                    </div>

                    <div class="form-grid app-banner-form__grid" *ngIf="isModeloPersonalizado">
                      <div class="form-group fg-col-12 app-banner-form__ap-linha1">
                        <app-app-banner-lateral-modo-picker
                          class="app-banner-form__ap-mods"
                          [valor]="lateralModo"
                          [alturaUniforme]="true"
                          (valorChange)="definirLateralModo($event)"
                          [disabled]="!canEdit" />
                        <app-app-banner-midia-upload
                          class="app-banner-form__ap-upload"
                          [modoLateral]="true"
                          [painelAparencia]="true"
                          [previewUrl]="previewLateral"
                          [carregando]="carregandoLateral"
                          [invalido]="tentouPublicar && model.formato === formatoFoto && !imagemLateralOk"
                          [disabled]="uploadLateralDesabilitado"
                          [enquadramentoJson]="model.enquadramentoImagemJson"
                          (enquadramentoJsonChange)="model.enquadramentoImagemJson = $event; marcarDirty()"
                          (arquivoSelecionado)="onImagem('lateral', $event)"
                          (removido)="onRemoverImagem('lateral')" />
                      </div>
                      <div class="form-group fg-col-12">
                        <app-app-banner-estilo-picker
                          [valor]="model.estiloVisual"
                          [lateralModo]="lateralModo"
                          [previewLateralDemo]="lateralModo === 'imagem' ? previewLateral : null"
                          (valorChange)="definirEstiloVisual($event)"
                          [disabled]="!canEdit" />
                      </div>
                      <div class="form-group fg-col-12">
                        <app-app-banner-cores-icone-linha
                          [cor]="model.corDestaque"
                          (corChange)="onCorDestaque($event)"
                          [codigoIcone]="model.codigoIcone"
                          (codigoIconeChange)="model.codigoIcone = $event; marcarDirty()"
                          [codigoCategoria]="model.codigoCategoria"
                          [iconeDesabilitado]="lateralModo === 'imagem'"
                          [disabled]="!canEdit" />
                        <input type="hidden" [(ngModel)]="model.corDestaque" name="corDestaque" tabindex="-1" aria-hidden="true" />
                        <input type="hidden" [(ngModel)]="model.codigoIcone" name="codigoIcone" tabindex="-1" aria-hidden="true" />
                      </div>
                    </div>

                    <app-app-banner-midia-upload
                      *ngIf="exibirUploadArte"
                      [modoLateral]="false"
                      [previewUrl]="previewArte"
                      [carregando]="carregandoArte"
                      [invalido]="tentouPublicar && !imagemArteOk"
                      [disabled]="!canEdit || saving || uploadingArte"
                      [enquadramentoJson]="model.enquadramentoImagemJson"
                      (enquadramentoJsonChange)="model.enquadramentoImagemJson = $event; marcarDirty()"
                      (arquivoSelecionado)="onImagem('arte-completa', $event)"
                      (removido)="onRemoverImagem('arte-completa')" />
                  </div>

                  <div class="cad-conteudo app-banner-form__painel app-banner-form__painel--publicacao" role="tabpanel" [hidden]="aba !== 'publicacao'">
                    <div class="app-banner-form__pub-secoes">
                    <app-app-banner-pub-secao titulo="Vigência" icone="calendar" idTitulo="ab-sec-vig">
                      <div class="form-group fg-col-12 app-banner-form__vig-linha">
                        <div class="app-banner-form__vig-campo app-banner-form__vig-campo--modo">
                          <label class="app-banner-form__vig-label" id="ab-modo-pub-label">Quando publicar</label>
                          <div class="cad-segment" role="radiogroup" aria-labelledby="ab-modo-pub-label"
                            [class.cad-segment--desabilitado]="!canEdit">
                            <button type="button" role="radio" class="cad-segment__opcao"
                              [class.cad-segment__opcao--ativa]="modoPublicacao === 'imediata'"
                              [attr.aria-checked]="modoPublicacao === 'imediata'"
                              [disabled]="!canEdit" (click)="definirModoPublicacao('imediata')">
                              Publicação imediata
                            </button>
                            <button type="button" role="radio" class="cad-segment__opcao"
                              [class.cad-segment__opcao--ativa]="modoPublicacao === 'agendada'"
                              [attr.aria-checked]="modoPublicacao === 'agendada'"
                              [disabled]="!canEdit" (click)="definirModoPublicacao('agendada')">
                              Agendar publicação
                            </button>
                          </div>
                        </div>
                        <div class="app-banner-form__vig-campo app-banner-form__vig-campo--data">
                          <label class="app-banner-form__vig-label" for="ab-inicio-data">
                            Data de início
                            <span class="cad-obrigatorio" *ngIf="modoPublicacao === 'agendada'" aria-hidden="true">*</span>
                          </label>
                          <div class="app-banner-form__vig-data-casca"
                            [class.app-banner-form__vig-data-casca--desabilitada]="inicioVigenciaDesabilitado">
                            <app-campo-data id="ab-inicio-data" [(ngModel)]="inicioDataYmd" name="inicioDataYmd"
                              [feedbackVisual]="true" [disabled]="inicioVigenciaDesabilitado"
                              [required]="modoPublicacao === 'agendada'"
                              (ngModelChange)="onInicioPartesChange()" />
                          </div>
                        </div>
                        <div class="app-banner-form__vig-campo app-banner-form__vig-campo--hora">
                          <label class="app-banner-form__vig-label" for="ab-inicio-hora">Horário de início</label>
                          <input id="ab-inicio-hora" type="time" class="app-banner-form__vig-hora" step="60" lang="pt-BR"
                            [(ngModel)]="inicioHoraHm" name="inicioHoraHm"
                            [disabled]="inicioVigenciaDesabilitado"
                            [required]="modoPublicacao === 'agendada'"
                            (ngModelChange)="onInicioPartesChange()" />
                        </div>
                      </div>
                      <div class="form-group fg-col-12">
                        <span class="app-banner-form__subrotulo" id="ab-fim-vig-label">Término da vigência</span>
                        <app-app-banner-fim-vigencia
                          [semTermino]="vigenciaSemTermino"
                          (semTerminoChange)="definirVigenciaSemTermino($event)"
                          [dataFim]="model.dataFim"
                          (dataFimChange)="onDataFim($event)"
                          [dataInicio]="model.dataInicio"
                          [modoImediato]="modoPublicacao === 'imediata'"
                          [disabled]="!canEdit" />
                      </div>
                    </app-app-banner-pub-secao>

                    <app-app-banner-pub-secao *ngIf="isEdit && situacaoAtual != null" titulo="Situação do banner"
                      icone="layers" idTitulo="ab-sec-situacao">
                      <app-app-banner-situacao-pub
                        [situacao]="situacaoAtual"
                        [podeAlterar]="canEdit && !saving"
                        (desativar)="solicitarSituacaoNoForm(situacaoDestinoDesativar)"
                        (reativar)="solicitarSituacaoNoForm(situacaoDestinoReativar)" />
                    </app-app-banner-pub-secao>

                    <app-app-banner-pub-secao titulo="Público-alvo" icone="users" idTitulo="ab-sec-pub">
                      <p class="app-banner-form__secao-dica">Defina quem enxerga o destaque no mobile e no painel Início.</p>
                      <div class="form-group fg-col-12">
                        <label id="ab-publico-label" class="visually-hidden">Público-alvo</label>
                        <div class="cad-segment" role="radiogroup" aria-labelledby="ab-publico-label"
                          [class.cad-segment--desabilitado]="!canEdit">
                          <button type="button" role="radio" class="cad-segment__opcao"
                            [class.cad-segment__opcao--ativa]="!model.segmentacaoAtiva"
                            [attr.aria-checked]="!model.segmentacaoAtiva"
                            [disabled]="!canEdit" (click)="definirSegmentacao(false)">
                            Todos no condomínio
                          </button>
                          <button type="button" role="radio" class="cad-segment__opcao"
                            [class.cad-segment__opcao--ativa]="model.segmentacaoAtiva"
                            [attr.aria-checked]="model.segmentacaoAtiva"
                            [disabled]="!canEdit" (click)="definirSegmentacao(true)">
                            Segmentado
                          </button>
                        </div>
                      </div>
                      <app-app-banner-segmentacao-resumo
                        *ngIf="model.segmentacaoAtiva"
                        [resumo]="resumoPublicoAlvo"
                        [temSelecao]="temPublicoSegmentado"
                        [mostrarErro]="tentouPublicar && !temPublicoSegmentado"
                        [disabled]="!canEdit"
                        (editar)="modalPublicoAberto = true" />
                    </app-app-banner-pub-secao>

                    <app-app-banner-pub-secao titulo="Notificações" icone="bell" idTitulo="ab-sec-notif">
                      <app-app-banner-notificacao-bloco
                        [disabled]="!canEdit"
                        [notificarPush]="model.notificarPush"
                        (notificarPushChange)="model.notificarPush = $event; marcarDirty()"
                        [notificarEmail]="model.notificarEmail"
                        (notificarEmailChange)="model.notificarEmail = $event; marcarDirty()" />
                    </app-app-banner-pub-secao>
                    </div>
                  </div>
                </form>
              </div>
            </div>

            <div class="app-banner-form__col-preview">
            <app-app-banner-preview
              [formato]="model.formato"
              [titulo]="model.titulo"
              [subtitulo]="model.subtitulo"
              [rotuloAcao]="model.rotuloAcao"
              [codigoCategoria]="model.codigoCategoria"
              [estiloVisual]="model.estiloVisual"
              [corDestaque]="model.corDestaque"
              [codigoIcone]="model.codigoIcone"
              [previewLateral]="previewLateralParaCard"
              [previewArte]="previewArte"
              [previewArteDemonstrativa]="!isModeloPersonalizado ? arteDemonstracaoPreviaUrl : null"
              [enquadramentoImagemJson]="model.enquadramentoImagemJson"
              [tipoDestino]="model.tipoDestino"
              [descricaoPreview]="descricaoPreview" />
            </div>
          </div>

          <div class="actions form-actions cad-acoes">
            <button type="button" class="btn-cancelar" [disabled]="saving" (click)="cancelar()">Voltar</button>
            <span class="cad-acoes__espaco"></span>
            <button type="submit" class="btn-gravar" form="entityForm" [class.is-loading]="saving" [disabled]="!canEdit || saving">
              {{ rotuloBotaoPrincipal }}
            </button>
          </div>
        </section>
      </div>
    </div>

    <app-app-banner-publico-modal
      [aberto]="modalPublicoAberto"
      [papeis]="papeisDisponiveis"
      [perfis]="perfisDisponiveis"
      [papeisSelecionados]="papeisSelecionados"
      [perfisSelecionados]="perfisSelecionados"
      (cancelar)="modalPublicoAberto = false"
      (aplicarSelecao)="aplicarPublicoModal($event)" />

    <app-list-loading-modal [visible]="pageLoad.loading" />

    <div class="confirm-overlay" appAnexarAoBody *ngIf="confirmarDescarte" (keydown.escape)="confirmarDescarte = false">
      <div class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="ab-descarte-titulo" (click)="$event.stopPropagation()">
        <p id="ab-descarte-titulo" class="confirm-text">Descartar alterações não salvas?</p>
        <div class="confirm-actions">
          <button type="button" class="btn-cancelar-modal" (click)="confirmarDescarte = false">Continuar editando</button>
          <button type="button" class="btn-confirm-danger" (click)="confirmarCancelamento()">Descartar</button>
        </div>
      </div>
    </div>

    <div class="confirm-overlay" appAnexarAoBody *ngIf="confirmarDescarteSituacao" (keydown.escape)="confirmarDescarteSituacao = false">
      <div class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="ab-descarte-sit-titulo" (click)="$event.stopPropagation()">
        <p id="ab-descarte-sit-titulo" class="confirm-text">
          Há alterações não salvas. Descarte-as para alterar a situação do banner sem conflito.
        </p>
        <div class="confirm-actions">
          <button type="button" class="btn-cancelar-modal" (click)="confirmarDescarteSituacao = false">Continuar editando</button>
          <button type="button" class="btn-confirm-danger" (click)="descartarEPrepararSituacao()">Descartar e continuar</button>
        </div>
      </div>
    </div>

    <app-app-banner-situacao-confirm
      [aberto]="confirmarSituacao"
      [tituloBanner]="model.titulo"
      [desativar]="situacaoDestinoForm === situacaoInativo"
      [processando]="alterandoSituacao"
      idTitulo="ab-situacao-form-titulo"
      (cancelar)="cancelarSituacaoForm()"
      (confirmar)="confirmarSituacaoForm()" />
  `,
  styles: [`
    .cad-page--app-banner { max-width: 1320px; }
    .app-banner-form__layout {
      display: grid;
      grid-template-columns: minmax(0, 1.12fr) minmax(280px, 340px);
      gap: 20px 24px;
      align-items: start;
    }
    @media (max-width: 1080px) {
      .app-banner-form__layout { grid-template-columns: 1fr; }
    }
    .app-banner-form__col-config {
      min-width: 0;
      padding: 4px 4px 8px;
      border-right: 1px solid #e2e8f0;
    }
    @media (max-width: 1080px) {
      .app-banner-form__col-config { border-right: 0; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }
    }
    .app-banner-form__col-preview { min-width: 0; display: flex; justify-content: center; }
    .app-banner-form__scroll { min-width: 0; }
    .app-banner-form__scroll > form > .cad-conteudo.app-banner-form__painel {
      padding: 28px 0 16px;
      min-height: 0;
      box-sizing: border-box;
    }
    .app-banner-form__linha-25-50-25{
      display:grid;grid-template-columns:minmax(0,25fr) minmax(0,50fr) minmax(0,25fr);
      gap:4px 16px;align-items:start;margin-bottom:0;
    }
    @media (max-width:720px){.app-banner-form__linha-25-50-25{grid-template-columns:1fr;align-items:stretch}}
    .app-banner-form__linha-25-50-25 > .form-group{
      min-width:0;margin-bottom:0;display:flex;flex-direction:column;align-self:start;
    }
    .app-banner-form__linha-25-50-25 .app-banner-form__contador{margin-top:4px}
    :host ::ng-deep .app-banner-form__fld-cat app-app-banner-categoria-select.ab-cat--full{max-width:none}
    :host ::ng-deep .app-banner-form__fld-cat .ab-cat{
      font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;line-height:1.25;
    }
    .app-banner-form__bloco-40-60{
      display:grid;grid-template-columns:minmax(0,40fr) minmax(0,60fr);
      grid-template-rows:auto auto auto auto;
      column-gap:20px;row-gap:0;align-items:stretch;width:100%;min-width:0;margin-bottom:0;
    }
    @media (max-width:720px){
      .app-banner-form__bloco-40-60{grid-template-columns:1fr;grid-template-rows:auto}
      .app-banner-form__cell-dest,.app-banner-form__cell-editor,.app-banner-form__ajuda-par,
      .app-banner-form__fld-sub,.app-banner-form__fld-rota{grid-column:1;grid-row:auto}
    }
    .app-banner-form__fld-sub{grid-column:1;grid-row:1;margin-bottom:12px}
    .app-banner-form__cell-dest{
      grid-column:1;grid-row:2;display:flex;flex-direction:column;justify-content:flex-end;min-height:0;
    }
    .app-banner-form__cell-editor{
      grid-column:2;grid-row:1 / span 2;min-width:0;min-height:0;
      display:flex;flex-direction:column;
    }
    .app-banner-form__fld-destino,.app-banner-form__fld-desc{margin-bottom:0}
    .app-banner-form__fld-desc{
      flex:1;display:flex;flex-direction:column;min-height:0;height:100%;
    }
    .app-banner-form__fld-rota{grid-column:1;grid-row:4;margin-bottom:0;margin-top:12px}
    .app-banner-form__destino-ajuda.app-banner-form__ajuda-par{grid-column:1;grid-row:3}
    .app-banner-form__descricao-dica.app-banner-form__ajuda-par{grid-column:2;grid-row:3}
    .app-banner-form__ajuda-par{margin:6px 0 0;font-size:12px;line-height:1.45;color:#64748b}
    .app-banner-form__fld-url{margin-bottom:0}
    .app-banner-form__lbl-com-dica{
      display:inline-flex;align-items:center;gap:6px;margin-bottom:4px;
    }
    .app-banner-form__lbl-com-dica > span{font:inherit;font-weight:inherit;color:inherit}
    .app-banner-form__lbl-info{
      display:inline-flex;align-items:center;justify-content:center;padding:0;margin:0;border:0;background:transparent;
      color:#64748b;cursor:help;line-height:1;flex-shrink:0;
    }
    .app-banner-form__lbl-info:focus-visible{outline:2px solid var(--cad-primary,#0e7490);outline-offset:2px;border-radius:4px}
    .app-banner-form__desc-wrap{
      flex:1 1 0%;display:flex;flex-direction:column;min-height:0;min-width:0;margin-top:0;
    }
    :host ::ng-deep .app-banner-form__desc-wrap app-banner-rich-text{
      flex:1 1 0%;display:flex;flex-direction:column;min-height:0;width:100%;
    }
    :host ::ng-deep .app-banner-form__desc-wrap .banner-rich{
      flex:1 1 0%;display:flex;flex-direction:column;min-height:0;height:100%;
    }
    :host ::ng-deep .app-banner-form__desc-wrap .banner-rich__editor{
      flex:1 1 0%;min-height:2.5rem!important;max-height:none!important;overflow-y:auto;
    }
    .app-banner-form__secao-dica{margin:0 0 14px;font-size:12px;color:#64748b;line-height:1.45}
    .app-banner-form__destino-ajuda{font-size:12px;line-height:1.45;color:#64748b}
    .app-banner-form__pub-secoes{display:flex;flex-direction:column;gap:24px;width:100%;min-width:0}
    :host ::ng-deep .app-banner-form__painel .ab-pub-sec__corpo > .form-group{margin:0 0 14px}
    :host ::ng-deep .app-banner-form__painel .ab-pub-sec__corpo > .form-group:last-child{margin-bottom:0}
    :host ::ng-deep .app-banner-form__painel .ab-pub-sec__corpo > .form-grid{margin-top:0;width:100%;min-width:0}
    .app-banner-form__painel--publicacao .app-banner-form__subrotulo{
      display:block;margin:0 0 6px;font-size:12.5px;font-weight:600;color:var(--color-text-label,#334155);
    }
    .app-banner-form__destino-linha{
      grid-template-columns:minmax(0,35fr) minmax(0,65fr);gap:12px 16px;align-items:start;margin-top:0;
    }
    @media (max-width:720px){.app-banner-form__destino-linha{grid-template-columns:1fr}}
    .app-banner-form__destino-acao,.app-banner-form__destino-extra{min-width:0;margin-bottom:0}
    .app-banner-form__grid { width: 100%; min-width: 0; row-gap: 14px; }
    .app-banner-form__grid > .form-group { margin-bottom: 0; }
    .app-banner-form__ap-linha1{
      display:grid;grid-template-columns:minmax(0,60fr) minmax(0,40fr);gap:10px;
      align-items:stretch;width:100%;min-width:0;margin-bottom:0;
    }
    @media (max-width:720px){.app-banner-form__ap-linha1{grid-template-columns:1fr}}
    .app-banner-form__ap-mods,
    .app-banner-form__ap-upload{
      display:flex;flex-direction:column;min-width:0;align-self:stretch;height:100%;
    }
    :host ::ng-deep .app-banner-form__ap-mods .ab-lat--uniforme{flex:1;display:flex;flex-direction:column;min-height:0}
    :host ::ng-deep .app-banner-form__ap-mods .ab-lat__cards{flex:1;min-height:10.5rem}
    :host ::ng-deep .app-banner-form__ap-upload .ab-midia-ap{flex:1;min-height:0}
    :host ::ng-deep .app-banner-form__ap-upload .ab-midia-ap__caixa{flex:1;min-height:10.5rem}
    .app-banner-form__grid .form-group select {
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }
    .app-banner-form__bloco { padding-bottom: 4px; }
    .app-banner-form__bloco-destino { margin-top: 4px; }
    .app-banner-form__vig-linha{
      display:grid;
      grid-template-columns:minmax(0,64fr) minmax(0,20fr) minmax(0,16fr);
      column-gap:12px;align-items:end;width:100%;min-width:0;margin-bottom:0;
    }
    .app-banner-form__vig-campo{min-width:0;display:flex;flex-direction:column;gap:6px;margin-bottom:0}
    .app-banner-form__vig-label{margin:0;font-size:12px;font-weight:600;color:#334155;line-height:1.2}
    .app-banner-form__vig-hora{
      width:100%;min-width:0;min-height:var(--cad-campo-altura,38px);height:var(--cad-campo-altura,38px);
      padding:0 10px;border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:var(--cad-campo-raio,6px);
      font-size:13px;box-sizing:border-box;background:#fff;color:#0f172a;font-variant-numeric:tabular-nums;
    }
    .app-banner-form__vig-hora:disabled{background:#f1f5f9;color:#94a3b8;border-color:var(--color-border,#e2e8f0)}
    .app-banner-form__vig-data-casca{
      box-sizing:border-box;border-radius:var(--cad-campo-raio,6px);background:#fff;
      min-height:var(--cad-campo-altura,38px);
    }
    .app-banner-form__vig-data-casca--desabilitada{background:#f1f5f9}
    :host ::ng-deep .app-banner-form__vig-campo--modo .cad-segment{width:100%;min-width:0}
    :host ::ng-deep .app-banner-form__vig-data-casca app-campo-data{display:block;width:100%}
    :host ::ng-deep .app-banner-form__vig-data-casca:not(.app-banner-form__vig-data-casca--desabilitada) app-campo-data .mat-mdc-text-field-wrapper{
      background-color:#fff!important;
    }
    :host ::ng-deep .app-banner-form__vig-data-casca--desabilitada app-campo-data .mat-mdc-text-field-wrapper{
      background-color:#f1f5f9!important;
    }
    @media (max-width:720px){
      .app-banner-form__vig-linha{grid-template-columns:1fr}
    }
    .app-banner-form__opcional { font-weight: 500; color: var(--cad-muted, #64748b); font-size: 12px; }
    .app-banner-form__fim-linha {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 10px 12px;
    }
    .app-banner-form__fim-campo { flex: 1 1 14rem; min-width: 0; max-width: 20rem; }
    .app-banner-form__fim-switch { flex: 0 0 auto; align-items: center; padding-bottom: 2px; }
    :host ::ng-deep .app-banner-form__fim-campo app-campo-data-hora.campo-data--feedback .campo-data-hora__data {
      flex: 1 1 7.5rem;
      max-width: 9.5rem;
    }
    :host ::ng-deep .app-banner-form__fim-campo app-campo-data-hora.campo-data--feedback .campo-data-hora__time {
      flex: 0 0 6.75rem;
      width: 6.75rem;
      min-width: 6.75rem;
    }
    .app-banner-form__limpar-fim {
      flex: 0 0 auto;
      min-height: 2.125rem;
      margin-bottom: 2px;
    }
    .app-banner-form__secao-notif { margin-top: 16px; }
    .app-banner-form__contador{display:block;margin-top:4px;font-size:11px;color:#64748b}
    .app-banner-form__contador--alerta{color:#b45309}
    .app-banner-form__bloco-fim .app-banner-form__subrotulo{display:block;margin-bottom:8px}
    .app-banner-form__ajuda {
      margin: 8px 0 0;
      font-size: 13px;
      color: #b45309;
    }
    .cad-page--app-banner .cad-card.form-page > .actions.form-actions.cad-acoes {
      margin-top: 16px;
      padding-top: 16px;
      padding-bottom: 12px;
      position: relative;
      z-index: 2;
      background: #fff;
    }
    :host ::ng-deep .cad-wrapper .cad-card .form-group input[name="titulo"],
    :host ::ng-deep .cad-wrapper .cad-card .form-group input[name="destinoPayload"] {
      border: 1px solid var(--cad-campo-borda, #cbd5e1) !important;
      box-shadow: none !important;
    }
  `],
})
export class AppBannerFormComponent implements OnInit, OnDestroy {
  readonly permissionKey = 'APPBANNER';
  readonly situacaoInativo = APP_BANNER_SITUACAO.inativo;
  readonly situacaoDestinoDesativar = situacaoBannerDestinoDesativar();
  readonly situacaoDestinoReativar = situacaoBannerDestinoReativar();
  readonly categoriaOpcoes = CATEGORIA_OPCOES;
  readonly textoRecomendado = BANNER_TEXTO_RECOMENDADO;
  readonly estiloOpcoes = ESTILO_OPCOES;
  readonly modeloOpcoes = MODELO_TEMPLATE_OPCOES;
  readonly destinoAmpliar = APP_BANNER_TIPO_DESTINO.ampliarImagem;
  readonly formatoArte = APP_BANNER_FORMATO.arteCompleta;
  readonly formatoFoto = APP_BANNER_FORMATO.fotoPersonalizada;
  readonly formatoModelo = APP_BANNER_FORMATO.modeloPronto;
  readonly destinoLink = APP_BANNER_TIPO_DESTINO.linkExterno;
  readonly destinoRota = APP_BANNER_TIPO_DESTINO.rotaInterna;
  readonly destinoDetalhes = APP_BANNER_TIPO_DESTINO.detalhes;
  readonly subtituloArteDicaTooltip =
    'Utilizado nas notificações e nos e-mails, sem sobreposição à arte.';
  readonly arteDemonstracaoPreviaUrl = BANNER_DEMO_ASSETS.formatoThumbArte;

  aba: AbaEditor = 'conteudo';
  modoPublicacao: ModoPublicacao = 'imediata';
  inicioDataYmd = '';
  inicioHoraHm = '';
  tentouPublicar = false;
  vigenciaSemTermino = false;
  modalPublicoAberto = false;
  formatoPickerUi: number = APP_BANNER_FORMATO.modeloPronto;
  lateralModo: AppBannerLateralModo = 'icone';

  isEdit = false;
  idBanner: number | null = null;
  situacaoAtual: number | null = null;
  saving = false;
  dirty = false;
  confirmarDescarte = false;
  confirmarDescarteSituacao = false;
  confirmarSituacao = false;
  alterandoSituacao = false;
  situacaoDestinoForm: number | null = null;
  uploadSessaoGuid = crypto.randomUUID();
  sessaoObjectUrls: string[] = [];

  previewLateral: string | null = null;
  previewArte: string | null = null;
  carregandoLateral = false;
  carregandoArte = false;
  uploadingLateral = false;
  uploadingArte = false;
  temLateralPersistida = false;
  temArtePersistida = false;
  stagingLateral = false;
  stagingArte = false;
  arquivoPendenteLateral: File | null = null;
  arquivoPendenteArte: File | null = null;
  urlPreviewLocalLateral: string | null = null;
  urlPreviewLocalArte: string | null = null;
  urlServidorLateral: string | null = null;
  urlServidorArte: string | null = null;

  papeisDisponiveis: PapelVinculo[] = [];
  perfisDisponiveis: { idPerfil: number; descricao: string }[] = [];
  papeisSelecionados = new Set<number>();
  perfisSelecionados = new Set<number>();

  model: AppBannerFormModel = this.novoModelo();

  readonly pageLoad = new FormInitialLoad();

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly service: AppBannerService,
    private readonly permissions: PermissionService,
    private readonly toast: ToastService,
    private readonly sanitizer: DomSanitizer,
    private readonly papelService: PapelVinculoService,
    private readonly perfisLookup: PerfilAcessoLookupService,
  ) {}

  ngOnInit(): void {
    this.carregarOpcoesPublico();
    const duplicado = (history.state?.duplicado as AppBannerDetalhe | undefined) ?? undefined;
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'novo') {
      const id = Number(idParam);
      if (Number.isFinite(id) && id > 0) {
        this.isEdit = true;
        this.idBanner = id;
        this.pageLoad.beginEdit();
        this.pageLoad.run(
          this.service.obter(id),
          d => this.aplicarDetalhe(d),
          () => this.toast.showError('Banner não encontrado.'),
        );
        this.pageLoad.seal();
      }
    } else if (duplicado) {
      this.aplicarDetalhe(duplicado);
      this.dirty = true;
      this.toast.showSuccess('Conteúdo duplicado. Confirme as imagens antes de salvar.');
    } else {
      this.pageLoad.seal();
    }
    this.sincronizarInicioPartesFromModel();
  }

  ngOnDestroy(): void {
    this.revogarSessaoUrls();
  }

  get canEdit(): boolean {
    if (this.isEdit) return this.permissions.can(this.permissionKey, 'Alterar');
    return this.permissions.can(this.permissionKey, 'Incluir');
  }

  get isModeloPersonalizado(): boolean {
    return this.formatoPickerUi !== this.formatoArte;
  }

  /** Arte completa: apenas o rótulo do botão fica desabilitado (não compõe o carrossel). */
  get rotuloBotaoDesabilitado(): boolean {
    return !this.canEdit || !this.isModeloPersonalizado;
  }

  get inicioVigenciaDesabilitado(): boolean {
    return !this.canEdit || this.modoPublicacao === 'imediata';
  }

  get uploadLateralDesabilitado(): boolean {
    return this.lateralModo === 'icone'
      || !this.canEdit
      || this.saving
      || this.uploadingLateral;
  }

  get exibirUploadArte(): boolean {
    return !this.isModeloPersonalizado;
  }

  get previewLateralParaCard(): string | null {
    if (this.model.formato !== APP_BANNER_FORMATO.fotoPersonalizada) return null;
    return this.previewLateral;
  }

  get descricaoPreview(): SafeHtml | null {
    const html = sanitizarHtmlBanner(this.model.descricaoCompleta);
    return html ? this.sanitizer.bypassSecurityTrustHtml(html) : null;
  }

  get bannerJaPublicado(): boolean {
    if (!this.isEdit || this.situacaoAtual == null) return false;
    return this.situacaoAtual === APP_BANNER_SITUACAO.vigente
      || this.situacaoAtual === APP_BANNER_SITUACAO.inativo;
  }

  get rotuloBotaoPrincipal(): string {
    if (this.saving) return 'Salvando…';
    if (this.bannerJaPublicado) return 'Salvar alterações';
    return this.modoPublicacao === 'agendada' ? 'Agendar banner' : 'Publicar banner';
  }

  get temPublicoSegmentado(): boolean {
    return this.papeisSelecionados.size > 0 || this.perfisSelecionados.size > 0;
  }

  get resumoPublicoAlvo(): string {
    const partes: string[] = [];
    if (this.papeisSelecionados.size) {
      const nomes = this.papeisDisponiveis
        .filter(p => this.papeisSelecionados.has(p.codigoPapelVinculo!))
        .map(p => p.descricao ?? '')
        .slice(0, 3);
      const extra = this.papeisSelecionados.size - nomes.length;
      partes.push(`Papéis: ${nomes.join(', ')}${extra > 0 ? ` +${extra}` : ''}`);
    }
    if (this.perfisSelecionados.size) {
      const nomes = this.perfisDisponiveis
        .filter(p => this.perfisSelecionados.has(p.idPerfil))
        .map(p => p.descricao)
        .slice(0, 3);
      const extra = this.perfisSelecionados.size - nomes.length;
      partes.push(`Perfis: ${nomes.join(', ')}${extra > 0 ? ` +${extra}` : ''}`);
    }
    return partes.join(' · ');
  }

  get destinoOpcoesUi(): { valor: number; rotulo: string }[] {
    const opcoes: { valor: number; rotulo: string }[] = [
      { valor: APP_BANNER_TIPO_DESTINO.nenhuma, rotulo: 'Nenhuma ação' },
      { valor: APP_BANNER_TIPO_DESTINO.detalhes, rotulo: 'Exibir detalhes' },
    ];
    if (this.podeDestinoAmpliarImagem) {
      opcoes.push({ valor: APP_BANNER_TIPO_DESTINO.ampliarImagem, rotulo: 'Ampliar imagem' });
    }
    opcoes.push({ valor: APP_BANNER_TIPO_DESTINO.linkExterno, rotulo: 'Abrir um site' });
    if (this.exibirDestinoRotaLegado) {
      opcoes.push({ valor: APP_BANNER_TIPO_DESTINO.rotaInterna, rotulo: 'Rota interna (app)' });
    }
    return opcoes;
  }

  get podeDestinoAmpliarImagem(): boolean {
    if (this.model.formato === this.formatoArte) {
      return !!(this.previewArte || this.temArtePersistida);
    }
    return !!(this.previewLateral || this.temLateralPersistida);
  }

  get exibirDestinoRotaLegado(): boolean {
    return this.model.tipoDestino === this.destinoRota;
  }

  get explicacaoDestino(): string {
    return BANNER_DESTINO_AJUDA[this.model.tipoDestino] ?? '';
  }

  onDataFim(valor: string | null): void {
    this.model.dataFim = valor;
    this.marcarDirty();
  }

  definirFormatoPicker(formatoPicker: number): void {
    this.formatoPickerUi = formatoPicker;
    this.sincronizarFormatoDb();
    this.normalizarDestinoIncompativel();
    this.marcarDirty();
  }

  definirLateralModo(modo: AppBannerLateralModo): void {
    if (this.lateralModo === modo) return;
    this.lateralModo = modo;
    this.sincronizarFormatoDb();
    this.normalizarDestinoIncompativel();
    this.marcarDirty();
  }

  private sincronizarFormatoDb(): void {
    this.model.formato = formatoDbFromEditor(this.formatoPickerUi, this.lateralModo);
  }

  ajustarDestino(valor: number): void {
    this.model.tipoDestino = valor;
    if (valor !== this.destinoLink && valor !== this.destinoRota) {
      this.model.destinoPayload = '';
    }
    this.marcarDirty();
  }

  private normalizarDestinoIncompativel(): void {
    if (this.model.tipoDestino === this.destinoAmpliar && !this.podeDestinoAmpliarImagem) {
      this.model.tipoDestino = APP_BANNER_TIPO_DESTINO.nenhuma;
      this.model.destinoPayload = '';
    }
  }

  onCategoria(codigo: number): void {
    this.model.codigoCategoria = codigo;
    this.marcarDirty();
  }

  definirVigenciaSemTermino(sem: boolean): void {
    if (!this.canEdit) return;
    this.vigenciaSemTermino = sem;
    if (sem) {
      this.model.dataFim = null;
    } else if (!this.model.dataFim) {
      const fim = new Date();
      fim.setDate(fim.getDate() + 7);
      this.model.dataFim = fim.toISOString();
    }
    this.marcarDirty();
  }

  aplicarPublicoModal(ev: { papeis: number[]; perfis: number[] }): void {
    this.papeisSelecionados = new Set(ev.papeis);
    this.perfisSelecionados = new Set(ev.perfis);
    this.modalPublicoAberto = false;
    this.marcarDirty();
  }

  definirModoPublicacao(modo: ModoPublicacao): void {
    if (!this.canEdit) return;
    this.modoPublicacao = modo;
    if (modo === 'imediata') {
      this.model.dataInicio = new Date().toISOString();
    } else {
      this.aplicarInicioPartesNoModelo();
    }
    this.sincronizarInicioPartesFromModel();
    this.marcarDirty();
  }

  onInicioPartesChange(): void {
    if (this.inicioVigenciaDesabilitado) return;
    this.aplicarInicioPartesNoModelo();
    this.marcarDirty();
  }

  definirEstiloVisual(estilo: number): void {
    this.model.estiloVisual = estilo;
    this.marcarDirty();
  }

  onCorDestaque(cor: string): void {
    const v = (cor ?? '').trim();
    if (!v) {
      this.model.corDestaque = '';
    } else {
      const u = v.toUpperCase();
      this.model.corDestaque = u.startsWith('#') ? u : `#${u}`;
    }
    this.marcarDirty();
  }

  get imagemLateralOk(): boolean {
    return !!(this.previewLateral && (this.temLateralPersistida || this.arquivoPendenteLateral));
  }

  get imagemArteOk(): boolean {
    return !!(this.previewArte && (this.temArtePersistida || this.arquivoPendenteArte));
  }


  definirSegmentacao(ativa: boolean): void {
    if (!this.canEdit) return;
    this.model.segmentacaoAtiva = ativa;
    if (!ativa) {
      this.papeisSelecionados.clear();
      this.perfisSelecionados.clear();
    }
    this.marcarDirty();
  }

  papelMarcado(codigo: number): boolean {
    return this.papeisSelecionados.has(codigo);
  }

  perfilMarcado(id: number): boolean {
    return this.perfisSelecionados.has(id);
  }

  togglePapel(codigo: number, marcado: boolean): void {
    if (marcado) this.papeisSelecionados.add(codigo);
    else this.papeisSelecionados.delete(codigo);
    this.marcarDirty();
  }

  togglePerfil(id: number, marcado: boolean): void {
    if (marcado) this.perfisSelecionados.add(id);
    else this.perfisSelecionados.delete(id);
    this.marcarDirty();
  }

  onImagem(tipo: AppBannerImagemTipo, arquivo: File): void {
    if (!this.canEdit) return;
    this.revogarPreviewLocal(tipo);
    const url = URL.createObjectURL(arquivo);
    this.sessaoObjectUrls.push(url);
    if (tipo === 'lateral') {
      this.previewLateral = url;
      this.urlPreviewLocalLateral = url;
      this.arquivoPendenteLateral = arquivo;
      this.stagingLateral = true;
    } else {
      this.previewArte = url;
      this.urlPreviewLocalArte = url;
      this.arquivoPendenteArte = arquivo;
      this.stagingArte = true;
    }
    this.normalizarDestinoIncompativel();
    this.dirty = true;
  }

  onRemoverImagem(tipo: AppBannerImagemTipo): void {
    if (!this.canEdit) return;
    this.revogarPreviewLocal(tipo);
    if (tipo === 'lateral') {
      this.arquivoPendenteLateral = null;
      this.stagingLateral = false;
      if (this.temLateralPersistida && this.urlServidorLateral) {
        this.previewLateral = this.urlServidorLateral;
      } else {
        this.previewLateral = null;
        this.temLateralPersistida = false;
      }
    } else {
      this.arquivoPendenteArte = null;
      this.stagingArte = false;
      if (this.temArtePersistida && this.urlServidorArte) {
        this.previewArte = this.urlServidorArte;
      } else {
        this.previewArte = null;
        this.temArtePersistida = false;
      }
    }
    this.normalizarDestinoIncompativel();
    this.dirty = true;
  }

  submit(f: NgForm): void {
    this.tentouPublicar = true;
    this.sincronizarJsonPublico();
    const titulo = (this.model.titulo ?? '').trim();
    if (!titulo) {
      this.toast.showError('O título é obrigatório.');
      this.aba = 'conteudo';
      return;
    }
    if (this.modoPublicacao === 'agendada') {
      this.aplicarInicioPartesNoModelo();
    }
    if (this.modoPublicacao === 'agendada' && !this.model.dataInicio?.trim()) {
      this.toast.showError('Informe a data e hora de início para agendar.');
      this.aba = 'publicacao';
      return;
    }
    if (this.model.tipoDestino === this.destinoLink && !(this.model.destinoPayload ?? '').trim()) {
      this.toast.showError('Informe a URL externa.');
      this.aba = 'conteudo';
      return;
    }
    if (this.model.segmentacaoAtiva && !this.temPublicoSegmentado) {
      this.toast.showError('Selecione ao menos um papel ou perfil para segmentação.');
      this.aba = 'publicacao';
      return;
    }
    if (!this.validarImagens()) return;
    if (!this.prepararDatasPublicacao()) return;

    const body: AppBannerSalvarRequest = {
      formato: Number(this.model.formato),
      titulo,
      subtitulo: this.model.subtitulo?.trim() || null,
      rotuloAcao: this.model.rotuloAcao?.trim() || null,
      descricaoCompleta: sanitizarHtmlBanner(this.model.descricaoCompleta),
      codigoCategoria: Number(this.model.codigoCategoria),
      estiloVisual: Number(this.model.estiloVisual ?? 1),
      codigoIcone: this.model.codigoIcone?.trim() || null,
      corDestaque: this.model.corDestaque?.trim() || null,
      modeloTemplateId: this.model.modeloTemplateId?.trim() || null,
      enquadramentoImagemJson: this.model.enquadramentoImagemJson,
      dataInicio: this.model.dataInicio!,
      dataFim: this.model.dataFim || null,
      tipoDestino: Number(this.model.tipoDestino),
      destinoPayload: this.model.destinoPayload?.trim() || null,
      segmentacaoAtiva: !!this.model.segmentacaoAtiva,
      publicoAlvoPapeisJson: this.model.publicoAlvoPapeisJson ?? '[]',
      publicoAlvoPerfisJson: this.model.publicoAlvoPerfisJson ?? '[]',
      notificarPush: !!this.model.notificarPush,
      notificarEmail: !!this.model.notificarEmail,
      notificacaoTitulo: null,
      notificacaoMensagem: null,
      uploadSessaoGuid: this.temUploadPendente() ? this.uploadSessaoGuid : null,
    };

    this.saving = true;
    const done = () => {
      this.saving = false;
      this.uploadingLateral = false;
      this.uploadingArte = false;
      this.limparPendentesAposSalvar();
      this.dirty = false;
      this.tentouPublicar = false;
      this.toast.showSuccess('Banner salvo.');
      this.router.navigate(['/app-banner']);
    };
    const failSalvar = (err?: unknown) => {
      this.saving = false;
      this.uploadingLateral = false;
      this.uploadingArte = false;
      this.toast.showError(this.mensagemErroHttp(err, 'Não foi possível salvar o banner. Verifique os dados e tente novamente.'));
    };
    const failUpload = (err?: unknown) => {
      this.saving = false;
      this.uploadingLateral = false;
      this.uploadingArte = false;
      this.toast.showError(this.mensagemErroHttp(err, 'Falha ao enviar a imagem. Tente novamente.'));
    };

    const salvar$ = this.isEdit && this.idBanner
      ? this.service.atualizar(this.idBanner, body)
      : this.service.criar(body);

    let imagensEnviadas = !this.temUploadPendente();
    this.enviarImagensPendentes().pipe(
      tap(() => { imagensEnviadas = true; }),
      switchMap(() => salvar$),
    ).subscribe({
      next: done,
      error: err => (imagensEnviadas ? failSalvar(err) : failUpload(err)),
    });
  }

  private prepararDatasPublicacao(): boolean {
    if (this.modoPublicacao === 'imediata') {
      this.model.dataInicio = new Date().toISOString();
    } else {
      this.aplicarInicioPartesNoModelo();
      const inicio = normalizarInstanteUtcIso(this.model.dataInicio);
      if (!inicio) {
        this.toast.showError('Informe a data e hora de início para agendar.');
        this.aba = 'publicacao';
        return false;
      }
      this.model.dataInicio = inicio;
    }
    if (this.vigenciaSemTermino) {
      this.model.dataFim = null;
      return true;
    }
    const fim = normalizarInstanteUtcIso(this.model.dataFim);
    if (!fim) {
      this.toast.showError('Informe a data de término da vigência.');
      this.aba = 'publicacao';
      return false;
    }
    this.model.dataFim = fim;
    const iniMs = Date.parse(this.model.dataInicio);
    const fimMs = Date.parse(fim);
    if (!Number.isFinite(iniMs) || !Number.isFinite(fimMs) || fimMs <= iniMs) {
      this.toast.showError('A data de término deve ser posterior ao início da vigência.');
      this.aba = 'publicacao';
      return false;
    }
    return true;
  }

  private mensagemErroHttp(err: unknown, fallback: string): string {
    if (!(err instanceof HttpErrorResponse)) return fallback;
    const corpo = err.error;
    if (typeof corpo === 'string' && corpo.trim()) return corpo.trim();
    if (corpo && typeof corpo === 'object') {
      const msg = (corpo as { message?: string }).message;
      if (typeof msg === 'string' && msg.trim()) return msg.trim();
      const title = (corpo as { title?: string }).title;
      if (typeof title === 'string' && title.trim()) return title.trim();
    }
    if (err.status === 502 || err.status === 503) {
      return 'Serviço temporariamente indisponível. Tente novamente em instantes.';
    }
    return fallback;
  }

  cancelar(): void {
    if (this.dirty) {
      this.confirmarDescarte = true;
      return;
    }
    this.router.navigate(['/app-banner']);
  }

  confirmarCancelamento(): void {
    this.confirmarDescarte = false;
    this.router.navigate(['/app-banner']);
  }

  solicitarSituacaoNoForm(destino: number): void {
    if (!this.isEdit || !this.idBanner) return;
    if (this.dirty) {
      this.situacaoDestinoForm = destino;
      this.confirmarDescarteSituacao = true;
      return;
    }
    this.abrirConfirmacaoSituacaoForm(destino);
  }

  descartarEPrepararSituacao(): void {
    const destino = this.situacaoDestinoForm;
    const id = this.idBanner;
    this.confirmarDescarteSituacao = false;
    if (destino == null || !id) return;
    this.pageLoad.run(
      this.service.obter(id),
      d => {
        this.aplicarDetalhe(d);
        this.dirty = false;
        this.abrirConfirmacaoSituacaoForm(destino);
      },
      () => this.toast.showError('Não foi possível recarregar o banner.'),
    );
  }

  private abrirConfirmacaoSituacaoForm(destino: number): void {
    this.situacaoDestinoForm = destino;
    this.confirmarSituacao = true;
  }

  cancelarSituacaoForm(): void {
    if (this.alterandoSituacao) return;
    this.confirmarSituacao = false;
    this.situacaoDestinoForm = null;
  }

  confirmarSituacaoForm(): void {
    const id = this.idBanner;
    const destino = this.situacaoDestinoForm;
    if (!id || destino == null || this.alterandoSituacao) return;
    this.alterandoSituacao = true;
    this.service.definirSituacao(id, destino).subscribe({
      next: () => {
        this.alterandoSituacao = false;
        this.confirmarSituacao = false;
        this.situacaoDestinoForm = null;
        this.toast.showSuccess('Situação atualizada.');
        this.pageLoad.run(
          this.service.obter(id),
          d => {
            this.aplicarDetalhe(d);
            this.dirty = false;
          },
          () => this.toast.showError('Situação atualizada, mas falha ao recarregar o banner.'),
        );
      },
      error: (e: unknown) => {
        this.alterandoSituacao = false;
        this.toast.showError(this.mensagemErroHttp(e, 'Não foi possível alterar a situação.'));
      },
    });
  }

  private validarImagens(): boolean {
    if (this.model.formato === APP_BANNER_FORMATO.fotoPersonalizada && !this.imagemLateralOk) {
      this.toast.showError('Envie a foto lateral obrigatória.');
      this.aba = 'aparencia';
      return false;
    }
    if (this.model.formato === APP_BANNER_FORMATO.arteCompleta && !this.imagemArteOk) {
      this.toast.showError('Envie a arte completa obrigatória.');
      this.aba = 'aparencia';
      return false;
    }
    return true;
  }

  private aplicarDetalhe(d: AppBannerDetalhe): void {
    this.situacaoAtual = d.situacao;
    this.model = {
      ...this.novoModelo(),
      formato: d.formato,
      titulo: d.titulo,
      subtitulo: d.subtitulo ?? '',
      rotuloAcao: d.rotuloAcao ?? '',
      descricaoCompleta: d.descricaoCompleta ?? '',
      codigoCategoria: d.codigoCategoria,
      estiloVisual: d.estiloVisual,
      codigoIcone: d.codigoIcone ?? '',
      corDestaque: d.corDestaque ?? '',
      modeloTemplateId: d.modeloTemplateId ?? '',
      enquadramentoImagemJson: d.enquadramentoImagemJson ?? null,
      dataInicio: d.dataInicio,
      dataFim: d.dataFim ?? null,
      tipoDestino: d.tipoDestino,
      destinoPayload: d.destinoPayload ?? '',
      segmentacaoAtiva: d.segmentacaoAtiva,
      publicoAlvoPapeisJson: d.publicoAlvoPapeisJson ?? '[]',
      publicoAlvoPerfisJson: d.publicoAlvoPerfisJson ?? '[]',
      notificarPush: d.notificarPush,
      notificarEmail: d.notificarEmail,
      notificacaoTitulo: d.notificacaoTitulo ?? '',
      notificacaoMensagem: d.notificacaoMensagem ?? '',
    };
    this.formatoPickerUi = formatoPickerFromDb(d.formato);
    this.lateralModo = lateralModoFromFormatoDb(d.formato);
    this.carregarSelecaoPublico();
    this.vigenciaSemTermino = !this.model.dataFim;
    this.modoPublicacao = this.inferirModoPublicacao(this.model.dataInicio);
    const idImg = this.isEdit && this.idBanner ? this.idBanner : d.idBannerOrigem ?? d.idBanner;
    if (idImg && d.temImagemLateral) this.carregarPreviewPersistido(idImg, 'lateral', d.versaoConteudo);
    if (idImg && d.temArteCompleta) this.carregarPreviewPersistido(idImg, 'arte-completa', d.versaoConteudo);
    this.temLateralPersistida = d.temImagemLateral;
    this.temArtePersistida = d.temArteCompleta;
    this.sincronizarInicioPartesFromModel();
  }

  private sincronizarInicioPartesFromModel(): void {
    const partes = extrairDataHoraLocal(this.model.dataInicio);
    this.inicioDataYmd = partes.data;
    this.inicioHoraHm = partes.hora || '00:00';
  }

  private aplicarInicioPartesNoModelo(): void {
    const iso = combinarDataHoraParaApi(this.inicioDataYmd, this.inicioHoraHm);
    this.model.dataInicio = iso ?? '';
  }

  private inferirModoPublicacao(dataInicio: string): ModoPublicacao {
    const inicio = Date.parse(dataInicio);
    if (!Number.isFinite(inicio)) return 'imediata';
    return inicio > Date.now() + 60_000 ? 'agendada' : 'imediata';
  }

  private carregarPreviewPersistido(id: number, tipo: AppBannerImagemTipo, versao: number): void {
    if (tipo === 'lateral') this.carregandoLateral = true;
    else this.carregandoArte = true;
    this.service.baixarImagem(id, tipo, versao).subscribe({
      next: blob => {
        if (tipo === 'lateral') this.carregandoLateral = false;
        else this.carregandoArte = false;
        if (!blob.size) return;
        const url = URL.createObjectURL(blob);
        this.sessaoObjectUrls.push(url);
        if (tipo === 'lateral') {
          this.previewLateral = url;
          this.urlServidorLateral = url;
        } else {
          this.previewArte = url;
          this.urlServidorArte = url;
        }
      },
      error: () => {
        if (tipo === 'lateral') this.carregandoLateral = false;
        else this.carregandoArte = false;
      },
    });
  }

  private carregarOpcoesPublico(): void {
    this.papelService.getPaged(1, 200).subscribe({
      next: r => {
        this.papeisDisponiveis = (r.items ?? [])
          .filter(p => p.codigoPapelVinculo != null && !PAPEIS_EXCLUIDOS.includes(p.codigoPapelVinculo))
          .sort((a, b) => (a.descricao ?? '').localeCompare(b.descricao ?? '', 'pt-BR'));
      },
    });
    this.perfisLookup.listar().subscribe({
      next: lista => {
        this.perfisDisponiveis = [...lista].sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'));
      },
    });
  }

  private carregarSelecaoPublico(): void {
    this.papeisSelecionados = new Set(this.lerUintArray(this.model.publicoAlvoPapeisJson));
    this.perfisSelecionados = new Set(this.lerUintArray(this.model.publicoAlvoPerfisJson));
  }

  private sincronizarJsonPublico(): void {
    this.model.publicoAlvoPapeisJson = JSON.stringify([...this.papeisSelecionados].sort((a, b) => a - b));
    this.model.publicoAlvoPerfisJson = JSON.stringify([...this.perfisSelecionados].sort((a, b) => a - b));
  }

  private lerUintArray(json: string): number[] {
    try {
      const raw = JSON.parse(json) as unknown;
      if (!Array.isArray(raw)) return [];
      return raw.filter((n): n is number => typeof n === 'number' && n > 0);
    } catch {
      return [];
    }
  }

  private novoModelo(): AppBannerFormModel {
    const inicio = new Date();
    const fim = new Date(inicio.getTime());
    fim.setDate(fim.getDate() + 7);
    return {
      formato: APP_BANNER_FORMATO.modeloPronto,
      titulo: '',
      subtitulo: '',
      rotuloAcao: '',
      descricaoCompleta: '',
      codigoCategoria: 1,
      estiloVisual: 1,
      codigoIcone: '',
      corDestaque: '',
      modeloTemplateId: '',
      enquadramentoImagemJson: null as string | null,
      dataInicio: inicio.toISOString(),
      dataFim: fim.toISOString(),
      tipoDestino: APP_BANNER_TIPO_DESTINO.nenhuma,
      destinoPayload: '',
      segmentacaoAtiva: false,
      publicoAlvoPapeisJson: '[]',
      publicoAlvoPerfisJson: '[]',
      notificarPush: false,
      notificarEmail: false,
      notificacaoTitulo: '',
      notificacaoMensagem: '',
    };
  }

  marcarDirty(): void {
    this.dirty = true;
  }

  private revogarSessaoUrls(): void {
    for (const u of this.sessaoObjectUrls) URL.revokeObjectURL(u);
    this.sessaoObjectUrls = [];
    this.urlPreviewLocalLateral = null;
    this.urlPreviewLocalArte = null;
    this.urlServidorLateral = null;
    this.urlServidorArte = null;
    this.arquivoPendenteLateral = null;
    this.arquivoPendenteArte = null;
  }

  private temUploadPendente(): boolean {
    return !!(this.arquivoPendenteLateral || this.arquivoPendenteArte);
  }

  private enviarImagensPendentes(): Observable<void> {
    const ops: Observable<unknown>[] = [];
    if (this.arquivoPendenteLateral) {
      this.uploadingLateral = true;
      ops.push(this.service.uploadStaging(this.uploadSessaoGuid, 'lateral', this.arquivoPendenteLateral));
    }
    if (this.arquivoPendenteArte) {
      this.uploadingArte = true;
      ops.push(this.service.uploadStaging(this.uploadSessaoGuid, 'arte-completa', this.arquivoPendenteArte));
    }
    if (!ops.length) return of(undefined);
    return forkJoin(ops).pipe(map(() => undefined));
  }

  private revogarPreviewLocal(tipo: AppBannerImagemTipo): void {
    if (tipo === 'lateral' && this.urlPreviewLocalLateral) {
      URL.revokeObjectURL(this.urlPreviewLocalLateral);
      this.sessaoObjectUrls = this.sessaoObjectUrls.filter(u => u !== this.urlPreviewLocalLateral);
      this.urlPreviewLocalLateral = null;
    }
    if (tipo === 'arte-completa' && this.urlPreviewLocalArte) {
      URL.revokeObjectURL(this.urlPreviewLocalArte);
      this.sessaoObjectUrls = this.sessaoObjectUrls.filter(u => u !== this.urlPreviewLocalArte);
      this.urlPreviewLocalArte = null;
    }
  }

  private limparPendentesAposSalvar(): void {
    if (this.arquivoPendenteLateral) {
      this.revogarPreviewLocal('lateral');
      this.arquivoPendenteLateral = null;
      this.stagingLateral = false;
      this.temLateralPersistida = true;
    }
    if (this.arquivoPendenteArte) {
      this.revogarPreviewLocal('arte-completa');
      this.arquivoPendenteArte = null;
      this.stagingArte = false;
      this.temArtePersistida = true;
    }
    this.uploadSessaoGuid = crypto.randomUUID();
  }
}