import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import {
  COMBO_DEPENDENTE_ROTULOS,
  SequenciaCarregamentoOpcoes,
} from '../../shared/combobox-customizada/combobox-dependente.util';
import { ToastService } from '../../core/services/toast.service';
import { PermissionService } from '../../core/services/permission.service';
import { GuardaEncomendaService } from './guardaencomenda.service';
import { TIPO_AUTORIZACAO } from './encomenda.constants';
import { mensagemErroHttp } from '../../core/utils/http-error-message.util';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import {
  ModoValidadeAutorizacaoPermanente,
  resolverDataValidadePermanente,
} from './autorizacao-validade.util';
import { AutorizacaoPessoaBuscaComponent } from './autorizacao-pessoa-busca.component';
import { PessoaAutorizacaoRetiradaLookup } from './guardaencomenda.model';

@Component({
  selector: 'app-guardaencomenda-autorizacao-form',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    Icone,
    FormsModule,
    ComboboxCustomizadaComponent,
    CampoDataComponent,
    AutorizacaoPessoaBuscaComponent,
  ],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/guardaencomenda/autorizacoes">Autorizações</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Nova</span>
          </nav>
          <h1 class="cad-titulo">Nova autorização</h1>
          <p class="cad-subtitulo">Pontual (uma encomenda) ou permanente (todas do morador)</p>
        </header>

        <section class="cad-card form-page">
          <form id="formAuth" novalidate (ngSubmit)="submit(f)" #f="ngForm">
            <div class="form-scroll cad-form-scroll">
              <div class="form-group">
                <label for="tipo">Tipo *</label>
                <select id="tipo" name="tipoAutorizacao" required [(ngModel)]="tipoAutorizacao" (ngModelChange)="aoTrocarTipoAutorizacao()">
                  <option [ngValue]="tipoPontual">Pontual</option>
                  <option [ngValue]="tipoPermanente">Permanente</option>
                </select>
              </div>
              <div class="form-grid ge-auth__2">
                <div class="form-group">
                  <label>Unidade *</label>
                  <app-combobox-customizada [options]="fkUnidade" [(value)]="idUnidade" (valueChange)="aoTrocarUnidade()" [required]="true" ariaLabel="Unidade" />
                </div>
                <div class="form-group">
                  <label>Morador concedente *</label>
                  <app-combobox-customizada
                    [options]="fkConcedente"
                    [(value)]="idVinculoConcedente"
                    [required]="true"
                    [optionsBlocked]="!idUnidade"
                    [optionsLoading]="carregandoConcedentes"
                    [placeholder]="COMBO_DEPENDENTE_ROTULOS.selecione"
                    ariaLabel="Concedente" />
                </div>
              </div>
              <div class="form-group" *ngIf="tipoAutorizacao === tipoPontual">
                <label>Encomenda *</label>
                <app-combobox-customizada [options]="fkEncomenda" [(value)]="idGuardaEncomenda" [required]="true" ariaLabel="Encomenda" />
              </div>
              <div class="form-group" *ngIf="tipoAutorizacao === tipoPontual">
                <label for="nomeTerceiro">Nome do autorizado *</label>
                <input id="nomeTerceiro" type="text" name="nomeTerceiro" required [(ngModel)]="nomeTerceiro" maxlength="200" />
              </div>
              <app-autorizacao-pessoa-busca
                #pessoaBusca
                *ngIf="tipoAutorizacao === tipoPermanente"
                [disabled]="saving"
                [buscarPessoas]="buscarPessoas.bind(this)"
                (selecionadaChange)="pessoaPermanente = $event" />
              <div class="form-group" *ngIf="tipoAutorizacao === tipoPermanente">
                <fieldset class="auth-validade-opcoes">
                  <legend>Validade da autorização</legend>
                  <label class="auth-validade-opcoes__item">
                    <input
                      type="radio"
                      name="modoValidadePermanente"
                      value="indefinida"
                      [(ngModel)]="modoValidadePermanente"
                      (ngModelChange)="aoMudarModoValidade($event)" />
                    Sem data de término
                  </label>
                  <label class="auth-validade-opcoes__item">
                    <input
                      type="radio"
                      name="modoValidadePermanente"
                      value="comTermino"
                      [(ngModel)]="modoValidadePermanente"
                      (ngModelChange)="aoMudarModoValidade($event)" />
                    Definir data de término
                  </label>
                </fieldset>
                <div class="auth-validade-data" *ngIf="modoValidadePermanente === 'comTermino'">
                  <label>Data de término *</label>
                  <app-campo-data
                    [(ngModel)]="dataValidade"
                    name="dataValidadeTermino"
                    [required]="true"
                    [feedbackVisual]="true" />
                </div>
              </div>
            </div>
          </form>
          <div class="actions form-actions cad-acoes">
            <button type="submit" class="btn-gravar" form="formAuth" [class.is-loading]="saving" [disabled]="saving || !podeIncluir">Salvar</button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="voltar()">Voltar</button>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .ge-auth__2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 720px) { .ge-auth__2 { grid-template-columns: 1fr; } }
    .auth-validade-opcoes { border: 0; margin: 0 0 12px; padding: 0; min-inline-size: 0; }
    .auth-validade-opcoes legend { font-weight: 600; margin-bottom: 8px; padding: 0; }
    .auth-validade-opcoes__item {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      cursor: pointer;
      font-weight: normal;
    }
    .auth-validade-data { margin-top: 4px; }
  `],
})
export class GuardaEncomendaAutorizacaoFormComponent implements OnInit {
  tipoAutorizacao: number = TIPO_AUTORIZACAO.permanente;
  readonly tipoPontual: number = TIPO_AUTORIZACAO.pontual;
  readonly tipoPermanente: number = TIPO_AUTORIZACAO.permanente;
  idUnidade?: number;
  idVinculoConcedente?: number;
  idGuardaEncomenda?: number;
  nomeTerceiro = '';
  pessoaPermanente?: PessoaAutorizacaoRetiradaLookup;
  @ViewChild('pessoaBusca') pessoaBusca?: AutorizacaoPessoaBuscaComponent;
  modoValidadePermanente: ModoValidadeAutorizacaoPermanente = 'indefinida';
  dataValidade?: string;
  fkUnidade: ComboboxOption[] = [];
  fkConcedente: ComboboxOption[] = [];
  fkEncomenda: ComboboxOption[] = [];
  carregandoConcedentes = false;
  readonly COMBO_DEPENDENTE_ROTULOS = COMBO_DEPENDENTE_ROTULOS;
  private readonly seqConcedentes = new SequenciaCarregamentoOpcoes();
  saving = false;
  private readonly toast = inject(ToastService);
  readonly permissionKey = 'GUARDAENCOMENDA';

  constructor(
    private readonly service: GuardaEncomendaService,
    private readonly router: Router,
    private readonly permissions: PermissionService,
    private readonly unidadeService: UnidadeService,
  ) {}

  get podeIncluir(): boolean { return this.permissions.can(this.permissionKey, 'Incluir'); }

  ngOnInit(): void {
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.fkUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => o != null);
    });
    this.service.listarPendentes().subscribe(p => {
      this.fkEncomenda = p.map(e => ({
        value: e.idGuardaEncomenda,
        label: `${e.codigoEncomenda} — unidade ${e.idUnidade}`,
      }));
    });
  }

  aoTrocarUnidade(): void {
    this.idVinculoConcedente = undefined;
    this.fkConcedente = [];
    if (!this.idUnidade) {
      this.seqConcedentes.cancelarPendentes();
      this.carregandoConcedentes = false;
      return;
    }
    const seq = this.seqConcedentes.proxima();
    this.carregandoConcedentes = true;
    this.service.moradoresPorUnidade(this.idUnidade).subscribe({
      next: m => {
        if (this.seqConcedentes.obsoleta(seq)) return;
        this.fkConcedente = m.map(x => ({
          value: x.idVinculo,
          label: x.nome?.trim() || `Vínculo ${x.idVinculo}`,
        }));
        this.carregandoConcedentes = false;
      },
      error: () => {
        if (this.seqConcedentes.obsoleta(seq)) return;
        this.carregandoConcedentes = false;
        this.fkConcedente = [];
        this.toast.showError('Não foi possível carregar moradores da unidade.');
      },
    });
  }

  buscarPessoas = (filter: string) => this.service.buscarPessoasAutorizacao(filter);

  aoTrocarTipoAutorizacao(): void {
    if (this.tipoAutorizacao !== this.tipoPermanente) {
      this.reiniciarValidadePermanente();
      this.pessoaPermanente = undefined;
      this.pessoaBusca?.reiniciar();
    } else {
      this.nomeTerceiro = '';
    }
  }

  aoMudarModoValidade(modo: ModoValidadeAutorizacaoPermanente): void {
    if (modo === 'indefinida') {
      this.dataValidade = undefined;
    }
  }

  private reiniciarValidadePermanente(): void {
    this.modoValidadePermanente = 'indefinida';
    this.dataValidade = undefined;
  }

  submit(f: NgForm): void {
    if (!f.valid || !this.idVinculoConcedente) {
      this.toast.showError('Preencha os campos obrigatórios.');
      return;
    }
    if (this.tipoAutorizacao === this.tipoPontual && !this.idGuardaEncomenda) {
      this.toast.showError('Selecione a encomenda para autorização pontual.');
      return;
    }
    let dataValidadeEnvio: string | undefined;
    if (this.tipoAutorizacao === this.tipoPermanente) {
      if (!this.pessoaPermanente) {
        this.toast.showError('Selecione a pessoa autorizada.');
        return;
      }
      const res = resolverDataValidadePermanente(this.modoValidadePermanente, this.dataValidade);
      if (!res.ok) {
        this.toast.showError(res.mensagem);
        return;
      }
      dataValidadeEnvio = res.dataValidade;
    }
    this.saving = true;
    this.service.criarAutorizacao({
      tipoAutorizacao: this.tipoAutorizacao,
      idVinculoConcedente: this.idVinculoConcedente,
      idGuardaEncomenda: this.tipoAutorizacao === this.tipoPontual ? this.idGuardaEncomenda : undefined,
      idPessoaTerceiro:
        this.tipoAutorizacao === this.tipoPermanente ? this.pessoaPermanente!.idPessoa : undefined,
      nomeTerceiro: this.tipoAutorizacao === this.tipoPontual ? this.nomeTerceiro.trim() : '',
      dataValidade: dataValidadeEnvio,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess('Autorização criada.');
        this.router.navigate(['/guardaencomenda', 'autorizacoes']);
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroHttp(e));
      },
    });
  }

  voltar(): void { this.router.navigate(['/guardaencomenda', 'autorizacoes']); }
}