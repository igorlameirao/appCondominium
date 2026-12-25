import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { VeiculoTipoService } from './veiculotipo.service';
import { VeiculoTipo } from './veiculotipo.model';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { mensagemErroApi } from '../veiculos/veiculo-catalogo.model';

@Component({
  selector: 'app-veiculotipo-form',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ListLoadingModalComponent, FormsModule],
  host: { class: 'form-page' },
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--veiculo-tipo">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/veiculotipo">Tipo de veículo</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Novo' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar' : 'Novo' }} tipo de veículo</h1>
          <p class="cad-subtitulo">Informe o nome e a situação do tipo</p>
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
                <h2 class="cad-secao__titulo">Dados do tipo</h2>
                <p class="cad-secao__texto">Classificação global utilizada nos modelos de veículo</p>
              </div>
            </div>
            <div class="form-scroll cad-form-scroll">
              <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm">
                <div class="form-grid veiculo-tipo-dados">
                  <div class="form-group veiculo-tipo-dados__nome fg-col-12">
                    <label for="vt-nome">Nome <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <input
                      id="vt-nome"
                      name="nome"
                      type="text"
                      maxlength="50"
                      [(ngModel)]="model.nome"
                      [readonly]="!podeGravar"
                      required
                    />
                  </div>
                  <div class="form-group veiculo-tipo-dados__situacao fg-col-12 fg-label-nowrap">
                    <label id="vt-situacao-label">Situação</label>
                    <div
                      class="cad-segment"
                      role="radiogroup"
                      aria-labelledby="vt-situacao-label"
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
    <app-list-loading-modal [visible]="pageLoad.loading" message="Aguarde, carregando..." [delayMs]="0" />
  `,
  styles: [
    `
      .cad-page--veiculo-tipo {
        max-width: min(45rem, 100%);
      }
      .cad-page--veiculo-tipo .cad-conteudo {
        min-height: 0;
      }
      .veiculo-tipo-dados {
        grid-template-columns: repeat(12, minmax(0, 1fr));
        align-items: end;
        gap: 1rem 1.25rem;
      }
      .veiculo-tipo-dados__nome {
        grid-column: 1 / -1;
      }
    `,
  ],
})
export class VeiculoTipoFormComponent implements OnInit {
  model: VeiculoTipo = { nome: '', ativo: true };
  isEdit = false;
  saving = false;
  showDeleteConfirm = false;
  readonly pageLoad = new FormInitialLoad();
  readonly permissionKey = 'VEICULOTIPO';
  private readonly toast = inject(ToastService);

  constructor(
    private service: VeiculoTipoService,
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
    const id = this.route.snapshot.paramMap.get('idVeiculoTipo');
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
    this.saving = true;
    const body: VeiculoTipo = {
      nome: (this.model.nome ?? '').trim(),
      ativo: this.model.ativo !== false,
    };
    const done = () => {
      this.saving = false;
      this.toast.showSuccess('Tipo de veículo salvo com sucesso.');
      this.router.navigate(['/veiculotipo']);
    };
    const fail = (e: unknown) => {
      this.saving = false;
      this.toast.showError(mensagemErroApi(e));
    };
    if (this.isEdit && this.model.idVeiculoTipo) {
      this.service.update({ ...body, idVeiculoTipo: this.model.idVeiculoTipo }).subscribe({ next: done, error: fail });
    } else {
      this.service.create(body).subscribe({ next: done, error: fail });
    }
  }

  cancel(): void {
    this.router.navigate(['/veiculotipo']);
  }

  confirmDelete(): void {
    const id = this.model.idVeiculoTipo;
    if (!id) return;
    this.service.delete(id).subscribe({
      next: () => this.router.navigate(['/veiculotipo']),
      error: (e) => this.toast.showError(mensagemErroApi(e)),
    });
  }
}