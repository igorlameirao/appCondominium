import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { MoradorEncomendaService } from './morador-encomenda.service';
import { MoradorAutorizacaoDetalhe } from '../guardaencomenda/guardaencomenda.model';
import {
  rotuloSituacaoAutorizacao,
  rotuloTipoAutorizacao,
  rotuloTipoEvento,
  SITUACAO_AUTORIZACAO,
  TIPO_AUTORIZACAO,
} from '../guardaencomenda/encomenda.constants';
import { autorizacaoExpiradaPorValidade } from '../guardaencomenda/autorizacao-validade.util';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';

type BadgeSituacao = 'sucesso' | 'perigo' | 'aviso' | 'neutro';

@Component({
  selector: 'app-morador-encomenda-autorizacao-detalhe',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone],
  host: { class: 'form-page form-page--wide' },
  template: `
    <div class="content-wrapper cad-wrapper" *ngIf="detalhe">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/minhas-encomendas/autorizacoes">Autorizações</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Detalhe</span>
          </nav>
          <h1 class="cad-titulo">{{ detalhe.nomeTerceiro }}</h1>
          <p class="ge-auth-det__status-cab" *ngIf="situacaoCabecalho() as sit">
            <span
              class="lst-badge ge-auth-det__status-badge"
              [class.lst-badge--sucesso]="sit.badge === 'sucesso'"
              [class.lst-badge--perigo]="sit.badge === 'perigo'"
              [class.lst-badge--aviso]="sit.badge === 'aviso'"
              [class.lst-badge--neutro]="sit.badge === 'neutro'">
              <app-icone [nome]="iconeTipoCabecalho()" [tamanho]="13" aria-hidden="true" />
              {{ rotuloTipo(detalhe.tipoAutorizacao) }} — {{ sit.rotulo }}
            </span>
          </p>
        </header>

        <section class="cad-card form-page">
          <div class="form-scroll cad-form-scroll ge-auth-det">
            <section class="cad-painel-card" aria-labelledby="ge-auth-det-dados-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-auth-det__secao-cab" id="ge-auth-det-dados-titulo">
                  <app-icone class="cad-secao__icone" nome="user-round-check" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Dados da autorização</h2>
                  </div>
                </div>
                <div class="ge-auth-det__cards" role="list">
                  <div class="ge-auth-det__info-card" role="listitem">
                    <span class="ge-auth-det__info-ico" aria-hidden="true">
                      <app-icone nome="calendar" [tamanho]="22" />
                    </span>
                    <div class="ge-auth-det__info-texto">
                      <span class="ge-auth-det__info-rotulo">Validade</span>
                      <strong class="ge-auth-det__info-valor">{{ rotuloValidade() }}</strong>
                    </div>
                  </div>
                  <div class="ge-auth-det__info-card" role="listitem">
                    <span class="ge-auth-det__info-ico" aria-hidden="true">
                      <app-icone nome="package" [tamanho]="22" />
                    </span>
                    <div class="ge-auth-det__info-texto">
                      <span class="ge-auth-det__info-rotulo">Encomendas</span>
                      <ng-container *ngIf="detalhe.tipoAutorizacao === tipoPermanente; else encPontual">
                        <strong class="ge-auth-det__info-valor">Futuras na unidade</strong>
                      </ng-container>
                      <ng-template #encPontual>
                        <strong
                          *ngIf="detalhe.encomendas?.length === 1"
                          class="ge-auth-det__info-valor">
                          {{ codigoEncomenda(detalhe.encomendas[0]) }}
                        </strong>
                        <div
                          *ngIf="(detalhe.encomendas?.length ?? 0) > 1"
                          class="ge-auth-det__enc-scroll"
                          role="list"
                          [attr.aria-label]="'Encomendas vinculadas (' + detalhe.encomendas.length + ')'">
                          <span
                            *ngFor="let e of detalhe.encomendas"
                            class="ge-auth-det__enc-item"
                            role="listitem">
                            {{ codigoEncomenda(e) }}
                          </span>
                        </div>
                        <strong *ngIf="!detalhe.encomendas?.length" class="ge-auth-det__info-valor">—</strong>
                      </ng-template>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section class="cad-painel-card" *ngIf="detalhe.historico?.length" aria-labelledby="ge-auth-det-hist-titulo">
              <div class="cad-painel-card__corpo">
                <div class="cad-secao ge-auth-det__secao-cab" id="ge-auth-det-hist-titulo">
                  <app-icone class="cad-secao__icone" nome="clock" [tamanho]="26" aria-hidden="true" />
                  <div>
                    <h2 class="cad-secao__titulo">Histórico</h2>
                  </div>
                </div>
                <ol class="ge-auth-det__timeline">
                  <li *ngFor="let h of detalhe.historico" class="ge-auth-det__timeline-item">
                    <time class="ge-auth-det__timeline-data" [attr.datetime]="h.dataHoraEvento">
                      {{ h.dataHoraEvento | date:'dd/MM/yyyy HH:mm' }}
                    </time>
                    <span
                      class="lst-badge ge-auth-det__evt-badge"
                      [class.lst-badge--sucesso]="classeBadgeEvento(h.tipoEvento) === 'sucesso'"
                      [class.lst-badge--perigo]="classeBadgeEvento(h.tipoEvento) === 'perigo'"
                      [class.lst-badge--neutro]="classeBadgeEvento(h.tipoEvento) === 'neutro'"
                      [class.ge-auth-det__evt-badge--info]="classeBadgeEvento(h.tipoEvento) === 'info'">
                      {{ rotuloEvento(h.tipoEvento) }}
                    </span>
                    <p class="ge-auth-det__timeline-detalhe">
                      <ng-container *ngIf="h.detalhe">— {{ h.detalhe }}</ng-container>
                    </p>
                  </li>
                </ol>
              </div>
            </section>
          </div>

          <div class="actions form-actions cad-acoes">
            <button *ngIf="detalhe.podeEditar" type="button" class="btn-gravar" (click)="editar()">Editar</button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="voltar()">Voltar</button>
          </div>
        </section>
      </div>
    </div>
    <p *ngIf="loading" class="lst-vazio">Carregando...</p>
  `,
})
export class MoradorEncomendaAutorizacaoDetalheComponent implements OnInit {
  detalhe?: MoradorAutorizacaoDetalhe;
  loading = false;
  readonly tipoPontual = TIPO_AUTORIZACAO.pontual;
  readonly tipoPermanente = TIPO_AUTORIZACAO.permanente;
  readonly rotuloTipo = rotuloTipoAutorizacao;
  readonly rotuloEvento = rotuloTipoEvento;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly service: MoradorEncomendaService,
    private readonly toast: ToastService,
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('idAutorizacao'));
    if (!Number.isFinite(id)) {
      void this.router.navigate(['/minhas-encomendas/autorizacoes']);
      return;
    }
    this.loading = true;
    this.service.obterAutorizacao(id).subscribe({
      next: d => {
        this.detalhe = d;
        this.loading = false;
      },
      error: e => {
        this.loading = false;
        this.toast.showError(mensagemErroHttp(e));
        void this.router.navigate(['/minhas-encomendas/autorizacoes']);
      },
    });
  }

  iconeTipoCabecalho(): string {
    return this.detalhe?.tipoAutorizacao === this.tipoPermanente ? 'repeat' : 'user-check';
  }

  situacaoCabecalho(): { rotulo: string; badge: BadgeSituacao } {
    const d = this.detalhe;
    if (!d) return { rotulo: '—', badge: 'neutro' };

    if (d.tipoAutorizacao === this.tipoPermanente) {
      if (d.situacaoAgregada === SITUACAO_AUTORIZACAO.revogada) {
        return { rotulo: 'Revogada', badge: 'perigo' };
      }
      if (
        d.situacaoAgregada === SITUACAO_AUTORIZACAO.ativa
        && autorizacaoExpiradaPorValidade(d.dataValidade)
      ) {
        return { rotulo: 'Expirada', badge: 'perigo' };
      }
      if (d.situacaoAgregada === SITUACAO_AUTORIZACAO.ativa) {
        return { rotulo: 'Ativa', badge: 'sucesso' };
      }
      return { rotulo: rotuloSituacaoAutorizacao(d.situacaoAgregada), badge: 'aviso' };
    }

    const encs = d.encomendas ?? [];
    const algumaAtiva = encs.some(e => e.situacaoAutorizacao === SITUACAO_AUTORIZACAO.ativa);
    if (algumaAtiva) {
      if (autorizacaoExpiradaPorValidade(d.dataValidade)) {
        return { rotulo: 'Expirada', badge: 'perigo' };
      }
      return { rotulo: 'Ativa', badge: 'sucesso' };
    }
    const todasRevogadas = encs.length > 0
      && encs.every(e => e.situacaoAutorizacao === SITUACAO_AUTORIZACAO.revogada);
    if (todasRevogadas) {
      return { rotulo: 'Revogada', badge: 'perigo' };
    }
    if (encs.some(e => e.situacaoAutorizacao === SITUACAO_AUTORIZACAO.usada)) {
      return { rotulo: 'Usada', badge: 'aviso' };
    }
    return { rotulo: rotuloSituacaoAutorizacao(d.situacaoAgregada), badge: 'perigo' };
  }

  rotuloValidade(): string {
    const d = this.detalhe;
    if (!d?.dataValidade?.trim()) return 'Sem data definida';
    const dt = new Date(d.dataValidade);
    if (Number.isNaN(dt.getTime())) return 'Sem data definida';
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  codigoEncomenda(e: { codigoEncomenda?: string; idGuardaEncomenda: number }): string {
    return e.codigoEncomenda || String(e.idGuardaEncomenda);
  }

  classeBadgeEvento(tipo?: string | null): 'sucesso' | 'perigo' | 'info' | 'neutro' {
    if (!tipo) return 'neutro';
    if (tipo === 'AUTORIZACAO_REVOGADA' || tipo === 'PASSAPORTE_CANCELADO' || tipo === 'PASSAPORTE_VALIDACAO_FALHA') {
      return 'perigo';
    }
    if (tipo.startsWith('PASSAPORTE')) return 'sucesso';
    if (tipo === 'AUTORIZACAO_CRIADA' || tipo === 'AUTORIZACAO_ALTERADA') return 'info';
    return 'neutro';
  }

  editar(): void {
    if (!this.detalhe) return;
    void this.router.navigate(['/minhas-encomendas/autorizacoes', this.detalhe.idAutorizacaoReferencia, 'editar']);
  }

  voltar(): void {
    void this.router.navigate(['/minhas-encomendas/autorizacoes']);
  }
}