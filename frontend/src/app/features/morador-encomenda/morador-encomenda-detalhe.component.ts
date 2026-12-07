import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { MoradorEncomendaService } from './morador-encomenda.service';
import {
  EncomendaAutorizacaoRetirada,
  GuardaEncomendaDetalhe,
  GuardaEncomendaResumo,
  PassaporteRetiradaConsultaMorador,
  PessoaAutorizacaoRetiradaLookup,
} from '../guardaencomenda/guardaencomenda.model';
import { autorizacaoExpiradaPorValidade } from '../guardaencomenda/autorizacao-validade.util';
import {
  ModoValidadeAutorizacaoPermanente,
  resolverDataValidadePermanente,
} from '../guardaencomenda/autorizacao-validade.util';
import {
  rotuloSituacaoEncomenda,
  rotuloTipoAutorizacao,
  SITUACAO_ENCOMENDA,
  SITUACAO_AUTORIZACAO,
  TIPO_AUTORIZACAO,
} from '../guardaencomenda/encomenda.constants';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/services/auth.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { LocalService } from '../local/local.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import { catchError, forkJoin, map, of, Subscription, switchMap } from 'rxjs';
import { MoradorEncomendaPassaporteDialogComponent } from './morador-encomenda-passaporte-dialog.component';
import { baixarBlob, gerarQrDataUrl, montarImagemPassaporte } from '../../shared/passaporte-qr.util';

