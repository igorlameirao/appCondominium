import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Icone } from '../../shared/icone';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { ChamadosService } from './chamados.service';
import { CategoriaChamadoService } from '../categoriachamado/categoriachamado.service';
import { buscarItensSolicitanteChamado } from './chamado-solicitante-busca.util';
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
  selector: 'app-chamado-novo',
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
  template: `
    <div class="content-wrapper cad-wrapper">
      <div class="cad-page cad-page--chamado-form">
        <header class="cad-cabecalho">
          <nav class="cad-breadcrumb" aria-label="Navegação estrutural">
            <a routerLink="/inicio"><app-icone nome="home" [tamanho]="14" /> Início</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <a routerLink="/chamado">Chamados</a>
            <app-icone class="cad-breadcrumb__sep" nome="chevron-right" [tamanho]="14" />
            <span aria-current="page">Novo</span>
          </nav>
          <h1 class="cad-titulo">Novo chamado</h1>
          <p class="cad-subtitulo">Registre uma solicitação de um morador ou da administração do condomínio.</p>
        </header>
        <section class="cad-card form-page">
          <form id="formChamadoNovo" (ngSubmit)="submit(f)" #f="ngForm">
            <div class="form-grid ch-form-l1--admin">
              <div class="form-group ch-novo__solicitante">
                <label for="ch-vinculo">Solicitante <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <app-combobox-customizada
                  inputId="ch-vinculo"
                  [(value)]="idVinculoAutor"
                  (valueChange)="aoMudarVinculo()"
                  [options]="fkSolicitantes"
                  [remoteTotalCount]="solicitanteBuscaTotalCount"
                  (searchChange)="aoPesquisarSolicitante($event)"
                  [displayLabel]="rotuloSolicitanteSelecionado"
                  [remoteSearch]="true"
                  [remoteLoading]="solicitanteBuscaCarregando"
                  [remoteSearchError]="solicitanteBuscaErro"
                  [minSearchLength]="3"
                  placeholder="Pesquise por nome"
                  loadingMessage="Pesquisando solicitantes..."
                  searchErrorMessage="Não foi possível buscar solicitantes. Tente novamente."
                  emptyMessage="Nenhum solicitante encontrado para esta pesquisa."
                  minLengthMessage="Digite pelo menos 3 caracteres para pesquisar."
                  ariaLabel="Solicitante"
                  [required]="true" />
              </div>
              <div class="form-group">
                <label for="ch-categoria">Categoria <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <app-combobox-customizada
                  inputId="ch-categoria"
                  [options]="fkCategoria"
                  [(value)]="idCategoria"
                  ariaLabel="Categoria"
                  [required]="true" />
              </div>
              <div class="form-group">
                <label for="ch-vis">Visibilidade <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <select id="ch-vis" name="visibilidade" [(ngModel)]="visibilidade" required>
                  <option *ngFor="let o of fkVisibilidade" [ngValue]="o.value">{{ o.label }}</option>
                </select>
              </div>
            </div>
            <div class="form-grid ch-form-l2">
              <div class="form-group">
                <label for="ch-assunto">Assunto <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
                <input id="ch-assunto" name="assunto" type="text" maxlength="200" [(ngModel)]="assunto" required />
              </div>
              <div class="form-group">
                <label for="ch-local">Local do problema (opcional)</label>
                <input id="ch-local" name="local" type="text" maxlength="300" [(ngModel)]="localProblema" />
              </div>
            </div>
            <div class="form-group ch-form-descricao">
              <label for="ch-desc">Descrição <span class="cad-obrigatorio" aria-hidden="true">*</span></label>
              <textarea id="ch-desc" name="descricao" rows="5" [(ngModel)]="descricao" required></textarea>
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
              <button type="submit" class="btn-gravar" [class.is-loading]="saving" [disabled]="saving">Abrir chamado</button>
              <span class="cad-acoes__espaco"></span>
              <button type="button" class="btn-cancelar" [disabled]="saving" (click)="voltar()">Voltar</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  `,
  styles: [
    CHAMADO_FORM_LAYOUT_STYLES,
    `
      :host ::ng-deep .ch-novo__solicitante .combo-item {
        white-space: pre-line;
        text-align: left;
        line-height: 1.35;
        padding-top: 8px;
        padding-bottom: 8px;
        font-size: 12px;
        font-weight: 400;
        color: #64748b;
      }

      :host ::ng-deep .ch-novo__solicitante .combo-item::first-line {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
      }
    `,
  ],
})
export class ChamadoNovoComponent implements OnInit, OnDestroy {
  readonly maxImagens = CHAMADO_IMAGEM_MAX_POR_ENVIO;
  readonly maxMbImagem = CHAMADO_IMAGEM_MAX_MB;

