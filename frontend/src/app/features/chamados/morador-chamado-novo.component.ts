import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { ChamadosMoradorService } from './chamados-morador.service';
import { AuthService } from '../../core/services/auth.service';
import {
  CHAMADO_IMAGEM_MAX_MB,
  CHAMADO_IMAGEM_MAX_POR_ENVIO,
  CHAMADO_VISIBILIDADE,
  rotuloVisibilidadeChamado,
} from './chamado.constants';
import { ToastService } from '../../core/services/toast.service';
import { ChamadoImagensAnexoComponent } from './chamado-imagens-anexo.component';
import { CHAMADO_FORM_LAYOUT_STYLES } from './chamado-form-layout.styles';
import {
  adicionarImagemLocal,
  arquivosDasImagensLocal,
  ChamadoImagemLocal,
  liberarImagensLocal,
  removerImagemLocal,
} from './chamado-imagens-local.util';

@Component({
  selector: 'app-morador-chamado-novo',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Icone,
    ComboboxCustomizadaComponent,
    ChamadoImagensAnexoComponent,
  ],
  host: { class: 'form-page' },
  styles: [CHAMADO_FORM_LAYOUT_STYLES],
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--chamado-form">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/meus-chamados">Meus chamados</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Novo</span>
          </nav>
          <h1 class="cad-titulo">Novo chamado</h1>
        </header>
        <section class="cad-card form-page">
          <form id="formMoradorCh" (ngSubmit)="submit(f)" #f="ngForm">
            <div class="form-group ch-form-unidade" *ngIf="opcoesVinculo.length > 1">
              <label for="mv-unidade">Unidade <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
              <app-combobox-customizada
                inputId="mv-unidade"
                [options]="opcoesVinculo"
                [(value)]="idVinculo"
                (valueChange)="carregarVis()"
                [allowClear]="false"
                [required]="true"
                ariaLabel="Unidade" />
            </div>

            <div class="form-grid ch-form-l1--morador">
              <div class="form-group">
                <label for="mv-cat">Categoria <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <app-combobox-customizada
                  inputId="mv-cat"
                  [options]="fkCategoria"
                  [(value)]="idCategoria"
                  [required]="true"
                  ariaLabel="Categoria" />
              </div>
              <div class="form-group">
                <label for="mv-vis">Visibilidade <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <app-combobox-customizada
                  inputId="mv-vis"
                  [options]="fkVisibilidade"
                  [(value)]="visibilidade"
                  [allowClear]="false"
                  [required]="true"
                  ariaLabel="Visibilidade" />
              </div>
            </div>

            <div class="form-grid ch-form-l2">
              <div class="form-group">
                <label for="mv-assunto">Assunto <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <input id="mv-assunto" name="assunto" type="text" maxlength="200" [(ngModel)]="assunto" required />
              </div>
              <div class="form-group">
                <label for="mv-local">Local do problema (opcional)</label>
                <input id="mv-local" name="local" type="text" maxlength="300" [(ngModel)]="localProblema" />
              </div>
            </div>

            <div class="form-group ch-form-descricao">
              <label for="mv-desc">Descrição <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
              <textarea id="mv-desc" name="descricao" rows="5" [(ngModel)]="descricao" required></textarea>
            </div>

            <div class="form-group ch-form-imagens">
              <app-chamado-imagens-anexo
                [imagens]="imagens"
                [disabled]="saving"
                [max]="maxImagens"
                [maxMb]="maxMbImagem"
                (arquivoSelecionado)="adicionarImagem($event)"
                (remover)="removerImagem($event)" />
            </div>

            <div class="actions form-actions cad-acoes">
              <button type="submit" class="btn-gravar" [class.is-loading]="saving" [disabled]="saving">
                Abrir chamado
              </button>
              <span class="cad-acoes__espaco"></span>
              <button type="button" class="btn-cancelar" [disabled]="saving" (click)="voltar()">Voltar</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  `,
})
export class MoradorChamadoNovoComponent implements OnInit, OnDestroy {
  readonly maxImagens = CHAMADO_IMAGEM_MAX_POR_ENVIO;
  readonly maxMbImagem = CHAMADO_IMAGEM_MAX_MB;
  opcoesVinculo: ComboboxOption[] = [];
  idVinculo?: number;
  fkCategoria: ComboboxOption[] = [];
  idCategoria?: number;
  fkVisibilidade: ComboboxOption[] = [];
  visibilidade: number = CHAMADO_VISIBILIDADE.privado;
  assunto = '';
  descricao = '';
  localProblema = '';
  imagens: ChamadoImagemLocal[] = [];
  saving = false;

  constructor(
    private morador: ChamadosMoradorService,
    private auth: AuthService,
    private router: Router,
    private toast: ToastService,
  ) {}

  ngOnInit(): void {
    this.morador.listarCategorias().subscribe({
      next: cats =>
        (this.fkCategoria = cats.map(c => ({ value: c.idCategoriaChamado, label: c.nome }))),
    });
    this.auth.listarMinhasUnidades().subscribe({
      next: u => {
        this.opcoesVinculo = u
          .filter(x => x.idVinculo != null && x.idVinculo > 0)
          .map(x => ({ value: x.idVinculo!, label: x.descricao || `Unidade ${x.idUnidade}` }));
        this.idVinculo = this.opcoesVinculo[0]?.value as number | undefined;
        this.carregarVis();
      },
    });
  }

  ngOnDestroy(): void {
    liberarImagensLocal(this.imagens);
  }

  adicionarImagem(file: File): void {
    this.imagens = adicionarImagemLocal(this.imagens, file, this.maxImagens);
  }

  removerImagem(indice: number): void {
    this.imagens = removerImagemLocal(this.imagens, indice);
  }

  carregarVis(): void {
    const id = this.idVinculo;
    if (!id) return;
    this.morador.opcoesVisibilidade(id).subscribe({
      next: op => {
        this.fkVisibilidade = [];
        if (op.podePrivado) {
          this.fkVisibilidade.push({
            value: CHAMADO_VISIBILIDADE.privado,
            label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.privado),
          });
        }
        if (op.podePublicoBloco) {
          this.fkVisibilidade.push({
            value: CHAMADO_VISIBILIDADE.publicoBloco,
            label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.publicoBloco),
          });
        }
        if (op.podePublicoCondominio) {
          this.fkVisibilidade.push({
            value: CHAMADO_VISIBILIDADE.publicoCondominio,
            label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.publicoCondominio),
          });
        }
        if (!this.fkVisibilidade.some(o => o.value === this.visibilidade)) {
          this.visibilidade = (this.fkVisibilidade[0]?.value as number) ?? CHAMADO_VISIBILIDADE.privado;
        }
      },
    });
  }

  submit(f: NgForm): void {
    if (!f.valid || !this.idVinculo || !this.idCategoria || this.visibilidade == null || this.saving) {
      this.toast.showError('Preencha os campos obrigatórios.');
      return;
    }
    this.saving = true;
    this.morador
      .abrir(
        {
          idVinculoAutor: this.idVinculo,
          idCategoriaChamado: this.idCategoria,
          assunto: this.assunto.trim(),
          descricao: this.descricao.trim(),
          localProblema: this.localProblema.trim(),
          visibilidade: this.visibilidade,
        },
        arquivosDasImagensLocal(this.imagens),
        crypto.randomUUID(),
      )
      .subscribe({
        next: r => {
          this.saving = false;
          this.toast.showSuccess(`Chamado ${r.protocolo} registrado.`);
          this.router.navigate(['/meus-chamados', r.idChamado]);
        },
        error: () => {
          this.saving = false;
          this.toast.showError('Não foi possível abrir o chamado.');
        },
      });
  }

  voltar(): void {
    this.router.navigate(['/meus-chamados']);
  }
}