@Component({
  selector: 'app-morador-encomenda-detalhe',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    Icone,
    FormsModule,
    ComboboxCustomizadaComponent,
    CampoDataComponent,
    MoradorEncomendaPassaporteDialogComponent,
  ],
  host: { class: 'form-page form-page--wide' },
  template: `
    <div class="content-wrapper cad-wrapper" *ngIf="model">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/minhas-encomendas">Minhas encomendas</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ model.codigoEncomenda || model.idGuardaEncomenda }}</span>
          </nav>
          <h1 class="cad-titulo">Detalhe da encomenda</h1>
          <p class="cad-subtitulo">Confira os dados e autorize a retirada</p>
        </header>

        <section class="cad-card form-page">
          <form id="formMorDetAuth" novalidate (ngSubmit)="submit(f)" #f="ngForm">
            <div class="form-scroll cad-form-scroll ge-mor-det">
              <section class="cad-painel-card" aria-labelledby="ge-mor-dados-titulo">
                <div class="cad-painel-card__corpo">
                  <div class="ge-mor-det__dados-grid ge-mor-det__dados-grid--com-pass">
                    <div class="ge-mor-det__dados-col">
                      <div class="cad-secao ge-mor-det__secao-cab" id="ge-mor-dados-titulo">
                        <app-icone class="cad-secao__icone" nome="package" [tamanho]="26" aria-hidden="true" />
                        <div>
                          <h2 class="cad-secao__titulo">Dados da encomenda</h2>
                        </div>
                      </div>
                      <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados1" role="list">
                        <div class="ge-mor-det__campo" role="listitem">
                          <span class="ge-mor-det__rotulo">Código</span>
                          <span class="ge-mor-det__valor">{{ model.codigoEncomenda || model.idGuardaEncomenda }}</span>
                        </div>
                        <div class="ge-mor-det__campo" role="listitem">
                          <span class="ge-mor-det__rotulo">Situação</span>
                          <span class="ge-mor-det__valor ge-mor-det__valor--badge">
                            <span
                              class="lst-badge"
                              [class.lst-badge--aviso]="model.situacao === pendente"
                              [class.lst-badge--sucesso]="model.situacao === retirado">{{ rotuloSituacao(model.situacao) }}</span>
                          </span>
                        </div>
                      </div>
                      <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados2" role="list">
                        <div class="ge-mor-det__campo" role="listitem">
                          <span class="ge-mor-det__rotulo">Recebida em</span>
                          <span class="ge-mor-det__valor">{{ model.dataHoraEntrada | date:'dd/MM/yyyy HH:mm' }}</span>
                        </div>
                        <div class="ge-mor-det__campo ge-mor-det__campo--transportadora" role="listitem">
                          <span class="ge-mor-det__rotulo">Transportadora</span>
                          <span class="ge-mor-det__valor">{{ model.transportadora || '—' }}</span>
                        </div>
                      </div>
                      <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--dados3" role="list">
                        <div class="ge-mor-det__campo ge-mor-det__campo--rastreio" role="listitem">
                          <span class="ge-mor-det__rotulo">Rastreio</span>
                          <span class="ge-mor-det__valor">{{ model.codigoRastreio || '—' }}</span>
                        </div>
                        <div class="ge-mor-det__campo ge-mor-det__campo--local" role="listitem">
                          <span class="ge-mor-det__rotulo">Local de armazenamento</span>
                          <span class="ge-mor-det__valor">{{ rotuloLocal }}</span>
                        </div>
                      </div>
                      <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ge-mor-det__faixa--retirada" role="list" *ngIf="model.situacao === retirado">
                        <div class="ge-mor-det__campo" role="listitem" *ngIf="model.dataHoraRetirada">
                          <span class="ge-mor-det__rotulo">Retirada em</span>
                          <span class="ge-mor-det__valor">{{ model.dataHoraRetirada | date:'dd/MM/yyyy HH:mm' }}</span>
                        </div>
                      </div>
                    </div>

                    <aside
                      class="ge-mor-det__pass"
                      [class.ge-mor-det__pass--carregando]="passaporteCarregando"
                      [class.ge-mor-det__pass--vazio]="passaporteSemAtivo"
                      aria-labelledby="ge-mor-pass-titulo"
                    >
                      <ng-container *ngIf="passaporteCarregando">
                        <div class="ge-mor-det__pass-cab">
                          <span class="ge-mor-det__pass-ico" aria-hidden="true"><app-icone nome="qr-code" [tamanho]="20" /></span>
                          <h3 id="ge-mor-pass-titulo" class="ge-mor-det__pass-titulo">Passaporte Digital</h3>
                          <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--badge" aria-hidden="true"></span>
                        </div>
                        <div
                          class="ge-mor-det__pass-corpo ge-mor-det__pass-corpo--load"
                          role="status"
                          aria-live="polite"
                          aria-label="Carregando passaporte digital"
                        >
                          <div class="ge-mor-det__pass-qr-col">
                            <div class="ge-mor-det__pass-qr">
                              <span class="ge-mor-det__pass-spinner ge-mor-det__pass-spinner--sm"></span>
                            </div>
                            <p class="ge-mor-det__pass-qr-hint">Carregando…</p>
                          </div>
                          <div class="ge-mor-det__pass-detalhes">
                            <div class="ge-mor-det__pass-meta">
                              <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--rotulo" aria-hidden="true"></span>
                              <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" aria-hidden="true"></span>
                              <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--rotulo" aria-hidden="true"></span>
                              <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor ge-mor-det__pass-sk--md" aria-hidden="true"></span>
                            </div>
                            <div class="ge-mor-det__pass-codigo" aria-hidden="true">
                              <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--rotulo"></span>
                              <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--codigo"></span>
                            </div>
                          </div>
                        </div>
                        <div class="ge-mor-det__pass-acoes ge-mor-det__pass-acoes--phantom" aria-hidden="true">
                          <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--btn"></span>
                          <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--btn ge-mor-det__pass-sk--btn-prim"></span>
                        </div>
                      </ng-container>

                      <ng-container *ngIf="passaporteAtivo && !passaporteCarregando">
                        <div class="ge-mor-det__pass-cab">
                          <span class="ge-mor-det__pass-ico" aria-hidden="true"><app-icone nome="qr-code" [tamanho]="20" /></span>
                          <h3 id="ge-mor-pass-titulo-loaded" class="ge-mor-det__pass-titulo">Passaporte Digital</h3>
                          <span class="lst-badge lst-badge--sucesso ge-mor-det__pass-badge" *ngIf="passaporteBadgeValido">
                            <app-icone nome="check" [tamanho]="12" />
                            Válido
                          </span>
                        </div>
                        <div class="ge-mor-det__pass-corpo" *ngIf="passaporteAtivo.credencial">
                          <div class="ge-mor-det__pass-qr-col">
                            <div class="ge-mor-det__pass-qr" aria-hidden="true" *ngIf="!qrPassaporteUrl">
                              <span class="ge-mor-det__pass-spinner ge-mor-det__pass-spinner--sm"></span>
                            </div>
                            <img
                              *ngIf="qrPassaporteUrl"
                              class="ge-mor-det__pass-qr-img"
                              [src]="qrPassaporteUrl"
                              width="112"
                              height="112"
                              alt="QR Code do passaporte"
                            />
                          </div>
                          <div class="ge-mor-det__pass-detalhes">
                            <div class="ge-mor-det__pass-meta">
                              <div class="ge-mor-det__pass-meta-linha">
                                <span class="ge-mor-det__pass-meta-rotulo">Autorizado(a)</span>
                                <strong class="ge-mor-det__pass-meta-valor">{{ nomePassaporteExibicao }}</strong>
                              </div>
                              <div class="ge-mor-det__pass-meta-linha">
                                <span class="ge-mor-det__pass-meta-rotulo">Válido até</span>
                                <strong class="ge-mor-det__pass-meta-valor">
                                  {{ passaporteAtivo.dataValidade | date:'dd/MM/yyyy' }} às {{ passaporteAtivo.dataValidade | date:'HH:mm' }}
                                </strong>
                              </div>
                            </div>
                            <div class="ge-mor-det__pass-codigo">
                              <span class="ge-mor-det__pass-codigo-rotulo">Código manual</span>
                              <div class="ge-mor-det__pass-codigo-linha">
                                <strong>{{ passaporteAtivo.credencial }}</strong>
                                <button
                                  type="button"
                                  class="ge-mor-det__pass-copiar"
                                  title="Copiar código"
                                  aria-label="Copiar código do passaporte"
                                  (click)="copiarCodigoPassaporte()"
                                >
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                    <rect width="14" height="14" x="8" y="8" rx="2"/>
                                    <path d="M4 16c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2h8c1.1 0 2 .9 2 2"/>
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                        <p class="ge-mor-det__pass-sem-cred" *ngIf="passaporteSemCredencial" role="status">
                          Credencial indisponível para exibição.
                        </p>
                        <div class="ge-mor-det__pass-acoes" *ngIf="passaporteAtivo.credencial">
                          <button type="button" class="btn-secondary btn-sm" (click)="abrirModalPassaporte()">
                            <app-icone nome="eye" [tamanho]="14" />
                            Visualizar
                          </button>
                          <button type="button" class="btn-gravar btn-sm" (click)="compartilharPassaporte()">
                            Compartilhar
                          </button>
                        </div>
                      </ng-container>

                      <ng-container *ngIf="passaporteSemAtivo">
                        <div class="ge-mor-det__pass-cab">
                          <span class="ge-mor-det__pass-ico" aria-hidden="true"><app-icone nome="qr-code" [tamanho]="20" /></span>
                          <h3 id="ge-mor-pass-titulo-vazio" class="ge-mor-det__pass-titulo">Passaporte Digital</h3>
                          <span class="lst-badge ge-mor-det__pass-badge ge-mor-det__pass-badge--neutro">Não emitido</span>
                        </div>
                        <div class="ge-mor-det__pass-corpo">
                          <div class="ge-mor-det__pass-qr-col">
                            <div class="ge-mor-det__pass-qr ge-mor-det__pass-qr--placeholder" aria-hidden="true">
                              <app-icone nome="qr-code" [tamanho]="36" />
                            </div>
                          </div>
                          <div class="ge-mor-det__pass-detalhes">
                            <div class="ge-mor-det__pass-meta">
                              <div class="ge-mor-det__pass-meta-linha">
                                <span class="ge-mor-det__pass-meta-rotulo">Autorizado(a)</span>
                                <strong class="ge-mor-det__pass-meta-valor ge-mor-det__pass-meta-valor--vazio">—</strong>
                              </div>
                              <div class="ge-mor-det__pass-meta-linha">
                                <span class="ge-mor-det__pass-meta-rotulo">Válido até</span>
                                <strong class="ge-mor-det__pass-meta-valor ge-mor-det__pass-meta-valor--vazio">—</strong>
                              </div>
                            </div>
                            <div class="ge-mor-det__pass-codigo">
                              <span class="ge-mor-det__pass-codigo-rotulo">Código manual</span>
                              <div class="ge-mor-det__pass-codigo-linha ge-mor-det__pass-codigo-linha--vazio">
                                <strong>—</strong>
                              </div>
                            </div>
                          </div>
                        </div>
                        <p class="ge-mor-det__pass-vazio-msg" role="status">
                          Nenhum Passaporte Digital emitido para esta encomenda
                        </p>
                      </ng-container>
                    </aside>
                  </div>
                  <p *ngIf="textoAutorizacaoVigente" class="ge-mor-det__vigente" role="status">
                    <app-icone nome="info" [tamanho]="16" aria-hidden="true" />
                    Autorização pontual vigente: {{ textoAutorizacaoVigente }}
                  </p>
                </div>
              </section>

              <section
                *ngIf="model.situacao === pendente"
                class="cad-painel-card ge-mor-det__auth"
                aria-labelledby="ge-mor-auth-titulo">
                <button
                  type="button"
                  class="cad-secao cad-secao--com-acao ge-mor-det__auth-toggle"
                  id="ge-mor-auth-titulo"
                  (click)="alternarAuthExpandida()"
                  [attr.aria-expanded]="authExpandida"
                  aria-controls="ge-mor-auth-corpo">
                  <span class="cad-secao__inicio">
                    <app-icone class="cad-secao__icone" nome="user-round-check" [tamanho]="26" aria-hidden="true" />
                    <div>
                      <h2 class="cad-secao__titulo">Autorizar retirada</h2>
                      <p *ngIf="!authExpandida" class="cad-secao__texto">Clique para abrir o formulário</p>
                    </div>
                  </span>
                  <span class="cad-secao__acao ge-mor-det__auth-toggle__seta" aria-hidden="true">
                    <app-icone
                      [nome]="authExpandida ? 'chevron-up' : 'chevron-down'"
                      [tamanho]="16" />
                  </span>
                </button>
                <div class="cad-painel-card__corpo" id="ge-mor-auth-corpo" *ngIf="authExpandida">
                  <div class="ge-mor-det__tipos" role="radiogroup" aria-label="Tipo de autorização">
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

                  <div class="form-group" *ngIf="fkVinculo.length > 1 && tipoAutorizacao === tipoPermanente">
                    <label>Unidade / vínculo *</label>
                    <app-combobox-customizada
                      [options]="fkVinculo"
                      [(value)]="idVinculoConcedente"
                      [required]="true"
                      [disabled]="saving"
                      ariaLabel="Vínculo concedente" />
                  </div>

                  <ng-container *ngIf="tipoAutorizacao === tipoPontual">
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
                                [disabled]="saving" />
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
                              <span class="lst-badge lst-badge--aviso">Pendente</span>
                            </label>
                          </li>
                        </ul>
                      </div>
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
                        [disabled]="saving" />
                    </div>

                    <p class="ge-mor-det__info-pontual" role="note">
                      <app-icone nome="info" [tamanho]="16" aria-hidden="true" />
                      <span><strong>Autorização pontual</strong> — O autorizado poderá retirar as encomendas selecionadas na portaria.</span>
                    </p>
                  </ng-container>

                  <ng-container *ngIf="tipoAutorizacao === tipoPermanente">
                    <div class="form-group">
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
                    <input type="hidden" name="modoValidadePermanente" [(ngModel)]="modoValidadePermanente" />
                    <section class="ge-mor-det__validade" aria-labelledby="ge-mor-validade-titulo">
                      <div class="ge-mor-det__validade-cabecalho">
                        <span class="ge-mor-det__validade-icone" aria-hidden="true">
                          <app-icone nome="calendar" [tamanho]="18" />
                        </span>
                        <div class="ge-mor-det__validade-titulos">
                          <h3 class="ge-mor-det__validade-titulo" id="ge-mor-validade-titulo">Validade da autorização</h3>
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
            <button
              *ngIf="model.situacao === pendente && authExpandida"
              type="submit"
              class="btn-gravar"
              form="formMorDetAuth"
              [class.is-loading]="saving"
              [disabled]="saving">
              Salvar autorização
            </button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="voltar()" [disabled]="saving">Voltar</button>
          </div>
        </section>
      </div>
    </div>

    <app-morador-encomenda-passaporte-dialog
      [aberto]="passaporteDialogAberto"
      [encomendas]="[]"
      [idPassaporteVisualizar]="passaporteVisualizarId"
      (fechar)="fecharPassaporteDialog()"
    />
  `,
  styles: [`
    .lst-badge--aviso { background: #fef3c7; color: #92400e; }
    .ge-mor-det { display: flex; flex-direction: column; gap: 16px; }
    .ge-mor-det__rotulo--form { font-size: 13px; color: #334155; margin-top: 16px; }
    .ge-mor-det__vigente {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 16px 0 0;
      padding: 10px 12px;
      font-size: 13px;
      font-weight: 600;
      color: var(--cad-primary, #2563eb);
      background: var(--cad-primary-soft, #eaf2ff);
      border: 1px solid #bfdbfe;
      border-radius: 6px;
    }
    .ge-mor-det__secao-cab { margin-bottom: 16px; }
    .ge-mor-det__tipos {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .ge-mor-det__tipo {
      flex: 1 1 220px;
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin: 0;
      padding: 12px 14px;
      text-align: left;
      border: 2px solid #e2e8f0;
      border-radius: 8px;
      background: #fff;
      cursor: pointer;
    }
    .ge-mor-det__tipo--ativo {
      border-color: var(--cad-primary, #2563eb);
      background: #f8fbff;
    }
    .ge-mor-det__tipo:disabled { opacity: 0.65; cursor: not-allowed; }
    .ge-mor-det__tipo-marca {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border: 2px solid #cbd5e1;
      border-radius: 50%;
      color: #fff;
      background: #fff;
    }
    .ge-mor-det__tipo--ativo .ge-mor-det__tipo-marca {
      border-color: var(--cad-primary, #2563eb);
      background: var(--cad-primary, #2563eb);
    }
    .ge-mor-det__tipo-texto {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .ge-mor-det__tipo-texto strong { font-size: 14px; color: #0f172a; }
    .ge-mor-det__tipo-texto small { font-size: 12px; color: #64748b; line-height: 1.35; font-weight: normal; }
    .ge-mor-det__hint {
      display: block;
      margin: 4px 0 0;
      font-size: 12.5px;
      color: #64748b;
    }
    .ge-mor-det__hint--vazio { margin-top: 10px; }
    .ge-mor-det__selecao-progresso { margin: 10px 0 0; }
    .ge-mor-det__selecao-progresso-cab {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 6px;
    }
    .ge-mor-det__selecao-progresso-titulo {
      font-size: 13px;
      font-weight: 600;
      color: #334155;
    }
    .ge-mor-det__selecao-progresso-fracao {
      font-size: 13px;
      font-weight: 700;
      color: var(--cad-primary, #0d6efd);
      font-variant-numeric: tabular-nums;
    }
    .ge-mor-det__selecao-progresso-trilha {
      width: 100%;
      height: 6px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
    }
    .ge-mor-det__selecao-progresso-preenchimento {
      height: 100%;
      min-width: 0;
      border-radius: inherit;
      background: var(--cad-primary, #0d6efd);
      transition: width 0.2s ease;
    }
    .ge-mor-det__selecao-progresso-hint {
      margin: 6px 0 0;
      font-size: 12px;
      color: #64748b;
    }
    .ge-mor-det__info-pontual {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 16px 0 0;
      padding: 10px 12px;
      font-size: 13px;
      color: #1e40af;
      background: var(--cad-primary-soft, #eaf2ff);
      border: 1px solid #bfdbfe;
      border-radius: 6px;
    }
    .ge-mor-det__selecao-encomendas {
      border: 0;
      margin: 0;
      padding: 0;
      min-inline-size: 0;
    }
    .ge-mor-det__pessoa-consulta { margin: 8px 0 0; font-size: 12.5px; }
    .ge-mor-det__pessoa-consulta a { color: var(--cad-primary, #2563eb); font-weight: 600; text-decoration: none; }
    .ge-mor-det__pessoa-consulta a:hover { text-decoration: underline; }
    @media (max-width: 640px) {
      .ge-mor-det__tipo { flex: 1 1 100%; }
    }
  `],
})
export class MoradorEncomendaDetalheComponent implements OnInit {
  model?: GuardaEncomendaDetalhe;
  autorizacoesPontuais: EncomendaAutorizacaoRetirada[] = [];
  pendentes: GuardaEncomendaResumo[] = [];
  rotuloLocal = '—';
  tipoAutorizacao: number = TIPO_AUTORIZACAO.pontual;
  readonly tipoPontual = TIPO_AUTORIZACAO.pontual;
  readonly tipoPermanente = TIPO_AUTORIZACAO.permanente;
  readonly pendente = SITUACAO_ENCOMENDA.pendente;
  readonly retirado = SITUACAO_ENCOMENDA.retirado;
  readonly rotuloSituacao = rotuloSituacaoEncomenda;
  readonly rotuloTipo = rotuloTipoAutorizacao;
  idVinculoConcedente?: number;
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
  idsEncomendasSelecionadas = new Set<number>();
  locaisPorEncomenda = new Map<number, string>();
  authExpandida = false;
  saving = false;
  passaporteCarregando = false;
  passaporteAtivo: PassaporteRetiradaConsultaMorador | null = null;
  passaporteSemCredencial = false;
  qrPassaporteUrl = '';
  passaporteDialogAberto = false;
  passaporteVisualizarId: number | null = null;

