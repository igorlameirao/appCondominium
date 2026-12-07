import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { CategoriaChamadoService } from './categoriachamado.service';
import { CategoriaChamado } from './categoriachamado.model';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-categoriachamado-form',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ListLoadingModalComponent, FormsModule],
  host: { class: 'form-page' },
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--categoria-chamado">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/categoriachamado">Categorias de chamado</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Nova' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar' : 'Nova' }} categoria de chamado</h1>
          <p class="cad-subtitulo">Cadastre categorias para classificar e ordenar chamados</p>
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
                <h2 class="cad-secao__titulo">Dados da categoria</h2>
                <p class="cad-secao__texto">Informe nome, ordem de exibição e situação</p>
              </div>
            </div>
            <div class="form-scroll cad-form-scroll">
              <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm">
                <div class="form-grid categoria-dados">
                  <div class="form-group categoria-dados__nome">
                    <label for="cat-nome">Nome <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <input
                      id="cat-nome"
                      name="nome"
                      type="text"
                      maxlength="120"
                      [(ngModel)]="model.nome"
                      [readonly]="!podeGravar"
                      required
                    />
                  </div>
                  <div class="form-group categoria-dados__ordem fg-label-nowrap">
                    <label for="cat-ordem">Ordem</label>
                    <input
                      id="cat-ordem"
                      name="ordem"
                      type="number"
                      min="0"
                      max="65535"
                      [(ngModel)]="model.ordem"
                      [readonly]="!podeGravar"
                    />
                  </div>
                  <div class="form-group categoria-dados__situacao fg-label-nowrap">
                    <label id="cat-situacao-label">Situação</label>
                    <div
                      class="cad-segment"
                      role="radiogroup"
                      aria-labelledby="cat-situacao-label"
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
      /* Refinamento visual: ~12,5% a mais que a largura homologada (40rem); o excedente vai para Nome (1fr). */
      .cad-page--categoria-chamado {
        max-width: min(45rem, 100%);
      }

      .cad-page--categoria-chamado .cad-conteudo {
        min-height: 0;
      }

      /* Proporção: Nome absorve o espaço flexível; Ordem e Situação com teto conforme o conteúdo. */
      .categoria-dados {
        grid-template-columns: minmax(0, 1fr) minmax(4.25rem, 5.5rem) minmax(9.25rem, 11.25rem);
        align-items: end;
        gap: 1rem 1.25rem;
      }

      .categoria-dados__nome {
        min-width: 0;
      }

      .categoria-dados__ordem,
      .categoria-dados__situacao {
        min-width: 0;
      }

      @media (max-width: 720px) {
        .categoria-dados {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CategoriaChamadoFormComponent implements OnInit {
  model: CategoriaChamado = { nome: '', ordem: 0, ativo: true };
  isEdit = false;
  saving = false;
  showDeleteConfirm = false;
  readonly pageLoad = new FormInitialLoad();
  readonly permissionKey = 'CATEGORIACHAMADO';
  private readonly toast = inject(ToastService);

  constructor(
    private service: CategoriaChamadoService,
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
    const id = this.route.snapshot.paramMap.get('idCategoriaChamado');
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
    const body: CategoriaChamado = {
      nome: (this.model.nome ?? '').trim(),
      ordem: Number(this.model.ordem ?? 0),
      ativo: this.model.ativo !== false,
    };
    const done = () => {
      this.saving = false;
      this.toast.showSuccess('Categoria salva com sucesso.');
      this.router.navigate(['/categoriachamado']);
    };
    const fail = () => {
      this.saving = false;
      this.toast.showError('Não foi possível salvar.');
    };
    if (this.isEdit && this.model.idCategoriaChamado) {
      this.service.update({ ...body, idCategoriaChamado: this.model.idCategoriaChamado }).subscribe({ next: done, error: fail });
    } else {
      this.service.create(body).subscribe({ next: done, error: fail });
    }
  }

  cancel(): void {
    this.router.navigate(['/categoriachamado']);
  }

  confirmDelete(): void {
    const id = this.model.idCategoriaChamado;
    if (!id) return;
    this.service.delete(id).subscribe({
      next: () => this.router.navigate(['/categoriachamado']),
      error: () => this.toast.showError('Não foi possível excluir.'),
    });
  }
}