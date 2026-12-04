import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Icone } from '../../shared/icone';
import {
  ComboboxCustomizadaComponent,
  ComboboxOption,
} from '../../shared/combobox-customizada/combobox-customizada.component';
import {
  COMBO_DEPENDENTE_ROTULOS,
  SequenciaCarregamentoOpcoes,
} from '../../shared/combobox-customizada/combobox-dependente.util';
import {
  ContaService,
  NotificacaoEncomendaDelegadoCandidato,
  NotificacaoEncomendaDelegadoItem,
} from '../../core/services/conta.service';
import { AuthService, MinhaUnidadeItem } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-minha-conta-notificacoes-destinatarios',
  standalone: true,
  imports: [CommonModule, Icone, ComboboxCustomizadaComponent],
  template: `
    <section class="minha-conta-notificacoes-dest">
      <header class="minha-conta-notificacoes__intro">
        <span class="minha-conta-notificacoes__intro-icone" aria-hidden="true">
          <app-icone nome="users" [tamanho]="22" />
        </span>
        <div class="minha-conta-notificacoes__intro-textos">
          <h2 class="minha-conta-notificacoes__intro-titulo">Destinatários de encomendas</h2>
          <p class="minha-conta-notificacoes__intro-descricao">
            Escolha os moradores que também receberão avisos das encomendas destinadas a você.
          </p>
        </div>
      </header>

      <p *ngIf="erroVinculos" class="minha-conta-notificacoes__erro minha-conta-notificacoes-dest__alerta">
        {{ erroVinculos }}
        <button type="button" class="minha-conta-notificacoes-dest__repetir" (click)="carregarVinculos()">
          Tentar novamente
        </button>
      </p>

      <p
        *ngIf="!carregandoVinculos && !erroVinculos && !idVinculoAtual"
        class="minha-conta-notificacoes__erro minha-conta-notificacoes-dest__alerta"
      >
        Nenhum vínculo de morador ativo encontrado.
      </p>

      <div
        *ngIf="vinculos.length > 1"
        class="minha-conta-notificacoes-dest__linha-unidade minha-conta-notificacoes-dest__linha-campo"
      >
        <label for="vinculo-delegados">Unidade</label>
        <div class="minha-conta-notificacoes-dest__controle">
          <app-combobox-customizada
            inputId="vinculo-delegados"
            [options]="opcoesVinculo"
            [value]="idVinculoAtual"
            (valueChange)="trocarVinculo($event)"
            [disabled]="salvando || carregandoVinculos"
            [allowClear]="false"
            placeholder="Selecione a unidade"
            ariaLabel="Unidade" />
        </div>
      </div>

      <div class="minha-conta-notificacoes-dest__linha-adicionar minha-conta-notificacoes-dest__linha-campo">
        <label for="busca-delegado">Adicionar morador</label>
        <div class="minha-conta-notificacoes-dest__controle">
          <app-combobox-customizada
            inputId="busca-delegado"
            [options]="opcoesMorador"
            [(value)]="moradorSelecionadoId"
            (valueChange)="aoSelecionarMorador($event)"
            [optionsBlocked]="comboMoradorListaNaoCarregada"
            [optionsLoading]="carregandoMoradoresUnidade"
            [disabled]="salvando || !!erroMoradoresUnidade"
            [placeholder]="COMBO_DEPENDENTE_ROTULOS.selecione"
            emptyMessage="Nenhum outro morador disponível nesta unidade."
            ariaLabel="Adicionar morador" />
          <p *ngIf="erroMoradoresUnidade && !carregandoMoradoresUnidade" class="minha-conta-notificacoes__erro minha-conta-notificacoes-dest__combo-estado">
            {{ erroMoradoresUnidade }}
            <button type="button" class="minha-conta-notificacoes-dest__repetir" (click)="carregarMoradoresUnidade()">
              Tentar novamente
            </button>
          </p>
        </div>
      </div>

      <div
        class="minha-conta-notificacoes-dest__lista-area"
        aria-live="polite"
        [attr.aria-busy]="carregandoDelegados"
      >
        <p *ngIf="carregandoDelegados" class="minha-conta-notificacoes-dest__lista-estado">
          Carregando destinatários…
        </p>

        <p *ngIf="erroDelegados && !carregandoDelegados" class="minha-conta-notificacoes__erro minha-conta-notificacoes-dest__lista-estado">
          {{ erroDelegados }}
          <button type="button" class="minha-conta-notificacoes-dest__repetir" (click)="recarregarDelegados()">
            Tentar novamente
          </button>
        </p>

        <div
          *ngIf="!carregandoDelegados && !erroDelegados && selecionados.length"
          class="minha-conta-notificacoes-dest__lista"
          role="list"
          aria-label="Moradores selecionados"
        >
          <article
            *ngFor="let item of selecionados"
            class="minha-conta-notificacoes-dest__card"
            [class.minha-conta-notificacoes-dest__card--invalido]="!item.ativoNaUnidade"
            role="listitem"
          >
            <div class="minha-conta-notificacoes-dest__card-corpo">
              <div class="minha-conta-notificacoes-dest__card-textos">
                <app-icone nome="user" [tamanho]="16" />
                <span>
                  <strong>{{ item.nome }}</strong>
                  · {{ item.unidadeExibicao }}
                </span>
              </div>
              <p *ngIf="!item.ativoNaUnidade" class="minha-conta-notificacoes-dest__aviso">
                Não está mais ativo nesta unidade — não receberá avisos. Remova da lista.
              </p>
            </div>
            <button
              type="button"
              class="minha-conta-notificacoes-dest__remover"
              (click)="remover(item.idPessoa)"
              [disabled]="!podeEditarLista"
              [attr.aria-label]="'Remover ' + item.nome"
            >
              <app-icone nome="x" [tamanho]="16" />
            </button>
          </article>
        </div>
      </div>

      <p
        *ngIf="!carregandoDelegados && !erroDelegados && selecionados.length"
        class="minha-conta-notificacoes-dest__contagem"
      >
        <app-icone nome="users" [tamanho]="14" aria-hidden="true" />
        {{ selecionados.length }} morador{{ selecionados.length === 1 ? '' : 'es' }} selecionado{{
          selecionados.length === 1 ? '' : 's'
        }}
      </p>

      <aside class="minha-conta-notificacoes__info" aria-labelledby="dest-info-titulo">
        <app-icone class="minha-conta-notificacoes__info-icone" nome="info" [tamanho]="18" />
        <div class="minha-conta-notificacoes__info-textos">
          <p id="dest-info-titulo" class="minha-conta-notificacoes__info-titulo">Avisos aos destinatários</p>
          <p class="minha-conta-notificacoes__info-descricao">
            Os avisos seguem as preferências de notificação de cada morador.
          </p>
        </div>
      </aside>

      <div class="minha-conta-notificacoes__acoes cad-acoes">
        <button
          type="button"
          class="btn-gravar"
          [class.is-loading]="salvando"
          [disabled]="salvando || !alterado || !carregamentoInicialConcluido"
          (click)="salvar()"
        >
          {{ salvando ? 'Salvando…' : 'Salvar preferências' }}
        </button>
      </div>
    </section>
  `,
})
export class MinhaContaNotificacoesDestinatariosComponent implements OnInit {
  private conta = inject(ContaService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly COMBO_DEPENDENTE_ROTULOS = COMBO_DEPENDENTE_ROTULOS;
  private readonly seqMoradoresUnidade = new SequenciaCarregamentoOpcoes();

  carregandoVinculos = true;
  erroVinculos: string | null = null;
  carregandoDelegados = false;
  erroDelegados: string | null = null;
  carregandoMoradoresUnidade = false;
  erroMoradoresUnidade: string | null = null;
  carregamentoInicialConcluido = false;

  salvando = false;
  alterado = false;
  vinculos: MinhaUnidadeItem[] = [];
  idVinculoAtual: number | null = null;
  selecionados: NotificacaoEncomendaDelegadoItem[] = [];
  private snapshot: number[] = [];

  moradoresUnidade: NotificacaoEncomendaDelegadoCandidato[] = [];
  opcoesMorador: ComboboxOption[] = [];
  moradorSelecionadoId: number | null = null;
  private candidatosPorId = new Map<number, NotificacaoEncomendaDelegadoCandidato>();

  ngOnInit(): void {
    this.carregarVinculos();
  }

  get opcoesVinculo(): ComboboxOption[] {
    return this.vinculos
      .filter(v => v.idVinculo != null)
      .map(v => ({ value: v.idVinculo!, label: v.descricao?.trim() || `Vínculo ${v.idVinculo}` }));
  }

  get comboMoradorListaNaoCarregada(): boolean {
    return (
      this.carregandoVinculos ||
      this.idVinculoAtual == null ||
      this.carregandoDelegados ||
      !this.carregamentoInicialConcluido
    );
  }

  get podeEditarLista(): boolean {
    return this.carregamentoInicialConcluido && !this.carregandoDelegados && !this.salvando;
  }

  carregarVinculos(): void {
    this.carregandoVinculos = true;
    this.erroVinculos = null;
    this.carregamentoInicialConcluido = false;

    this.auth.listarMinhasUnidades().subscribe({
      next: unidades => {
        this.vinculos = unidades.filter(u => u.idVinculo != null);
        this.carregandoVinculos = false;
        if (this.vinculos.length) {
          const atualValido =
            this.idVinculoAtual != null && this.vinculos.some(v => v.idVinculo === this.idVinculoAtual);
          if (!atualValido) {
            this.idVinculoAtual = this.vinculos[0].idVinculo!;
          }
          this.recarregarDelegados();
        } else {
          this.idVinculoAtual = null;
          this.selecionados = [];
          this.snapshot = [];
          this.moradoresUnidade = [];
          this.atualizarOpcoesMorador();
          this.alterado = false;
          this.carregamentoInicialConcluido = true;
        }
      },
      error: () => {
        this.carregandoVinculos = false;
        this.erroVinculos = 'Não foi possível carregar suas unidades.';
        this.carregamentoInicialConcluido = false;
      },
    });
  }

  trocarVinculo(idVinculo: number | string | null): void {
    if (idVinculo == null || idVinculo === '') return;
    const id = Number(idVinculo);
    if (!Number.isFinite(id) || id === this.idVinculoAtual) return;
    if (this.alterado && !confirm('Há alterações não salvas. Deseja trocar de unidade mesmo assim?')) {
      this.reverterComboUnidade();
      return;
    }
    this.idVinculoAtual = id;
    this.moradorSelecionadoId = null;
    this.alterado = false;
    this.recarregarDelegados();
  }

  recarregarDelegados(): void {
    if (!this.idVinculoAtual) {
      this.carregamentoInicialConcluido = true;
      return;
    }

    this.carregandoDelegados = true;
    this.erroDelegados = null;
    this.carregamentoInicialConcluido = false;
    this.selecionados = [];
    this.snapshot = [];
    this.alterado = false;
    this.moradorSelecionadoId = null;

    this.carregarMoradoresUnidade();

    this.conta.listarDelegadosNotificacaoEncomenda(this.idVinculoAtual).subscribe({
      next: lista => {
        this.selecionados = lista.map(i => ({ ...i }));
        this.snapshot = lista.map(i => i.idPessoa);
        this.alterado = false;
        this.carregandoDelegados = false;
        this.carregamentoInicialConcluido = true;
        this.atualizarOpcoesMorador();
      },
      error: () => {
        this.carregandoDelegados = false;
        this.erroDelegados = 'Não foi possível carregar os destinatários.';
        this.carregamentoInicialConcluido = true;
        this.atualizarOpcoesMorador();
      },
    });
  }

  carregarMoradoresUnidade(): void {
    if (!this.idVinculoAtual) {
      this.seqMoradoresUnidade.cancelarPendentes();
      this.carregandoMoradoresUnidade = false;
      this.moradoresUnidade = [];
      this.moradorSelecionadoId = null;
      this.atualizarOpcoesMorador();
      return;
    }

    const seq = this.seqMoradoresUnidade.proxima();
    this.carregandoMoradoresUnidade = true;
    this.erroMoradoresUnidade = null;
    this.moradoresUnidade = [];
    this.moradorSelecionadoId = null;
    this.atualizarOpcoesMorador();

    this.conta.buscarCandidatosDelegadosNotificacaoEncomenda(this.idVinculoAtual, '').subscribe({
      next: lista => {
        if (this.seqMoradoresUnidade.obsoleta(seq)) return;
        this.moradoresUnidade = Array.isArray(lista) ? lista : [];
        this.carregandoMoradoresUnidade = false;
        this.atualizarOpcoesMorador();
      },
      error: () => {
        if (this.seqMoradoresUnidade.obsoleta(seq)) return;
        this.carregandoMoradoresUnidade = false;
        this.erroMoradoresUnidade = 'Não foi possível carregar os moradores da unidade.';
        this.moradoresUnidade = [];
        this.atualizarOpcoesMorador();
      },
    });
  }

  aoSelecionarMorador(id: number | string | null): void {
    if (id == null || id === '') {
      this.moradorSelecionadoId = null;
      return;
    }
    const candidato = this.candidatosPorId.get(Number(id));
    if (!candidato) {
      this.moradorSelecionadoId = null;
      return;
    }
    this.adicionar(candidato);
    this.moradorSelecionadoId = null;
    this.atualizarOpcoesMorador();
  }

  adicionar(c: NotificacaoEncomendaDelegadoCandidato): void {
    if (this.selecionados.some(s => s.idPessoa === c.idPessoa)) return;
    this.selecionados = [
      ...this.selecionados,
      { idPessoa: c.idPessoa, nome: c.nome, unidadeExibicao: c.unidadeExibicao, ativoNaUnidade: true },
    ];
    this.marcarAlterado();
    this.atualizarOpcoesMorador();
  }

  remover(idPessoa: number): void {
    if (!this.podeEditarLista) return;
    this.selecionados = this.selecionados.filter(s => s.idPessoa !== idPessoa);
    this.marcarAlterado();
    this.atualizarOpcoesMorador();
  }

  salvar(): void {
    if (!this.idVinculoAtual || !this.alterado || !this.carregamentoInicialConcluido) return;
    this.salvando = true;
    const ids = this.selecionados.map(s => s.idPessoa);
    this.conta.salvarDelegadosNotificacaoEncomenda(this.idVinculoAtual, ids).subscribe({
      next: () => {
        this.snapshot = [...ids];
        this.alterado = false;
        this.salvando = false;
        this.toast.showSuccess('Destinatários salvos.');
        this.recarregarDelegados();
      },
      error: err => {
        this.salvando = false;
        const msg =
          typeof err?.error === 'string'
            ? err.error
            : 'Não foi possível salvar os destinatários.';
        this.toast.showError(msg);
      },
    });
  }

  private atualizarOpcoesMorador(): void {
    this.candidatosPorId.clear();
    this.opcoesMorador = this.moradoresUnidade
      .filter(c => !this.selecionados.some(s => s.idPessoa === c.idPessoa))
      .map(c => {
        this.candidatosPorId.set(c.idPessoa, c);
        return {
          value: c.idPessoa,
          label: `${c.nome} · ${c.unidadeExibicao}`,
        };
      });
  }

  private reverterComboUnidade(): void {
    const atual = this.idVinculoAtual;
    this.idVinculoAtual = null;
    queueMicrotask(() => {
      this.idVinculoAtual = atual;
    });
  }

  private marcarAlterado(): void {
    const atual = [...this.selecionados.map(s => s.idPessoa)].sort((a, b) => a - b);
    const base = [...this.snapshot].sort((a, b) => a - b);
    this.alterado =
      atual.length !== base.length || atual.some((id, i) => id !== base[i]);
  }
}