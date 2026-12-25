import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { VeiculoModeloService } from './veiculomodelo.service';
import { VeiculoModelo } from './veiculomodelo.model';
import { VeiculoFabricanteService } from '../veiculofabricante/veiculofabricante.service';
import { VeiculoTipoService } from '../veiculotipo/veiculotipo.service';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import {
  cadastroSituacaoEhAtivo,
  cadastroSituacaoEhExcluido,
  mensagemErroApi,
} from '../veiculos/veiculo-catalogo.model';

@Component({
  selector: 'app-veiculomodelo-form',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ListLoadingModalComponent, FormsModule, ComboboxCustomizadaComponent],
  host: { class: 'form-page' },
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--veiculo-modelo">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/veiculomodelo">Modelo de veículo</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Novo' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar' : 'Novo' }} modelo de veículo</h1>
          <p class="cad-subtitulo">Informe modelo, fabricante e tipo (sem versão, motorização ou ano)</p>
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
                <h2 class="cad-secao__titulo">Dados do modelo</h2>
                <p class="cad-secao__texto">Ex.: Civic, Corolla, Gol</p>
              </div>
            </div>
            <div class="form-scroll cad-form-scroll">
              <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm">
                <div class="form-grid veiculo-modelo-dados">
                  <div class="form-group veiculo-modelo-dados__fabricante fg-col-6">
                    <label for="vm-fabricante-host">Fabricante <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <app-combobox-customizada
                      id="vm-fabricante-host"
                      [options]="opcoesFabricante"
                      [(value)]="model.idVeiculoFabricante"
                      [disabled]="!podeGravar"
                      [required]="true"
                      ariaLabel="Fabricante"
                      placeholder="Selecione…"
                    />
                  </div>
                  <div class="form-group veiculo-modelo-dados__tipo fg-col-6">
                    <label for="vm-tipo-host">Tipo <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <app-combobox-customizada
                      id="vm-tipo-host"
                      [options]="opcoesTipo"
                      [(value)]="model.idVeiculoTipo"
                      [disabled]="!podeGravar"
                      [required]="true"
                      ariaLabel="Tipo de veículo"
                      placeholder="Selecione…"
                    />
                  </div>
                  <div class="form-group veiculo-modelo-dados__nome fg-col-12">
                    <label for="vm-nome">Nome <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <input
                      id="vm-nome"
                      name="nome"
                      type="text"
                      maxlength="100"
                      [(ngModel)]="model.nome"
                      [readonly]="!podeGravar"
                      required
                    />
                  </div>
                  <div class="form-group veiculo-modelo-dados__situacao fg-col-12 fg-label-nowrap">
                    <label id="vm-situacao-label">Situação</label>
                    <div
                      class="cad-segment"
                      role="radiogroup"
                      aria-labelledby="vm-situacao-label"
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
        <p>Já existiu um modelo excluído com este nome para o fabricante{{ resumoRestauracao ? ' («' + resumoRestauracao + '»)' : '' }}. Deseja restaurá-lo?</p>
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
      .cad-page--veiculo-modelo {
        max-width: min(48rem, 100%);
      }
      .cad-page--veiculo-modelo .cad-conteudo {
        min-height: 0;
      }
      .veiculo-modelo-dados {
        grid-template-columns: repeat(12, minmax(0, 1fr));
        align-items: end;
        gap: 1rem 1.25rem;
      }
      @media (max-width: 720px) {
        .veiculo-modelo-dados__fabricante,
        .veiculo-modelo-dados__tipo,
        .veiculo-modelo-dados__nome {
          grid-column: 1 / -1;
        }
      }
    `,
  ],
})
export class VeiculoModeloFormComponent implements OnInit {
  model: VeiculoModelo = { ativo: true };
  isEdit = false;
  saving = false;
  showDeleteConfirm = false;
  confirmarRestauracao = false;
  resumoRestauracao: string | null = null;
  opcoesFabricante: ComboboxOption[] = [];
  opcoesTipo: ComboboxOption[] = [];
  readonly pageLoad = new FormInitialLoad();
  readonly permissionKey = 'VEICULOMODELO';
  private readonly toast = inject(ToastService);

  constructor(
    private service: VeiculoModeloService,
    private fabricanteService: VeiculoFabricanteService,
    private tipoService: VeiculoTipoService,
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
    this.carregarCombos();
    const id = this.route.snapshot.paramMap.get('idVeiculoModelo');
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

  private carregarCombos(): void {
    this.fabricanteService.listarAtivos().subscribe({
      next: lista => {
        this.opcoesFabricante = (lista ?? []).map(f => ({
          value: f.idVeiculoFabricante!,
          label: f.nome ?? '',
        }));
      },
      error: () => this.toast.showError('Não foi possível carregar fabricantes.'),
    });
    this.tipoService.listarAtivos().subscribe({
      next: lista => {
        this.opcoesTipo = (lista ?? []).map(t => ({
          value: t.idVeiculoTipo!,
          label: t.nome ?? '',
        }));
      },
      error: () => this.toast.showError('Não foi possível carregar tipos de veículo.'),
    });
  }

  submit(f: NgForm): void {
    if (!f.valid) {
      this.toast.showError('Preencha os campos obrigatórios antes de gravar.');
      return;
    }
    const nome = (this.model.nome ?? '').trim();
    const idFabricante = Number(this.model.idVeiculoFabricante ?? 0);
    const idTipo = Number(this.model.idVeiculoTipo ?? 0);
    if (!nome || !idFabricante || !idTipo) {
      this.toast.showError('Informe fabricante, tipo e nome do modelo.');
      return;
    }
    this.saving = true;
    if (this.isEdit && this.model.idVeiculoModelo) {
      this.service
        .update(this.model.idVeiculoModelo, {
          nome,
          idVeiculoFabricante: idFabricante,
          idVeiculoTipo: idTipo,
          ativo: this.model.ativo !== false,
        })
        .subscribe({
          next: () => this.finalizarSucesso(),
          error: e => this.tratarErroSalvar(e),
        });
      return;
    }
    this.service.getSituacao(nome, idFabricante).subscribe({
      next: sit => {
        if (cadastroSituacaoEhExcluido(sit.situacao)) {
          this.resumoRestauracao = sit.resumo ?? nome;
          this.confirmarRestauracao = true;
          this.saving = false;
          return;
        }
        if (cadastroSituacaoEhAtivo(sit.situacao)) {
          this.saving = false;
          this.toast.showError('Já existe um modelo ativo com este nome para o fabricante.');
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
    const idFabricante = Number(this.model.idVeiculoFabricante ?? 0);
    const idTipo = Number(this.model.idVeiculoTipo ?? 0);
    this.saving = true;
    this.service
      .create({
        nome,
        idVeiculoFabricante: idFabricante,
        idVeiculoTipo: idTipo,
        confirmarRestauracao,
      })
      .subscribe({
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
    this.toast.showSuccess('Modelo salvo com sucesso.');
    this.router.navigate(['/veiculomodelo']);
  }

  private tratarErroSalvar(e: unknown): void {
    this.saving = false;
    this.toast.showError(mensagemErroApi(e));
  }

  cancel(): void {
    this.router.navigate(['/veiculomodelo']);
  }

  confirmDelete(): void {
    const id = this.model.idVeiculoModelo;
    if (!id) return;
    this.service.delete(id).subscribe({
      next: () => this.router.navigate(['/veiculomodelo']),
      error: e => this.toast.showError(mensagemErroApi(e)),
    });
  }
}