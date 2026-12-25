import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ApiUtcDatePipe } from '../../core/pipes/api-utc-date.pipe';
import { AuditoriaService } from './auditoria.service';
import {
  AuditoriaDadoLinha,
  AuditoriaDetalhe,
  exibirIdRegistro,
  labelAcaoComCodigo,
  labelEntidadeComCodigo,
  labelModulo,
  labelOrigem,
  labelResponsavel,
  labelTipoOperacao,
  identificadorTecnicoRegistro,
  labelVinculoAtorDetalhe,
} from './auditoria.model';

@Component({
  selector: 'app-auditoria-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, DatePipe, ApiUtcDatePipe],
  styleUrl: './auditoria-detail.component.css',
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/auditoria">Auditoria</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Detalhe</span>
          </nav>
          <div class="cad-cabecalho__linha">
            <div>
              <h1 class="cad-titulo">Detalhe da auditoria</h1>
              <p class="cad-subtitulo">Histórico de operações realizadas no sistema</p>
            </div>
          </div>
        </header>

        <section class="aud-detail__erro" *ngIf="erro" role="alert">
          <p class="aud-detail__vazio">{{ erro }}</p>
        </section>

        <section class="aud-detail" *ngIf="item">
          <div class="aud-detail__faixa">
            <span
              class="aud-detail__emblema"
              [class.aud-detail__emblema--inclusao]="item.tipoOperacao === 1"
              [class.aud-detail__emblema--alteracao]="item.tipoOperacao === 2"
              [class.aud-detail__emblema--exclusao]="item.tipoOperacao === 3"
              [class.aud-detail__emblema--acao]="item.tipoOperacao === 4"
              aria-hidden="true"
            >
              <app-icone [nome]="iconeTipoOperacao(item.tipoOperacao)" [tamanho]="22" />
            </span>
            <div class="aud-detail__resumo">
              <p class="aud-detail__data">{{ item.dataHora | apiUtcDate | date:'dd/MM/yyyy HH:mm:ss' }}</p>
              <p class="aud-detail__acao-linha">{{ labelAcaoComCodigo(item.acao) }} · {{ labelTipoOperacao(item.tipoOperacao) }}</p>
            </div>
            <div class="aud-detail__badges">
              <span class="aud-detail__badge">
                <app-icone nome="layers" [tamanho]="12" />
                {{ labelModulo(item.modulo) }}
              </span>
              <span class="aud-detail__badge">
                <app-icone nome="building" [tamanho]="12" />
                {{ labelEntidadeComCodigo(item.entidade) }}
              </span>
            </div>
          </div>

          <div class="aud-detail__corpo">
            <div class="aud-detail__grupo">
              <h2 class="aud-detail__grupo-titulo">
                <app-icone nome="file-text" [tamanho]="14" />
                Registro
              </h2>
              <dl class="aud-detail__lista">
                <dt>ID do registro</dt>
                <dd>
                  {{ exibirIdRegistro(item) }}
                  <span class="cad-dica" *ngIf="identificadorTecnicoRegistro(item) as tec">({{ tec }})</span>
                </dd>
                <dt>Entidade</dt>
                <dd>{{ labelEntidadeComCodigo(item.entidade) }}</dd>
                <dt>Módulo</dt>
                <dd>{{ labelModulo(item.modulo) }}</dd>
              </dl>
            </div>

            <div class="aud-detail__grupo">
              <h2 class="aud-detail__grupo-titulo">
                <app-icone nome="user" [tamanho]="14" />
                Responsável e origem
              </h2>
              <dl class="aud-detail__lista">
                <dt>Responsável</dt>
                <dd>{{ labelResponsavel(item) }}</dd>
                <dt>Vínculo</dt>
                <dd>{{ labelVinculoAtorDetalhe(item) }}</dd>
                <dt>Origem declarada</dt>
                <dd>{{ labelOrigem(item.origem) }}</dd>
                <dt>IP</dt>
                <dd>{{ item.ip || '—' }}</dd>
              </dl>
            </div>

            <div class="aud-detail__grupo aud-detail__grupo--amplo" *ngIf="item.linhasDados?.length">
              <h2 class="aud-detail__grupo-titulo">
                <app-icone nome="clipboard-list" [tamanho]="14" />
                {{ rotuloBlocoDados(item.tipoOperacao) }}
              </h2>
              <table class="aud-detail__grade">
                <thead>
                  <tr>
                    <th scope="col">Campo</th>
                    <th scope="col" *ngIf="ehAlteracao(item)">Valor anterior</th>
                    <th scope="col">{{ ehAlteracao(item) ? 'Novo valor' : 'Valor' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let linha of item.linhasDados" [class.aud-detail__linha-secao]="ehCabecalhoSecao(linha)">
                    <ng-container *ngIf="ehCabecalhoSecao(linha); else linhaCampoValor">
                      <th scope="row" [attr.colspan]="colSpanDados(item)">{{ linha.campo }}</th>
                    </ng-container>
                    <ng-template #linhaCampoValor>
                      <td>{{ linha.campo }}</td>
                      <td *ngIf="ehAlteracao(item)">{{ linha.valorAnterior || '—' }}</td>
                      <td>{{ ehAlteracao(item) ? (linha.valorNovo || '—') : (linha.valor || '—') }}</td>
                    </ng-template>
                  </tr>
                </tbody>
              </table>
            </div>

            <p class="aud-detail__vazio aud-detail__grupo--amplo" *ngIf="!item.linhasDados?.length">
              Nenhum dado adicional registrado para esta operação.
            </p>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class AuditoriaDetailComponent implements OnInit {
  item: AuditoriaDetalhe | null = null;
  erro: string | null = null;
  readonly labelResponsavel = labelResponsavel;
  readonly labelOrigem = labelOrigem;
  readonly labelTipoOperacao = labelTipoOperacao;
  readonly labelEntidadeComCodigo = labelEntidadeComCodigo;
  readonly labelAcaoComCodigo = labelAcaoComCodigo;
  readonly labelModulo = labelModulo;
  readonly exibirIdRegistro = exibirIdRegistro;
  readonly identificadorTecnicoRegistro = identificadorTecnicoRegistro;
  readonly labelVinculoAtorDetalhe = labelVinculoAtorDetalhe;

  constructor(
    private service: AuditoriaService,
    private route: ActivatedRoute,
  ) {}

  iconeTipoOperacao(tipoOperacao: number): string {
    switch (tipoOperacao) {
      case 1: return 'file-plus-2';
      case 2: return 'pencil';
      case 3: return 'trash';
      case 4: return 'shield-check';
      default: return 'info';
    }
  }

  ehAlteracao(item: AuditoriaDetalhe): boolean {
    return item.tipoOperacao === 2;
  }

  ehCabecalhoSecao(linha: AuditoriaDadoLinha): boolean {
    return linha.campo === 'MOVIMENTAÇÃO' && !(linha.valor ?? '').trim();
  }

  colSpanDados(item: AuditoriaDetalhe): number {
    return this.ehAlteracao(item) ? 3 : 2;
  }

  rotuloBlocoDados(tipoOperacao: number): string {
    switch (tipoOperacao) {
      case 1: return 'Dados cadastrados';
      case 2: return 'Alterações realizadas';
      case 3: return 'Dados antes da exclusão';
      case 4: return 'Dados da ação';
      default: return 'Dados da operação';
    }
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('idAuditoria'));
    if (!id) {
      this.erro = 'Registro inválido.';
      return;
    }
    this.service.getById(id).subscribe({
      next: r => { this.item = r; },
      error: () => { this.erro = 'Registro não encontrado.'; },
    });
  }
}