  idVinculoAutor?: number;
  idCategoria?: number;
  visibilidade: number = CHAMADO_VISIBILIDADE.privado;
  assunto = '';
  descricao = '';
  localProblema = '';
  imagens: ChamadoImagemLocal[] = [];
  saving = false;
  fkCategoria: ComboboxOption[] = [];
  fkVisibilidade: ComboboxOption[] = [
    { value: CHAMADO_VISIBILIDADE.privado, label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.privado) },
    { value: CHAMADO_VISIBILIDADE.publicoCondominio, label: rotuloVisibilidadeChamado(CHAMADO_VISIBILIDADE.publicoCondominio) },
  ];
  rotuloSolicitanteSelecionado = '';
  fkSolicitantes: ComboboxOption[] = [];
  solicitanteBuscaTotalCount: number | null = null;
  solicitanteBuscaCarregando = false;
  solicitanteBuscaErro = false;
  private rotulosPorVinculo = new Map<string, string>();
  private solicitanteBuscaSeq = 0;
  private solicitanteBuscaSub?: Subscription;

  constructor(
    private chamados: ChamadosService,
    private categorias: CategoriaChamadoService,
    private router: Router,
    private toast: ToastService,
  ) {}

  aoPesquisarSolicitante(termo: string): void {
    const f = termo.trim();
    this.solicitanteBuscaSub?.unsubscribe();
    if (f.length < 3) {
      this.solicitanteBuscaSeq++;
      this.solicitanteBuscaCarregando = false;
      this.solicitanteBuscaErro = false;
      this.fkSolicitantes = [];
      this.solicitanteBuscaTotalCount = null;
      return;
    }
    const seq = ++this.solicitanteBuscaSeq;
    this.solicitanteBuscaCarregando = true;
    this.solicitanteBuscaErro = false;
    this.fkSolicitantes = [];
    this.solicitanteBuscaTotalCount = null;
    this.solicitanteBuscaSub = buscarItensSolicitanteChamado(this.chamados, f).subscribe({
      next: resultado => {
        if (seq !== this.solicitanteBuscaSeq) return;
        this.solicitanteBuscaCarregando = false;
        this.solicitanteBuscaErro = false;
        for (const item of resultado.items) {
          const nome = item.label.split('\n')[0]?.trim() || item.label;
          this.rotulosPorVinculo.set(item.id, nome);
        }
        this.fkSolicitantes = resultado.items.map(item => {
          const id = item.id.trim();
          const value = /^\d+$/.test(id) ? Number(id) : id;
          return { value, label: item.label };
        });
        this.solicitanteBuscaTotalCount = resultado.totalCount;
        if (this.idVinculoAutor != null) {
          this.rotuloSolicitanteSelecionado =
            this.rotulosPorVinculo.get(String(this.idVinculoAutor)) ?? this.rotuloSolicitanteSelecionado;
        }
      },
      error: () => {
        if (seq !== this.solicitanteBuscaSeq) return;
        this.solicitanteBuscaCarregando = false;
        this.solicitanteBuscaErro = true;
        this.fkSolicitantes = [];
        this.solicitanteBuscaTotalCount = null;
      },
    });
  }

  ngOnInit(): void {
    this.categorias.getPaged(1, 100, undefined, true).subscribe({
      next: r =>
        (this.fkCategoria = (r.items ?? []).map(c => ({
          value: c.idCategoriaChamado!,
          label: c.nome ?? String(c.idCategoriaChamado),
        }))),
    });
  }

  ngOnDestroy(): void {
    this.solicitanteBuscaSeq++;
    this.solicitanteBuscaSub?.unsubscribe();
    liberarImagensLocal(this.imagens);
  }

  aoMudarVinculo(): void {
    const id = this.idVinculoAutor;
    if (!id) {
      this.rotuloSolicitanteSelecionado = '';
      return;
    }
    this.rotuloSolicitanteSelecionado = this.rotulosPorVinculo.get(String(id)) ?? this.rotuloSolicitanteSelecionado;
    this.chamados.opcoesVisibilidadeAdmin(id).subscribe({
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

  adicionarImagem(file: File): void {
    this.imagens = adicionarImagemLocal(this.imagens, file, this.maxImagens);
  }

  removerImagem(i: number): void {
    this.imagens = removerImagemLocal(this.imagens, i);
  }

  submit(f: NgForm): void {
    if (!f.valid || !this.idVinculoAutor || !this.idCategoria) {
      this.toast.showError('Preencha os campos obrigatórios.');
      return;
    }
    this.saving = true;
    const chave = crypto.randomUUID();
    const arquivos = arquivosDasImagensLocal(this.imagens);
    this.chamados
      .abrirAdmin(
        {
          idVinculoAutor: this.idVinculoAutor,
          idCategoriaChamado: this.idCategoria,
          assunto: this.assunto.trim(),
          descricao: this.descricao.trim(),
          localProblema: this.localProblema.trim(),
          visibilidade: this.visibilidade,
        },
        arquivos,
        chave,
      )
      .subscribe({
        next: r => {
          this.saving = false;
          this.toast.showSuccess(`Chamado ${r.protocolo} aberto.`);
          this.router.navigate(['/chamado', r.idChamado]);
        },
        error: () => {
          this.saving = false;
          this.toast.showError('Não foi possível abrir o chamado.');
        },
      });
  }

  voltar(): void {
    this.router.navigate(['/chamado']);
  }
}