  private readonly pessoasAutorizacaoPorId = new Map<number, PessoaAutorizacaoRetiradaLookup>();
  private buscaPessoaAutSub?: Subscription;
  private buscaPessoaAutSeq = 0;

  private id = 0;
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly service: MoradorEncomendaService,
    private readonly localService: LocalService,
  ) {}

  get textoAutorizacaoVigente(): string {
    if (!this.autorizacoesPontuais.length) return '';
    return this.autorizacoesPontuais
      .map(a => `${a.nomeTerceiro} (${this.rotuloTipo(a.tipoAutorizacao)})`)
      .join('; ');
  }

  get passaporteSemAtivo(): boolean {
    return !this.passaporteCarregando && !this.passaporteAtivo;
  }

  get nomePassaporteExibicao(): string {
    return (this.passaporteAtivo?.nomeTerceiroExibicao ?? '').trim() || '—';
  }

  get passaporteBadgeValido(): boolean {
    return !!this.passaporteAtivo?.credencial && !this.passaporteExpirado;
  }

  private get passaporteExpirado(): boolean {
    if (!this.passaporteAtivo?.dataValidade) return true;
    return new Date(this.passaporteAtivo.dataValidade).getTime() <= Date.now();
  }

  get pendentesElegiveis(): GuardaEncomendaResumo[] {
    const vinculo = this.idVinculoConcedente ?? this.model?.idVinculoDestinatario;
    if (vinculo == null) return [];
    return this.pendentes.filter(e => e.idVinculoDestinatario === vinculo);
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

  ngOnInit(): void {
    const raw = this.route.snapshot.paramMap.get('idGuardaEncomenda');
    this.id = Number(raw);
    if (!Number.isFinite(this.id) || this.id <= 0) {
      void this.router.navigate(['/minhas-encomendas']);
      return;
    }
    this.carregarVinculos();
    this.service.obter(this.id).subscribe({
      next: m => {
        this.model = m;
        this.idVinculoConcedente = m.idVinculoDestinatario;
        this.idsEncomendasSelecionadas = new Set([this.id]);
        this.carregarLocal();
        this.carregarAutorizacoes();
        this.carregarPendentes();
        this.carregarPassaportePainel();
      },
      error: e => {
        this.toast.showError(mensagemErroHttp(e));
        void this.router.navigate(['/minhas-encomendas']);
      },
    });
  }

  buscarPessoas = (filter: string) => this.service.buscarPessoasAutorizacao(filter);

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

  alternarAuthExpandida(): void {
    this.authExpandida = !this.authExpandida;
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
      if (!this.idsEncomendasSelecionadas.has(this.id)) {
        this.idsEncomendasSelecionadas.add(this.id);
      }
    } else {
      this.nomeTerceiro = '';
      this.idsEncomendasSelecionadas.clear();
    }
  }

  get mensagemValidadeInfo(): string {
    return this.modoValidadePermanente === 'indefinida'
      ? 'A autorização permanecerá ativa até ser revogada.'
      : 'A autorização permanecerá ativa até a data de término ou até ser revogada.';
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
    if (elegiveis.has(this.id)) {
      this.idsEncomendasSelecionadas.add(this.id);
    }
  }

  alternarEncomenda(idGuardaEncomenda: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.idsEncomendasSelecionadas.add(idGuardaEncomenda);
    } else {
      this.idsEncomendasSelecionadas.delete(idGuardaEncomenda);
    }
  }

  submit(f: NgForm): void {
    if (this.model?.situacao !== this.pendente) return;
    if (!f.valid || !this.idVinculoConcedente) {
      this.toast.showError('Preencha os campos obrigatórios.');
      return;
    }

    if (this.tipoAutorizacao === this.tipoPontual) {
      this.salvarPontual(f);
    } else {
      this.salvarPermanente(f);
    }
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
        this.nomeTerceiro = '';
        this.carregarAutorizacoes();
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
        this.reiniciarValidadePermanente();
        this.reiniciarPessoaPermanente();
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  private reiniciarValidadePermanente(): void {
    this.modoValidadePermanente = 'indefinida';
    this.dataValidade = undefined;
  }

  private carregarVinculos(): void {
    this.auth.listarMinhasUnidades().subscribe(unidades => {
      this.fkVinculo = unidades
        .filter(u => u.idVinculo != null && u.idVinculo > 0)
        .map(u => ({ value: u.idVinculo!, label: u.descricao }));
      if (this.fkVinculo.length === 1 && !this.idVinculoConcedente) {
        this.idVinculoConcedente = Number(this.fkVinculo[0].value);
      }
    });
  }

  private carregarPendentes(): void {
    this.service.listar(this.pendente).subscribe({
      next: lista => {
        this.pendentes = lista;
        this.aoTrocarVinculoPontual();
        this.resolverLocaisPendentes();
      },
    });
  }

  private carregarLocal(): void {
    if (!this.model?.idLocal) {
      this.rotuloLocal = '—';
      this.locaisPorEncomenda.set(this.id, '—');
      this.resolverLocaisPendentes();
      return;
    }
    this.localService.getById(this.model.idLocal).subscribe({
      next: l => {
        this.rotuloLocal = String(l.descricao ?? this.model!.idLocal);
        this.locaisPorEncomenda.set(this.id, this.rotuloLocal);
        this.resolverLocaisPendentes();
      },
      error: () => {
        this.rotuloLocal = '—';
        this.locaisPorEncomenda.set(this.id, '—');
        this.resolverLocaisPendentes();
      },
    });
  }

  private resolverLocaisPendentes(): void {
    const alvo = this.pendentes.filter(e => e.idGuardaEncomenda !== this.id);
    if (!alvo.length) return;

    const rotuloPorIdLocal = new Map<number, string>();
    for (const e of this.pendentes) {
      if (e.idGuardaEncomenda === this.id) {
        this.locaisPorEncomenda.set(this.id, this.rotuloLocal);
      }
    }

    const reqs = alvo.map(e =>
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

  private carregarAutorizacoes(): void {
    this.service.listarAutorizacoes().subscribe({
      next: lista => {
        this.autorizacoesPontuais = lista.filter(a =>
          a.tipoAutorizacao === TIPO_AUTORIZACAO.pontual
          && a.idGuardaEncomenda === this.id
          && a.situacao === SITUACAO_AUTORIZACAO.ativa
          && !autorizacaoExpiradaPorValidade(a.dataValidade));
      },
    });
  }

  private carregarPassaportePainel(): void {
    if (!this.model) return;
    this.passaporteCarregando = true;
    this.passaporteAtivo = null;
    this.passaporteSemCredencial = false;
    this.qrPassaporteUrl = '';

    const obs =
      this.model.idPassaporteRetiradaAtivo != null && this.model.idPassaporteRetiradaAtivo > 0
        ? this.service.consultarPassaporte(this.model.idPassaporteRetiradaAtivo)
        : this.service.consultarPassaportePorEncomenda(this.model.idGuardaEncomenda);

    obs.pipe(
      catchError(err => {
        if (this.erroIndicaAusenciaPassaporte(err)) return of(null);
        this.toast.showError(mensagemErroHttp(err));
        return of(null);
      }),
    ).subscribe(r => {
      this.passaporteCarregando = false;
      if (r) void this.apresentarPassaportePainel(r);
    });
  }

  private erroIndicaAusenciaPassaporte(erro: unknown): boolean {
    const status = (erro as { status?: number })?.status;
    if (status === 404) return true;
    const msg = mensagemErroHttp(erro, '').toLowerCase();
    return msg.includes('passaporte ativo associado') || msg.includes('não há passaporte');
  }

  private async apresentarPassaportePainel(r: PassaporteRetiradaConsultaMorador): Promise<void> {
    this.passaporteAtivo = r;
    this.passaporteSemCredencial = !r.credencial;
    if (r.credencial) {
      this.qrPassaporteUrl = await gerarQrDataUrl(r.credencial);
    }
  }

  async copiarCodigoPassaporte(): Promise<void> {
    const texto = this.passaporteAtivo?.credencial ?? '';
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      this.toast.showSuccess('Código copiado.');
    } catch {
      this.toast.showError('Não foi possível copiar o código.');
    }
  }

  abrirModalPassaporte(): void {
    const id = this.passaporteAtivo?.idPassaporteRetirada ?? this.model?.idPassaporteRetiradaAtivo;
    if (!id) return;
    this.passaporteVisualizarId = id;
    this.passaporteDialogAberto = true;
  }

  fecharPassaporteDialog(): void {
    this.passaporteDialogAberto = false;
    this.passaporteVisualizarId = null;
  }

  async compartilharPassaporte(): Promise<void> {
    if (!this.passaporteAtivo?.credencial) return;
    const nome = this.passaporteAtivo.nomeTerceiroExibicao ?? '';
    const validadeTexto = new Date(this.passaporteAtivo.dataValidade).toLocaleString('pt-BR');
    const codigos = (this.passaporteAtivo.encomendas ?? []).map(
      e => e.codigoEncomenda || String(e.idGuardaEncomenda),
    );
    const texto =
      `Passaporte Digital ${this.passaporteAtivo.credencial}\n` +
      `Autorizado: ${nome}\n` +
      `Válido até ${validadeTexto}\n` +
      `Encomendas: ${codigos.join(', ')}`;

    try {
      const blob = await montarImagemPassaporte({
        credencial: this.passaporteAtivo.credencial,
        nomeAutorizado: nome,
        validadeTexto,
        encomendas: codigos.length ? codigos : [this.model?.codigoEncomenda || String(this.model?.idGuardaEncomenda)],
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

  voltar(): void {
    void this.router.navigate(['/minhas-encomendas']);
  }
}