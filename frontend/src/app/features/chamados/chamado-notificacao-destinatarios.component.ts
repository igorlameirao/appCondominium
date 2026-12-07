import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, map, Observable, of, Subscription, tap } from 'rxjs';
import { ChamadosService } from './chamados.service';
import { ChamadoNotificacaoCandidato, ChamadoNotificacaoDestinatarios } from './chamado.model';
import {
  ComboboxCustomizadaComponent,
  ComboboxItem,
  ComboboxOption,
} from '../../shared/combobox-customizada/combobox-customizada.component';
import { PermissionService } from '../../core/services/permission.service';
import { PerfilAcessoLookupService } from '../../core/services/perfil-acesso-lookup.service';
import { Icone } from '../../shared/icone';
import { buscarPessoasDestinatarioChamado } from './chamado-destinatario-pessoa-busca.util';

interface PerfilOpcao {
  idPerfil: number;
  descricao: string;
}

@Component({
  selector: 'app-chamado-notificacao-destinatarios',
  standalone: true,
  imports: [CommonModule, ComboboxCustomizadaComponent, Icone],
  styles: [
    `
      .ch-notif-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        width: 100%;
        margin-bottom: 16px;
      }

      @media (max-width: 900px) {
        .ch-notif-grid {
          grid-template-columns: 1fr;
        }
      }

      .ch-notif-card {
        border: 1px solid #dbeafe;
        border-radius: 10px;
        padding: 16px;
        background: #fff;
        min-width: 0;
      }

      .ch-notif-card__cab {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        margin-bottom: 12px;
      }

      .ch-notif-card__titulo {
        margin: 0;
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
      }

      .ch-notif-card__texto {
        margin: 4px 0 0;
        font-size: 13px;
        line-height: 1.4;
        color: #64748b;
      }

      .ch-notif-perfis {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px 12px;
      }

      @media (max-width: 520px) {
        .ch-notif-perfis {
          grid-template-columns: 1fr;
        }
      }

      .ch-notif-perfil {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
        cursor: pointer;
        user-select: none;
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        background: #fff;
        transition: background 0.15s ease, border-color 0.15s ease;
      }

      .ch-notif-perfil input {
        accent-color: #0e7490;
        width: 16px;
        height: 16px;
        margin: 0;
        flex-shrink: 0;
      }

      .ch-notif-perfil--ativo {
        background: #ecfeff;
        border-color: #67e8f9;
      }

      .ch-notif-perfil:has(input:disabled) {
        opacity: 0.55;
        cursor: not-allowed;
      }

      .ch-notif-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 12px;
        min-height: 8px;
      }

      .ch-notif-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 999px;
        background: #e0f2fe;
        color: #0c4a6e;
        font-size: 13px;
        font-weight: 600;
        max-width: 100%;
      }

      .ch-notif-chip button {
        border: none;
        background: transparent;
        color: #0369a1;
        cursor: pointer;
        padding: 0;
        line-height: 1;
        font-size: 16px;
      }

      .ch-notif-chip button:disabled {
        cursor: not-allowed;
        opacity: 0.5;
      }

      .ch-notif-resumo {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
        align-items: flex-start;
        padding: 14px 16px;
        border-radius: 10px;
        background: #f0f9ff;
        border: 1px solid #bae6fd;
        color: #0c4a6e;
        font-size: 13px;
        line-height: 1.45;
      }

      .ch-notif-resumo__icon {
        color: #0284c7;
        margin-top: 2px;
      }

      .ch-notif-resumo__badges {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }

      .ch-notif-resumo__badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 8px;
        background: #fff;
        border: 1px solid #dbeafe;
        font-weight: 600;
        font-size: 12px;
      }

      .ch-notif-sem-perm {
        color: #64748b;
        font-size: 14px;
      }

      .ch-notif-aviso-vazio {
        margin: 12px 0 0;
        padding: 12px 14px;
        border-radius: 8px;
        background: #fffbeb;
        border: 1px solid #fde68a;
        color: #92400e;
        font-size: 13px;
        line-height: 1.45;
      }

      :host ::ng-deep .ch-notif-pessoa-combo .combo-item {
        white-space: pre-line;
        text-align: left;
        line-height: 1.35;
        padding-top: 8px;
        padding-bottom: 8px;
        font-size: 12px;
        font-weight: 400;
        color: #64748b;
      }

      :host ::ng-deep .ch-notif-pessoa-combo .combo-item::first-line {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
      }
    `,
  ],
  template: `
    <ng-container *ngIf="podeConfigurar; else semPerm">
      <div class="ch-notif-grid">
        <section class="ch-notif-card" aria-labelledby="ch-notif-perfis-titulo">
          <div class="ch-notif-card__cab">
            <app-icone nome="users" [tamanho]="20" />
            <div>
              <h3 id="ch-notif-perfis-titulo" class="ch-notif-card__titulo">Perfis</h3>
              <p class="ch-notif-card__texto">Selecione os perfis que devem receber as notificações.</p>
            </div>
          </div>
          <div class="ch-notif-perfis" role="group" aria-label="Perfis notificados">
            <label
              *ngFor="let perfil of perfisOpcoes"
              class="ch-notif-perfil"
              [class.ch-notif-perfil--ativo]="perfilSelecionado(perfil.idPerfil)">
              <input
                type="checkbox"
                [checked]="perfilSelecionado(perfil.idPerfil)"
                [disabled]="!podeEditar || carregando"
                (change)="togglePerfil(perfil.idPerfil, $any($event.target).checked)" />
              <span>{{ perfil.descricao }}</span>
            </label>
          </div>
        </section>

        <section class="ch-notif-card" aria-labelledby="ch-notif-pessoas-titulo">
          <div class="ch-notif-card__cab">
            <app-icone nome="user" [tamanho]="20" />
            <div>
              <h3 id="ch-notif-pessoas-titulo" class="ch-notif-card__titulo">Pessoas (destinatários específicos)</h3>
              <p class="ch-notif-card__texto">Adicione pessoas que também devem receber as notificações.</p>
            </div>
          </div>
          <div class="ch-notif-pessoa-combo">
            <app-combobox-customizada
              inputId="ch-notif-pessoa"
              [(value)]="pessoaSelecionada"
              [options]="fkPessoas"
              (searchChange)="aoPesquisarPessoa($event)"
              (selectionChange)="aoSelecionarPessoa($event)"
              [displayLabel]="rotuloPessoaCombo"
              [remoteSearch]="true"
              [remoteLoading]="pessoaBuscaCarregando"
              [remoteSearchError]="pessoaBuscaErro"
              [remoteContextKey]="pessoaComboCtx"
              [minSearchLength]="2"
              [allowClear]="true"
              placeholder="Selecione ou pesquise uma pessoa..."
              loadingMessage="Pesquisando pessoas..."
              searchErrorMessage="Não foi possível buscar pessoas. Tente novamente."
              emptyMessage="Nenhuma pessoa encontrada para esta pesquisa."
              minLengthMessage="Digite ao menos 2 caracteres para pesquisar."
              [disabled]="!podeEditar || carregando"
              ariaLabel="Buscar pessoa destinatária" />
          </div>
          <div class="ch-notif-chips" *ngIf="pessoas.length">
            <span class="ch-notif-chip" *ngFor="let p of pessoas">
              <app-icone nome="user" [tamanho]="14" />
              {{ p.nome }}
              <button
                type="button"
                [disabled]="!podeEditar"
                [attr.aria-label]="'Remover ' + p.nome"
                (click)="removerPessoa(p.idPessoa)">
                ×
              </button>
            </span>
          </div>
        </section>
      </div>

      <aside class="ch-notif-resumo" aria-live="polite">
        <app-icone class="ch-notif-resumo__icon" nome="info" [tamanho]="18" />
        <div>
          <strong>Resumo dos destinatários</strong>
          <p style="margin: 4px 0 0">
            As notificações serão enviadas por e-mail para os perfis selecionados e para as pessoas listadas, conforme a
            preferência de atualizações de chamados de cada destinatário e os eventos já implementados (abertura em nome
            do morador, atualizações administrativas, finalização, cancelamento e reabertura).
          </p>
          <div class="ch-notif-resumo__badges">
            <span class="ch-notif-resumo__badge">
              <app-icone nome="users" [tamanho]="14" />
              {{ idPerfis.length }} perfil{{ idPerfis.length === 1 ? '' : 'is' }} selecionado{{ idPerfis.length === 1 ? '' : 's' }}
            </span>
            <span class="ch-notif-resumo__badge">
              <app-icone nome="user" [tamanho]="14" />
              {{ pessoas.length }} pessoa{{ pessoas.length === 1 ? '' : 's' }} adicionada{{ pessoas.length === 1 ? '' : 's' }}
            </span>
          </div>
          <p *ngIf="!idPerfis.length && !pessoas.length" class="ch-notif-aviso-vazio" role="note">
            Nenhum destinatário selecionado. A administração não receberá notificações de novos chamados enquanto não
            houver destinatários configurados.
          </p>
        </div>
      </aside>
    </ng-container>
    <ng-template #semPerm>
      <p class="ch-notif-sem-perm">Permissão de alteração em Chamados necessária para configurar destinatários.</p>
    </ng-template>
  `,
})
export class ChamadoNotificacaoDestinatariosComponent implements OnInit, OnDestroy {
  @Input() podeEditar = true;

