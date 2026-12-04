import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { PessoaAutorizacaoRetiradaLookup } from './guardaencomenda.model';

@Component({
  selector: 'app-autorizacao-pessoa-busca',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="form-group">
      <label for="buscaPessoaAut">Pessoa autorizada *</label>
      <p class="auth-pessoa-hint">Busque uma pessoa já cadastrada no condomínio.</p>

      @if (selecionada) {
        <div class="auth-pessoa-selecionada" role="status">
          <span class="auth-pessoa-selecionada__nome">{{ selecionada.nome }}</span>
          @if (selecionada.identificacaoSecundaria) {
            <span class="auth-pessoa-selecionada__sec">{{ selecionada.identificacaoSecundaria }}</span>
          }
          <button type="button" class="auth-pessoa-selecionada__limpar" (click)="limpar()" [disabled]="disabled">Alterar</button>
        </div>
      } @else {
        <div class="auth-pessoa-busca-linha">
          <input
            id="buscaPessoaAut"
            type="search"
            name="buscaPessoaAut"
            [(ngModel)]="termo"
            [disabled]="disabled || buscando"
            placeholder="Nome ou documento (mín. 3)"
            (keydown.enter)="buscar(); $event.preventDefault()" />
          <button type="button" class="btn-filtrar" (click)="buscar()" [disabled]="disabled || buscando">Buscar</button>
        </div>
        @if (aviso) {
          <p class="auth-pessoa-aviso">{{ aviso }}</p>
        }
        @if (resultados.length) {
          <ul class="auth-pessoa-resultados" role="listbox" aria-label="Resultados da busca">
            @for (p of resultados; track p.idPessoa) {
              <li>
                <button type="button" class="auth-pessoa-resultado" (click)="escolher(p)" [disabled]="disabled">
                  <span class="auth-pessoa-resultado__nome">{{ p.nome }}</span>
                  @if (p.identificacaoSecundaria) {
                    <span class="auth-pessoa-resultado__sec">{{ p.identificacaoSecundaria }}</span>
                  }
                </button>
              </li>
            }
          </ul>
        }
      }
    </div>
  `,
  styles: [`
    .auth-pessoa-hint { margin: 0 0 8px; font-size: 0.9rem; color: var(--cad-text-muted, #64748b); }
    .auth-pessoa-busca-linha { display: flex; gap: 8px; align-items: stretch; }
    .auth-pessoa-busca-linha input { flex: 1; min-width: 0; }
    .auth-pessoa-aviso { margin: 8px 0 0; font-size: 0.9rem; color: #64748b; }
    .auth-pessoa-resultados { list-style: none; margin: 8px 0 0; padding: 0; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; }
    .auth-pessoa-resultado {
      display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
      width: 100%; padding: 10px 12px; border: 0; border-bottom: 1px solid #e2e8f0;
      background: #fff; text-align: left; cursor: pointer;
    }
    .auth-pessoa-resultado:last-child { border-bottom: 0; }
    .auth-pessoa-resultado:hover:not(:disabled) { background: #f8fafc; }
    .auth-pessoa-resultado__nome { font-weight: 600; }
    .auth-pessoa-resultado__sec { font-size: 0.85rem; color: #64748b; }
    .auth-pessoa-selecionada {
      display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px;
      padding: 10px 12px; border: 1px solid #93c5fd; border-radius: 6px; background: #eff6ff;
    }
    .auth-pessoa-selecionada__nome { font-weight: 700; }
    .auth-pessoa-selecionada__sec { font-size: 0.85rem; color: #475569; }
    .auth-pessoa-selecionada__limpar {
      margin-left: auto; border: 0; background: transparent; color: var(--cad-primary, #2563eb);
      font-weight: 600; cursor: pointer;
    }
  `],
})
export class AutorizacaoPessoaBuscaComponent {
  @Input() disabled = false;
  @Input() buscarPessoas!: (filter: string) => Observable<PessoaAutorizacaoRetiradaLookup[]>;
  @Output() selecionadaChange = new EventEmitter<PessoaAutorizacaoRetiradaLookup | undefined>();

  termo = '';
  buscando = false;
  aviso = '';
  resultados: PessoaAutorizacaoRetiradaLookup[] = [];
  selecionada?: PessoaAutorizacaoRetiradaLookup;

  buscar(): void {
    const f = this.termo.trim();
    if (f.length < 3) {
      this.aviso = 'Digite ao menos 3 caracteres para buscar.';
      this.resultados = [];
      return;
    }
    this.buscando = true;
    this.aviso = '';
    this.buscarPessoas(f).subscribe({
      next: items => {
        this.buscando = false;
        this.resultados = items;
        this.aviso = items.length
          ? ''
          : 'Nenhuma pessoa encontrada. Solicite o cadastro à administração.';
      },
      error: () => {
        this.buscando = false;
        this.aviso = 'Não foi possível buscar pessoas.';
        this.resultados = [];
      },
    });
  }

  escolher(p: PessoaAutorizacaoRetiradaLookup): void {
    this.selecionada = p;
    this.resultados = [];
    this.aviso = '';
    this.selecionadaChange.emit(p);
  }

  limpar(): void {
    this.selecionada = undefined;
    this.termo = '';
    this.resultados = [];
    this.aviso = '';
    this.selecionadaChange.emit(undefined);
  }

  reiniciar(): void {
    this.limpar();
  }
}