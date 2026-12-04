import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ComboboxCustomizadaComponent, ComboboxOption } from '../../shared/combobox-customizada/combobox-customizada.component';
import { CampoDataComponent } from '../../shared/campo-data/campo-data.component';
import { Icone } from '../../shared/icone';
import { ToastService } from '../../core/services/toast.service';
import { ColaboradorCtpsArquivo, ColaboradorItem, PessoaContextoApiService } from './pessoa-contexto.service';

export interface DadosProfissionaisModel {
  dataAdmissao?: string;
  dataDesligamento?: string;
  ctps?: string;
  idFuncaoColaborador?: number | null;
  ctpsArquivoBase64?: string;
  ctpsNomeArquivo?: string;
}

export interface CtpsArquivoPendente {
  localId: string;
  nomeArquivo: string;
  base64: string;
  contentType?: string;
}

@Component({
  selector: 'app-pessoa-colaborador-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, ComboboxCustomizadaComponent, CampoDataComponent, Icone],
  template: `
    <div class="cad-secao">
      <app-icone class="cad-secao__icone" nome="briefcase" [tamanho]="26" />
      <div>
        <h2 class="cad-secao__titulo">Dados profissionais</h2>
        <p class="cad-secao__texto" *ngIf="exibirTipoTravado; else textoProfissionalPadrao">
          Tipo neste contexto: {{ tipoRotulo }}. Informe admissão, CTPS, função e documentação.
        </p>
        <ng-template #textoProfissionalPadrao>
          <p class="cad-secao__texto">Admissão, carteira de trabalho, função e arquivos digitais da CTPS.</p>
        </ng-template>
      </div>
    </div>

    <div class="form-grid pessoa-colaborador-dados">
      <div class="form-group pessoa-colaborador-dados__admissao">
        <label for="colabDataAdmissao">Data de admissão *</label>
        <app-campo-data
          id="colabDataAdmissao"
          [(ngModel)]="model.dataAdmissao"
          name="dataAdmissao"
          [feedbackVisual]="true"
          [required]="obrigatorio"
          [disabled]="desabilitado" />
      </div>
      <div class="form-group pessoa-colaborador-dados__desligamento">
        <label for="colabDataDesligamento">Data de desligamento</label>
        <app-campo-data
          id="colabDataDesligamento"
          [(ngModel)]="model.dataDesligamento"
          name="dataDesligamento"
          [feedbackVisual]="true"
          [disabled]="desabilitado" />
        <span class="pessoa-vinculo-ocupante__campo-rodape">Opcional</span>
      </div>
      <div class="form-group pessoa-colaborador-dados__funcao">
        <label for="colabFuncao">Função *</label>
        <app-combobox-customizada
          inputId="colabFuncao"
          name="idFuncaoColaborador"
          [options]="funcoes"
          [(value)]="model.idFuncaoColaborador"
          [required]="obrigatorio"
          [disabled]="desabilitado" />
      </div>
      <div class="form-group pessoa-colaborador-dados__ctps">
        <label for="colabCtps">Número da CTPS *</label>
        <input
          id="colabCtps"
          type="text"
          name="ctps"
          [(ngModel)]="model.ctps"
          maxlength="20"
          [required]="obrigatorio"
          [readonly]="desabilitado" />
      </div>
      <div class="form-group pessoa-colaborador-dados__arquivo">
        <label for="colabArquivoCtps">Anexar CTPS {{ arquivoObrigatorio ? '*' : '' }}</label>
        <div class="pessoa-colaborador-dados__upload">
          <input
            id="colabArquivoCtps"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            (change)="aoSelecionarArquivo($event)"
            [disabled]="desabilitado || enviandoArquivo" />
          <p class="pessoa-colaborador-dados__arquivo-hint">PDF, JPEG ou PNG. Você pode enviar mais de um arquivo.</p>
        </div>
      </div>
    </div>

    <div class="pessoa-colaborador-docs" *ngIf="arquivosCtps.length || pendentes.length">
      <h3 class="pessoa-colaborador-docs__titulo">Documentos da CTPS</h3>
      <ul class="pessoa-colaborador-docs__lista" role="list">
        <li class="pessoa-colaborador-docs__item" *ngFor="let p of pendentes">
          <app-icone nome="file-text" [tamanho]="16" />
          <span class="pessoa-colaborador-docs__nome">{{ p.nomeArquivo }}</span>
          <span class="pessoa-colaborador-docs__badge">Não salvo</span>
          <button
            type="button"
            class="lst-acao lst-acao--excluir"
            title="Remover"
            aria-label="Remover arquivo pendente"
            [disabled]="desabilitado"
            (click)="removerPendente(p.localId)">
            <app-icone nome="trash" [tamanho]="16" />
          </button>
        </li>
        <li class="pessoa-colaborador-docs__item" *ngFor="let a of arquivosCtps">
          <app-icone nome="file-text" [tamanho]="16" />
          <span class="pessoa-colaborador-docs__nome">{{ a.nomeArquivo }}</span>
          <button
            type="button"
            class="lst-acao lst-acao--excluir"
            title="Excluir"
            aria-label="Excluir documento da CTPS"
            [disabled]="desabilitado || excluindoDocId === a.id"
            (click)="excluirServidor(a)">
            <app-icone nome="trash" [tamanho]="16" />
          </button>
        </li>
      </ul>
    </div>

    <div class="pessoa-colaborador-historico" *ngIf="historico.length">
      <div class="cad-secao cad-secao--compacta">
        <app-icone class="cad-secao__icone" nome="clock" [tamanho]="22" />
        <div>
          <h3 class="cad-secao__titulo cad-secao__titulo--menor">Histórico profissional</h3>
          <p class="cad-secao__texto">Registros anteriores de admissão no condomínio.</p>
        </div>
      </div>
      <div class="lst-tabela__scroll">
        <table class="lst-grade">
          <thead>
            <tr>
              <th scope="col">Admissão</th>
              <th scope="col">Desligamento</th>
              <th scope="col">CTPS</th>
              <th scope="col" class="lst-col--conteudo">Função</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let h of historico">
              <td>{{ h.dataAdmissao }}</td>
              <td>{{ h.dataDesligamento ?? '—' }}</td>
              <td>{{ h.ctps }}</td>
              <td class="lst-col--conteudo">{{ h.funcaoDescricao ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class PessoaColaboradorPanelComponent {
  private readonly contextoApi = inject(PessoaContextoApiService);
  private readonly toast = inject(ToastService);

  @Input() model: DadosProfissionaisModel = {};
  @Input() funcoes: ComboboxOption[] = [];
  @Input() historico: ColaboradorItem[] = [];
  @Input() tipoRotulo = 'Funcionário';
  @Input() exibirTipoTravado = true;
  @Input() obrigatorio = true;
  @Input() arquivoObrigatorio = true;
  @Input() desabilitado = false;
  @Input() idPessoa = 0;
  @Input() contextoId = '';
  @Input() arquivosCtps: ColaboradorCtpsArquivo[] = [];
  @Input() pendentes: CtpsArquivoPendente[] = [];
  @Output() arquivosCtpsChange = new EventEmitter<ColaboradorCtpsArquivo[]>();
  @Output() pendentesChange = new EventEmitter<CtpsArquivoPendente[]>();

  enviandoArquivo = false;
  excluindoDocId: string | null = null;

  aoSelecionarArquivo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.desabilitado) return;

    if (this.idPessoa > 0 && this.contextoId) {
      this.enviandoArquivo = true;
      this.contextoApi.incluirCtpsArquivo(this.idPessoa, this.contextoId, file).subscribe({
        next: () => {
          this.enviandoArquivo = false;
          this.toast.showSuccess('Arquivo da CTPS enviado.');
          this.recarregarArquivosServidor();
        },
        error: e => {
          this.enviandoArquivo = false;
          const msg = (e as { error?: string })?.error ?? 'Não foi possível enviar o arquivo.';
          this.toast.showError(typeof msg === 'string' ? msg : 'Não foi possível enviar o arquivo.');
        },
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      const base64 = comma >= 0 ? result.slice(comma + 1) : result;
      const pendente: CtpsArquivoPendente = {
        localId: crypto.randomUUID(),
        nomeArquivo: file.name,
        base64,
        contentType: file.type || undefined,
      };
      this.pendentes = [...this.pendentes, pendente];
      this.pendentesChange.emit(this.pendentes);
      this.sincronizarPrimeiroPendenteNoModelo();
    };
    reader.readAsDataURL(file);
  }

  removerPendente(localId: string): void {
    if (this.desabilitado) return;
    this.pendentes = this.pendentes.filter(p => p.localId !== localId);
    this.pendentesChange.emit(this.pendentes);
    this.sincronizarPrimeiroPendenteNoModelo();
  }

  excluirServidor(item: ColaboradorCtpsArquivo): void {
    if (this.desabilitado || this.idPessoa <= 0) return;
    this.excluindoDocId = item.id;
    this.contextoApi.excluirCtpsArquivo(this.idPessoa, this.contextoId, item.id).subscribe({
      next: () => {
        this.excluindoDocId = null;
        this.arquivosCtps = this.arquivosCtps.filter(a => a.id !== item.id);
        this.arquivosCtpsChange.emit(this.arquivosCtps);
        this.toast.showSuccess('Documento excluído.');
      },
      error: () => {
        this.excluindoDocId = null;
        this.toast.showError('Não foi possível excluir o documento.');
      },
    });
  }

  private recarregarArquivosServidor(): void {
    if (this.idPessoa <= 0) return;
    this.contextoApi.listarCtpsArquivos(this.idPessoa, this.contextoId).subscribe({
      next: lista => {
        this.arquivosCtps = lista ?? [];
        this.arquivosCtpsChange.emit(this.arquivosCtps);
      },
    });
  }

  private sincronizarPrimeiroPendenteNoModelo(): void {
    const primeiro = this.pendentes[0];
    if (!primeiro) {
      this.model.ctpsArquivoBase64 = undefined;
      this.model.ctpsNomeArquivo = undefined;
      return;
    }
    this.model.ctpsArquivoBase64 = primeiro.base64;
    this.model.ctpsNomeArquivo = primeiro.nomeArquivo;
  }
}