  podeConfigurar = false;
  carregando = false;
  idPerfis: number[] = [];
  pessoas: ChamadoNotificacaoCandidato[] = [];
  perfisOpcoes: PerfilOpcao[] = [];
  pessoaSelecionada?: number;
  rotuloPessoaCombo = '';
  fkPessoas: ComboboxOption[] = [];
  pessoaBuscaCarregando = false;
  pessoaBuscaErro = false;
  pessoaComboCtx = 0;
  private pessoaBuscaSeq = 0;
  private pessoaBuscaSub?: Subscription;
  private readonly rotulosPessoa = new Map<string, string>();

  constructor(
    private chamados: ChamadosService,
    private perfisLookup: PerfilAcessoLookupService,
    permissions: PermissionService,
  ) {
    this.podeConfigurar = permissions.can('CHAMADO', 'Alterar');
  }

  ngOnInit(): void {
    if (!this.podeConfigurar) return;
    this.recarregar();
  }

  ngOnDestroy(): void {
    this.pessoaBuscaSeq++;
    this.pessoaBuscaSub?.unsubscribe();
  }

  private idsPessoasSelecionadas(): Set<number> {
    return new Set(this.pessoas.map(p => p.idPessoa));
  }

  aoPesquisarPessoa(termo: string): void {
    const f = termo.trim();
    this.pessoaBuscaSub?.unsubscribe();
    if (f.length < 2) {
      this.pessoaBuscaSeq++;
      this.pessoaBuscaCarregando = false;
      this.pessoaBuscaErro = false;
      this.fkPessoas = [];
      return;
    }
    const seq = ++this.pessoaBuscaSeq;
    this.pessoaBuscaCarregando = true;
    this.pessoaBuscaErro = false;
    this.fkPessoas = [];
    this.pessoaBuscaSub = buscarPessoasDestinatarioChamado(this.chamados, f, this.idsPessoasSelecionadas()).subscribe({
      next: resultado => {
        if (seq !== this.pessoaBuscaSeq) return;
        this.pessoaBuscaCarregando = false;
        this.pessoaBuscaErro = false;
        for (const item of resultado.items) {
          const nome = item.label.split('\n')[0]?.trim() || item.label;
          this.rotulosPessoa.set(item.id, nome);
        }
        this.fkPessoas = resultado.items.map(item => {
          const id = item.id.trim();
          const value = /^\d+$/.test(id) ? Number(id) : id;
          return { value, label: item.label };
        });
      },
      error: () => {
        if (seq !== this.pessoaBuscaSeq) return;
        this.pessoaBuscaCarregando = false;
        this.pessoaBuscaErro = true;
        this.fkPessoas = [];
      },
    });
  }

