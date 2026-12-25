import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { VeiculoFabricanteService } from './veiculofabricante.service';
import { VeiculoFabricante } from './veiculofabricante.model';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import {
  cadastroSituacaoEhAtivo,
  cadastroSituacaoEhExcluido,
  mensagemErroApi,
} from '../veiculos/veiculo-catalogo.model';

@Component({
  selector: 'app-veiculofabricante-form',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ListLoadingModalComponent, FormsModule],
  host: { class: 'form-page' },
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--veiculo-fabricante">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/veiculofabricante">Fabricante de veículo</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Novo' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar' : 'Novo' }} fabricante de veículo</h1>
          <p class="cad-subtitulo">Informe apenas a marca (sem modelo, versão ou ano)</p>
        </header>

        <section class="cad-card form-page">
          <div class="cad-abas" role="tablist" aria-label="Seções do cadastro">
            <button type="button" role="tab" class="cad-aba cad-aba--ativa" aria-selected="true">
              <app-icone nome="layers" [tamanho]="16" />
              <span>Dados</span>
            </button>
          </div>
          <div class="cad-conteudo" role="tabpanel">
            <div class="cad-secao">
              <app-icone class="cad-secao__icone" nome="layers" [tamanho]="26" />
              <div>
                <h2 class="cad-secao__titulo">Dados do fabricante</h2>
                <p class="cad-secao__texto">Ex.: Honda, Toyota, Volkswagen</p>
              </div>
            </div>
            <div class="form-scroll cad-form-scroll">
              <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm">
                <div class="form-grid veiculo-fabricante-dados">
                  <div class="form-group veiculo-fabricante-dados__nome fg-col-12">
                    <label for="vf-nome">Nome <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <input
                      id="vf-nome"
                      name="nome"
                      type="text"
                      maxlength="100"
                      [(ngModel)]="model.nome"
                      [readonly]="!podeGravar"
                      required
                    />
                  </div>
                  <div class="form-group veiculo-fabricante-dados__situacao fg-col-12 fg-label-nowrap">
                    <label id="vf-situacao-label">Situação</label>
                    <div
                      class="cad-segment"
                      role="radiogroup"
                      aria-labelledby="vf-situacao-label"
                      [class.cad-segment--desabilitado]="!podeGravar">
                      <button
                        type="button"
                        role="radio"
                        class="cad-segment__opcao"
                        [class.cad-segment__opcao--ativa]="model.ativo !== false"
                        [attr.aria-checked]="model.ativo !== false"
                        [disabled]="!podeGravar"
                        (click)="definirAtivo(true)">
                        Ativo
                      </button>
                      <button
                        type="button"
                        role="radio"
                        class="cad-segment__opcao"
                        [class.cad-segment__opcao--ativa]="model.ativo === false"
                        [attr.aria-checked]="model.ativo === false"
                        [disabled]="!podeGravar"
                        (click)="definirAtivo(false)">
                        Inativo
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
          <div class="actions form-actions cad-acoes">
            <button type="submit" class="btn-gravar" form="entityForm" [class.is-loading]="saving" [disabled]="saving || !podeGravar">Salvar</button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="cancel()">Voltar</button>
            <button type="button" class="btn-excluir" *ngIf="isEdit && podeExcluir" (click)="showDeleteConfirm = true">Excluir</button>
          </div>
        </section>
      </div>
    </div>
    <div class="confirm-overlay" *ngIf="showDeleteConfirm">
      <div class="confirm-modal">
        <p>Deseja realmente excluir este registro?</p>
        <div class="confirm-actions">
          <button type="button" class="btn-cancelar-modal" (click)="showDeleteConfirm = false">Cancelar</button>
          <button type="button" class="btn-confirm-danger" (click)="confirmDelete()">Excluir</button>
        </div>
      </div>
    </div>
    <div class="confirm-overlay" *ngIf="confirmarRestauracao">
      <div class="confirm-modal">
        <p>Já existiu um fabricante excluído com este nome{{ resumoRestauracao ? ' («' + resumoRestauracao + '»)' : '' }}. Deseja restaurá-lo?</p>
        <div class="confirm-actions">
          <button type="button" class="btn-cancelar-modal" (click)="cancelarRestauracao()" [disabled]="saving">Cancelar</button>
          <button type="button" class="btn-gravar" (click)="confirmarRestauracaoMetodo()" [disabled]="saving">Restaurar e salvar</button>
        </div>
      </div>
    </div>
    <app-list-loading-modal [visible]="pageLoad.loading" message="Aguarde, carregando..." [delayMs]="0" />
  `,
  styles: [
    `
      .cad-page--veiculo-fabricante {
        max-width: min(40rem, 100%);
      }
      .cad-page--veiculo-fabricante .cad-conteudo {
        min-height: 0;
      }
      .veiculo-fabricante-dados {
        grid-template-columns: repeat(12, minmax(0, 1fr));
        align-items: end;
        gap: 1rem 1.25rem;
      }
    `,
  ],
})
export class VeiculoFabricanteFormComponent implements OnInit {
  model: VeiculoFabricante = { nome: '', ativo: true };
  isEdit = false;
  saving = false;
  showDeleteConfirm = false;
  confirmarRestauracao = false;
  resumoRestauracao: string | null = null;
  readonly pageLoad = new FormInitialLoad();
  readonly permissionKey = 'VEICULOFABRICANTE';
  private readonly toast = inject(ToastService);

  constructor(
    private service: VeiculoFabricanteService,
    private route: ActivatedRoute,
    private router: Router,
    private permissions: PermissionService,
  ) {}

  get podeGravar(): boolean {
    return this.isEdit
      ? this.permissions.can(this.permissionKey, 'Alterar')
      : this.permissions.can(this.permissionKey, 'Incluir');
  }

  get podeExcluir(): boolean {
    return this.permissions.can(this.permissionKey, 'Excluir');
  }

  definirAtivo(ativo: boolean): void {
    if (!this.podeGravar) return;
    this.model.ativo = ativo;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('idVeiculoFabricante');
    const isNovo = this.route.snapshot.url.some(s => s.path === 'novo');
    if (isNovo) {
      this.isEdit = false;
      return;
    }
    if (id) {
      this.isEdit = true;
      this.pageLoad.beginEdit();
      this.pageLoad.run(
        this.service.getById(id),
        r => {
          this.model = { ...r };
        },
        () => this.toast.showError('Registro não encontrado.'),
      );
    }
    this.pageLoad.seal();
  }

  submit(f: NgForm): void {
    if (!f.valid) {
      this.toast.showError('Preencha os campos obrigatórios antes de gravar.');
      return;
    }
    const nome = (this.model.nome ?? '').trim();
    if (!nome) {
      this.toast.showError('Informe o nome do fabricante.');
      return;
    }
    this.saving = true;
    if (this.isEdit && this.model.idVeiculoFabricante) {
      this.service.update(this.model.idVeiculoFabricante, {
        nome,
        ativo: this.model.ativo !== false,
      }).subscribe({
        next: () => this.finalizarSucesso(),
        error: e => this.tratarErroSalvar(e),
      });
      return;
    }
    this.service.getSituacao(nome).subscribe({
      next: sit => {
        if (cadastroSituacaoEhExcluido(sit.situacao)) {
          this.resumoRestauracao = sit.resumo ?? nome;
          this.confirmarRestauracao = true;
          this.saving = false;
          return;
        }
        if (cadastroSituacaoEhAtivo(sit.situacao)) {
          this.saving = false;
          this.toast.showError('Já existe um fabricante ativo com este nome.');
          return;
        }
        this.executarCreate(false);
      },
      error: e => this.tratarErroSalvar(e),
    });
  }

  cancelarRestauracao(): void {
    if (this.saving) return;
    this.confirmarRestauracao = false;
    this.resumoRestauracao = null;
  }

  confirmarRestauracaoMetodo(): void {
    this.confirmarRestauracao = false;
    this.executarCreate(true);
  }

  private executarCreate(confirmarRestauracao: boolean): void {
    const nome = (this.model.nome ?? '').trim();
    this.saving = true;
    this.service.create({ nome, confirmarRestauracao }).subscribe({
      next: () => this.finalizarSucesso(),
      error: e => {
        const msg = mensagemErroApi(e);
        if (!confirmarRestauracao && /restaura/i.test(msg)) {
          this.resumoRestauracao = nome;
          this.confirmarRestauracao = true;
          this.saving = false;
          return;
        }
        this.tratarErroSalvar(e);
      },
    });
  }

  private finalizarSucesso(): void {
    this.saving = false;
    this.toast.showSuccess('Fabricante salvo com sucesso.');
    this.router.navigate(['/veiculofabricante']);
  }

  private tratarErroSalvar(e: unknown): void {
    this.saving = false;
    this.toast.showError(mensagemErroApi(e));
  }

  cancel(): void {
    this.router.navigate(['/veiculofabricante']);
  }

  confirmDelete(): void {
    const id = this.model.idVeiculoFabricante;
    if (!id) return;
    this.service.delete(id).subscribe({
      next: () => this.router.navigate(['/veiculofabricante']),
      error: e => this.toast.showError(mensagemErroApi(e)),
    });
  }
}