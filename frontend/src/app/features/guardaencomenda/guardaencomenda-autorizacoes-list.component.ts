import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { GuardaEncomendaService } from './guardaencomenda.service';
import { EncomendaAutorizacaoRetirada } from './guardaencomenda.model';
import { rotuloSituacaoAutorizacao, rotuloTipoAutorizacao, SITUACAO_AUTORIZACAO } from './encomenda.constants';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-guardaencomenda-autorizacoes-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Icone, ComboboxCustomizadaComponent],
  template: `
    <div class="content-wrapper lst-wrapper">
      <div class="lst-page">
        <header class="lst-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/guardaencomenda">Encomendas</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Autorizações</span>
          </nav>
          <div class="lst-cabecalho__linha">
            <div>
              <h1 class="lst-titulo">Autorizações de retirada</h1>
              <p class="lst-subtitulo">Cadastro e revogação na portaria (somente pelo criador do registro)</p>
            </div>
            <button type="button" class="btn-novo" *ngIf="podeIncluir" (click)="goNovo()">Nova autorização</button>
          </div>
        </header>

        <section class="lst-card lst-painel">
          <div class="lst-filtros">
            <div class="lst-filtros__grade">
              <div class="form-group">
                <label>Situação</label>
                <app-combobox-customizada [options]="fkSituacao" [(value)]="filtroSituacao" ariaLabel="Situação" />
              </div>
            </div>
          </div>
          <div class="lst-tabela__scroll">
            <table class="lst-grade" *ngIf="itensFiltrados.length; else vazio">
              <thead>
                <tr>
                  <th>Terceiro</th>
                  <th>Tipo</th>
                  <th>Concedente (vínculo)</th>
                  <th>Criada em</th>
                  <th>Situação</th>
                  <th class="lst-grade__acoes">Ações</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of itensFiltrados">
                  <td>{{ item.nomeTerceiro }}</td>
                  <td>{{ rotuloTipo(item.tipoAutorizacao) }}</td>
                  <td>{{ item.idVinculoConcedente }}</td>
                  <td>{{ item.dataCriacao | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td>{{ rotuloSituacao(item.situacao) }}</td>
                  <td class="lst-grade__acoes">
                    <div class="lst-acoes" role="group">
                      <button *ngIf="podeRevogar(item)" type="button" class="lst-acao lst-acao--excluir" title="Revogar" aria-label="Revogar" (click)="revogar(item)">
                        <app-icone nome="trash" [tamanho]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <ng-template #vazio><p class="lst-vazio">Nenhuma autorização encontrada.</p></ng-template>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class GuardaEncomendaAutorizacoesListComponent implements OnInit {
  itens: EncomendaAutorizacaoRetirada[] = [];
  filtroSituacao: number | string = '';
  fkSituacao: ComboboxOption[] = [
    { value: '', label: 'Todas' },
    { value: SITUACAO_AUTORIZACAO.ativa, label: 'Ativa' },
    { value: SITUACAO_AUTORIZACAO.revogada, label: 'Revogada' },
    { value: SITUACAO_AUTORIZACAO.usada, label: 'Usada' },
  ];
  private idPessoaAtual?: number;
  readonly rotuloTipo = rotuloTipoAutorizacao;
  readonly rotuloSituacao = rotuloSituacaoAutorizacao;
  readonly permissionKey = 'GUARDAENCOMENDA';

  constructor(
    private readonly service: GuardaEncomendaService,
    private readonly router: Router,
    private readonly permissions: PermissionService,
    private readonly toast: ToastService,
    private readonly auth: AuthService,
  ) {}

  get podeIncluir(): boolean { return this.permissions.can(this.permissionKey, 'Incluir'); }

  get itensFiltrados(): EncomendaAutorizacaoRetirada[] {
    if (this.filtroSituacao === '' || this.filtroSituacao == null) return this.itens;
    return this.itens.filter(i => i.situacao === Number(this.filtroSituacao));
  }

  ngOnInit(): void {
    this.idPessoaAtual = this.auth.idPessoa;
    this.carregar();
  }

  carregar(): void {
    this.service.listarAutorizacoes().subscribe({
      next: r => this.itens = r,
      error: () => this.toast.showError('Falha ao carregar autorizações.'),
    });
  }

  podeRevogar(item: EncomendaAutorizacaoRetirada): boolean {
    if (!this.permissions.can(this.permissionKey, 'Alterar')) return false;
    if (item.situacao !== SITUACAO_AUTORIZACAO.ativa) return false;
    return item.idPessoaCriador === this.idPessoaAtual;
  }

  revogar(item: EncomendaAutorizacaoRetirada): void {
    if (!item.idAutorizacaoRetirada || !confirm('Revogar esta autorização?')) return;
    this.service.revogarAutorizacao(item.idAutorizacaoRetirada).subscribe({
      next: () => { this.toast.showSuccess('Autorização revogada.'); this.carregar(); },
      error: e => this.toast.showError(mensagemErroHttp(e)),
    });
  }

  goNovo(): void { this.router.navigate(['/guardaencomenda', 'autorizacoes', 'novo']); }
}