  aoSelecionarPessoa(item: ComboboxItem | null): void {
    if (!item || !this.podeEditar) return;
    const id = Number(item.id);
    if (!Number.isFinite(id) || id <= 0) return;
    const nome = item.label.split('\n')[0]?.trim() || item.label;
    if (!this.pessoas.some(p => p.idPessoa === id)) {
      this.pessoas = [...this.pessoas, { idPessoa: id, nome }];
      this.pessoaComboCtx++;
    }
    this.pessoaSelecionada = undefined;
    this.rotuloPessoaCombo = '';
    this.fkPessoas = [];
  }

  recarregar(): void {
    this.carregando = true;
    forkJoin({
      perfis: this.perfisLookup.listar(),
      dest: this.chamados.obterDestinatariosNotificacao(),
    }).subscribe({
      next: ({ perfis, dest }) => {
        this.perfisOpcoes = (perfis ?? []).map(p => ({
          idPerfil: Number(p.idPerfil),
          descricao: p.descricao?.trim() || String(p.idPerfil),
        }));
        this.idPerfis = (dest.idPerfis ?? []).map(id => Number(id)).filter(id => Number.isFinite(id));
        this.aplicarPessoasDestinatarios(dest, () => {
          this.carregando = false;
        });
      },
      error: () => {
        this.carregando = false;
      },
    });
  }

