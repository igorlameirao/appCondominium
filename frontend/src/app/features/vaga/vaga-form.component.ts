import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ListLoadingModalComponent } from '../../shared/list-loading-modal/list-loading-modal.component';
import { FormInitialLoad } from '../../shared/form-initial-load';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { VagaService } from './vaga.service';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { UnidadeService } from '../unidade/unidade.service';
import { opcaoComboboxUnidade } from '../unidade/unidade-rotulo.util';
import { VAGA_STATUS_OPCOES } from '../veiculo/veiculo.constants';
import { mensagemErroApi } from '../veiculos/veiculo-catalogo.model';

@Component({
  selector: 'app-vaga-form',
  standalone: true,
  imports: [CommonModule, RouterLink, Icone, ListLoadingModalComponent, FormsModule, ComboboxCustomizadaComponent],
  host: { class: 'form-page' },
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/vaga">Vagas</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">{{ isEdit ? 'Editar' : 'Nova' }}</span>
          </nav>
          <h1 class="cad-titulo">{{ isEdit ? 'Editar' : 'Nova' }} vaga</h1>
          <p class="cad-subtitulo">Código, unidade vinculada e status da vaga</p>
        </header>

        <section class="cad-card form-page">
          <div class="cad-conteudo" role="tabpanel">
            <div class="cad-secao">
              <app-icone class="cad-secao__icone" nome="map-pin" [tamanho]="26" />
              <div>
                <h2 class="cad-secao__titulo">Dados da vaga</h2>
              </div>
            </div>
            <div class="form-scroll cad-form-scroll">
              <form id="entityForm" novalidate (ngSubmit)="submit(f)" #f="ngForm">
                <div class="form-grid">
                  <div class="form-group fg-col-6">
                    <label for="vaga-codigo">Código <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <input id="vaga-codigo" name="codigoVaga" type="text" maxlength="40" [(ngModel)]="codigoVaga" [readonly]="!podeGravar" required />
                  </div>
                  <div class="form-group fg-col-6">
                    <label for="vaga-status">Status <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                    <select id="vaga-status" name="status" [(ngModel)]="status" [disabled]="!podeGravar" required>
                      <option *ngFor="let s of statusOpcoes" [ngValue]="s.value">{{ s.label }}</option>
                    </select>
                  </div>
                  <div class="form-group fg-col-12">
                    <label for="vaga-unidade-host">Unidade</label>
                    <app-combobox-customizada
                      id="vaga-unidade-host"
                      [options]="opcoesUnidade"
                      [(value)]="idUnidade"
                      [disabled]="!podeGravar"
                      [allowClear]="true"
                      ariaLabel="Unidade"
                    />
                  </div>
                </div>
              </form>
            </div>
          </div>
          <div class="actions form-actions cad-acoes">
            <button type="submit" class="btn-gravar" form="entityForm" [class.is-loading]="saving" [disabled]="saving || !podeGravar">Salvar</button>
            <span class="cad-acoes__espaco"></span>
            <button type="button" class="btn-cancelar" (click)="cancel()">Voltar</button>
          </div>
        </section>
      </div>
    </div>
    <app-list-loading-modal [visible]="pageLoad.loading" message="Aguarde, carregando..." [delayMs]="0" />
  `,
})
export class VagaFormComponent implements OnInit {
  codigoVaga = '';
  idUnidade: number | null = null;
  status = 1;
  isEdit = false;
  idVaga = 0;
  saving = false;
  readonly statusOpcoes = VAGA_STATUS_OPCOES;
  readonly pageLoad = new FormInitialLoad();
  readonly permissionKey = 'VAGA';
  opcoesUnidade: ComboboxOption[] = [];
  private readonly toast = inject(ToastService);

  constructor(
    private service: VagaService,
    private unidadeService: UnidadeService,
    private route: ActivatedRoute,
    private router: Router,
    private permissions: PermissionService,
  ) {}

  get podeGravar(): boolean {
    return this.isEdit
      ? this.permissions.can(this.permissionKey, 'Alterar')
      : this.permissions.can(this.permissionKey, 'Incluir');
  }

  ngOnInit(): void {
    this.pageLoad.beginEdit();
    this.unidadeService.getPaged(1, 500).subscribe(r => {
      this.opcoesUnidade = r.items
        .map(u => opcaoComboboxUnidade(u))
        .filter((o): o is { value: number; label: string } => !!o)
        .map(o => ({ value: o.value, label: o.label }));
    });
    const idParam = this.route.snapshot.paramMap.get('idVaga');
    if (idParam && idParam !== 'novo') {
      this.isEdit = true;
      this.idVaga = Number(idParam);
      this.pageLoad.run(
        this.service.getById(this.idVaga),
        v => {
          this.codigoVaga = v.codigoVaga;
          this.idUnidade = v.idUnidade ?? null;
          this.status = v.status;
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
    const body = { codigoVaga: this.codigoVaga.trim(), idUnidade: this.idUnidade, status: this.status };
    const req$ = this.isEdit ? this.service.update(this.idVaga, body) : this.service.create(body);
    req$.subscribe({
      next: () => {
        this.saving = false;
        this.toast.showSuccess(this.isEdit ? 'Alterações salvas com sucesso.' : 'Vaga gravada com sucesso.');
        this.router.navigate(['/vaga']);
      },
      error: e => {
        this.saving = false;
        this.toast.showError(mensagemErroApi(e));
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/vaga']);
  }
}