  private normalizarPessoasLista(lista: ChamadoNotificacaoCandidato[]): ChamadoNotificacaoCandidato[] {
    return lista
      .map(p => ({ idPessoa: Number(p.idPessoa), nome: p.nome?.trim() || `Pessoa #${p.idPessoa}` }))
      .filter((p, i, arr) => arr.findIndex(x => x.idPessoa === p.idPessoa) === i);
  }

  /** Reconstrói chips somente com `pessoas` do GET (contrato da API), alinhado a `idPessoas`. */
  private aplicarPessoasDestinatarios(dest: ChamadoNotificacaoDestinatarios, aoConcluir?: () => void): void {
    const ids = [...new Set((dest.idPessoas ?? []).map(id => Number(id)).filter(id => Number.isFinite(id) && id > 0))];
    if (ids.length === 0) {
      this.pessoas = [];
      aoConcluir?.();
      return;
    }
    const porId = new Map((dest.pessoas ?? []).map(p => [Number(p.idPessoa), p]));
    this.pessoas = this.normalizarPessoasLista(
      ids.map(id => ({
        idPessoa: id,
        nome: porId.get(id)?.nome?.trim() ?? '',
      })),
    );
    aoConcluir?.();
  }

  perfilSelecionado(id: number): boolean {
    return this.idPerfis.includes(Number(id));
  }

  removerPessoa(id: number): void {
    this.pessoas = this.pessoas.filter(p => p.idPessoa !== id);
    this.pessoaComboCtx++;
  }

  togglePerfil(id: number, marcado: boolean): void {
    const pid = Number(id);
    if (!Number.isFinite(pid)) return;
    if (marcado && !this.idPerfis.includes(pid)) this.idPerfis = [...this.idPerfis, pid].sort((a, b) => a - b);
    else this.idPerfis = this.idPerfis.filter(p => p !== pid);
  }

  /** Chamado pelo Salvar do cadastro de configuração (sem toast próprio). */
  salvar$(): Observable<void> {
    if (!this.podeConfigurar) return of(void 0);
    const idPessoas = [...new Set(this.pessoas.map(p => p.idPessoa))];
    const idPerfis = [...new Set(this.idPerfis)];
    return this.chamados.salvarDestinatariosNotificacao({ idPerfis, idPessoas }).pipe(
      tap(() => this.recarregar()),
      map(() => void 0),
    );
  }
}