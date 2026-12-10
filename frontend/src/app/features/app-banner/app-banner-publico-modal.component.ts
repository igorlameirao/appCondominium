import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Icone } from '../../shared/icone';
import { AnexarAoBodyDirective } from '../../shared/foto-perfil/anexar-ao-body.directive';
import { PapelVinculo } from '../papelvinculo/papelvinculo.model';

export interface PerfilPublicoOpcao {
  idPerfil: number;
  descricao: string;
}

@Component({
  selector: 'app-app-banner-publico-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, Icone, AnexarAoBodyDirective],
  template: `
    <div class="confirm-overlay" *ngIf="aberto" appAnexarAoBody role="presentation"
      (click)="cancelar.emit()" (keydown.escape)="cancelar.emit()">
      <div class="confirm-modal modal-sge-form ab-pub-modal" role="dialog" aria-modal="true"
        aria-labelledby="ab-pub-titulo" (click)="$event.stopPropagation()">
        <header class="ab-pub-modal__cab">
          <h2 id="ab-pub-titulo">Definir público-alvo</h2>
          <p class="ab-pub-modal__sub">Papéis de vínculo (OU) e perfis de acesso (OU). Quando ambos forem usados, aplica-se a regra E.</p>
        </header>

        <div class="ab-pub-modal__corpo">
          <section class="ab-pub-modal__grupo">
            <div class="ab-pub-modal__grupo-cab">
              <h3>Papéis de vínculo</h3>
              <span class="ab-pub-modal__cont">{{ contPapeis }}/{{ papeisFiltrados.length }}</span>
            </div>
            <input type="search" class="ab-pub-modal__busca" placeholder="Buscar papel…"
              [(ngModel)]="buscaPapel" [ngModelOptions]="{ standalone: true }" />
            <div class="ab-pub-modal__acoes">
              <button type="button" class="btn-linkish" (click)="selecionarTodosPapeis()">Selecionar todos</button>
              <button type="button" class="btn-linkish" (click)="limparPapeis()">Limpar</button>
            </div>
            <div class="ab-pub-modal__grid">
              <button type="button" *ngFor="let p of papeisFiltrados" class="ab-pub-modal__card"
                [class.ab-pub-modal__card--on]="draftPapeis.has(p.codigoPapelVinculo!)"
                (click)="togglePapel(p.codigoPapelVinculo!)">
                <app-icone [nome]="iconePapel(p.descricao)" [tamanho]="18" />
                <span class="ab-pub-modal__card-t">{{ p.descricao }}</span>
                <app-icone *ngIf="draftPapeis.has(p.codigoPapelVinculo!)" nome="check" [tamanho]="16" class="ab-pub-modal__check" />
              </button>
            </div>
          </section>

          <section class="ab-pub-modal__grupo">
            <div class="ab-pub-modal__grupo-cab">
              <h3>Perfis de acesso</h3>
              <span class="ab-pub-modal__cont">{{ contPerfis }}/{{ perfisFiltrados.length }}</span>
            </div>
            <input type="search" class="ab-pub-modal__busca" placeholder="Buscar perfil…"
              [(ngModel)]="buscaPerfil" [ngModelOptions]="{ standalone: true }" />
            <div class="ab-pub-modal__acoes">
              <button type="button" class="btn-linkish" (click)="selecionarTodosPerfis()">Selecionar todos</button>
              <button type="button" class="btn-linkish" (click)="limparPerfis()">Limpar</button>
            </div>
            <div class="ab-pub-modal__grid">
              <button type="button" *ngFor="let pf of perfisFiltrados" class="ab-pub-modal__card"
                [class.ab-pub-modal__card--on]="draftPerfis.has(pf.idPerfil)"
                (click)="togglePerfil(pf.idPerfil)">
                <app-icone nome="shield" [tamanho]="18" />
                <span class="ab-pub-modal__card-t">{{ pf.descricao }}</span>
                <app-icone *ngIf="draftPerfis.has(pf.idPerfil)" nome="check" [tamanho]="16" class="ab-pub-modal__check" />
              </button>
            </div>
          </section>

          <div class="ab-pub-modal__resumo" role="status">
            <strong>Resumo da seleção</strong>
            <span *ngIf="!temCriterio">Nenhum critério selecionado.</span>
            <span *ngIf="temCriterio">{{ resumoTexto }}</span>
          </div>
          <p class="ab-pub-modal__erro" *ngIf="tentouAplicarSemCriterio">Selecione ao menos um papel ou perfil.</p>
        </div>

        <footer class="ab-pub-modal__rodape">
          <button type="button" class="btn-cancelar-modal" (click)="cancelar.emit()">Cancelar</button>
          <button type="button" class="btn-gravar" (click)="aplicar()">Aplicar seleção</button>
        </footer>
      </div>
    </div>
  `,
  styles: [`
    .ab-pub-modal{max-width:min(720px,94vw);width:100%;max-height:90vh;display:flex;flex-direction:column;padding:0}
    .ab-pub-modal__cab{padding:18px 20px 8px}
    .ab-pub-modal__cab h2{margin:0;font-size:18px;font-weight:700;color:#0f172a}
    .ab-pub-modal__sub{margin:6px 0 0;font-size:13px;color:#64748b;line-height:1.4}
    .ab-pub-modal__corpo{padding:0 20px 12px;overflow:auto;flex:1;min-height:0}
    .ab-pub-modal__grupo{margin-bottom:18px}
    .ab-pub-modal__grupo-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    .ab-pub-modal__grupo h3{margin:0;font-size:14px;font-weight:700;color:#334155}
    .ab-pub-modal__cont{font-size:12px;font-weight:600;color:#64748b}
    .ab-pub-modal__busca{width:100%;margin-bottom:6px;min-height:2rem;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px}
    .ab-pub-modal__acoes{display:flex;gap:12px;margin-bottom:8px}
    .btn-linkish{border:0;background:transparent;padding:0;font-size:12px;font-weight:600;color:#0e7490;cursor:pointer;text-decoration:underline}
    .ab-pub-modal__grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;max-height:200px;overflow:auto;padding:2px}
    .ab-pub-modal__card{display:flex;flex-direction:column;align-items:flex-start;gap:6px;position:relative;padding:10px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;cursor:pointer;text-align:left;min-height:72px}
    .ab-pub-modal__card--on{background:#ecfeff;border-color:#67e8f9}
    .ab-pub-modal__card-t{font-size:12px;font-weight:600;color:#0f172a;line-height:1.3}
    .ab-pub-modal__check{position:absolute;top:8px;right:8px;color:#0e7490}
    .ab-pub-modal__resumo{margin-top:8px;padding:10px 12px;border-radius:8px;background:#f0f9ff;border:1px solid #bae6fd;font-size:12px;line-height:1.45;color:#0c4a6e}
    .ab-pub-modal__erro{margin:8px 0 0;font-size:12px;color:#b45309}
    .ab-pub-modal__rodape{display:flex;justify-content:flex-end;gap:10px;padding:14px 20px;border-top:1px solid #e2e8f0}
  `],
})
export class AppBannerPublicoModalComponent implements OnChanges {
  @Input() aberto = false;
  @Input() papeis: PapelVinculo[] = [];
  @Input() perfis: PerfilPublicoOpcao[] = [];
  @Input() papeisSelecionados = new Set<number>();
  @Input() perfisSelecionados = new Set<number>();

  @Output() cancelar = new EventEmitter<void>();
  @Output() aplicarSelecao = new EventEmitter<{ papeis: number[]; perfis: number[] }>();

  draftPapeis = new Set<number>();
  draftPerfis = new Set<number>();
  buscaPapel = '';
  buscaPerfil = '';
  tentouAplicarSemCriterio = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['aberto']?.currentValue === true) {
      this.draftPapeis = new Set(this.papeisSelecionados);
      this.draftPerfis = new Set(this.perfisSelecionados);
      this.buscaPapel = '';
      this.buscaPerfil = '';
      this.tentouAplicarSemCriterio = false;
    }
  }

  get papeisFiltrados(): PapelVinculo[] {
    const q = this.buscaPapel.trim().toLowerCase();
    return this.papeis.filter(p =>
      !q || (p.descricao ?? '').toLowerCase().includes(q));
  }

  get perfisFiltrados(): PerfilPublicoOpcao[] {
    const q = this.buscaPerfil.trim().toLowerCase();
    return this.perfis.filter(p => !q || p.descricao.toLowerCase().includes(q));
  }

  get contPapeis(): number { return this.draftPapeis.size; }
  get contPerfis(): number { return this.draftPerfis.size; }
  get temCriterio(): boolean { return this.draftPapeis.size > 0 || this.draftPerfis.size > 0; }

  get resumoTexto(): string {
    const partes: string[] = [];
    if (this.draftPapeis.size) {
      const nomes = this.papeis
        .filter(p => this.draftPapeis.has(p.codigoPapelVinculo!))
        .map(p => p.descricao)
        .slice(0, 4);
      const extra = this.draftPapeis.size - nomes.length;
      partes.push(`Papéis: ${nomes.join(', ')}${extra > 0 ? ` +${extra}` : ''}`);
    }
    if (this.draftPerfis.size) {
      const nomes = this.perfis.filter(p => this.draftPerfis.has(p.idPerfil)).map(p => p.descricao).slice(0, 4);
      const extra = this.draftPerfis.size - nomes.length;
      partes.push(`Perfis: ${nomes.join(', ')}${extra > 0 ? ` +${extra}` : ''}`);
    }
    return partes.join(' · ');
  }

  togglePapel(codigo: number): void {
    if (this.draftPapeis.has(codigo)) this.draftPapeis.delete(codigo);
    else this.draftPapeis.add(codigo);
  }

  togglePerfil(id: number): void {
    if (this.draftPerfis.has(id)) this.draftPerfis.delete(id);
    else this.draftPerfis.add(id);
  }

  selecionarTodosPapeis(): void {
    for (const p of this.papeisFiltrados) {
      if (p.codigoPapelVinculo != null) this.draftPapeis.add(p.codigoPapelVinculo);
    }
  }

  limparPapeis(): void { this.draftPapeis.clear(); }

  selecionarTodosPerfis(): void {
    for (const p of this.perfisFiltrados) this.draftPerfis.add(p.idPerfil);
  }

  limparPerfis(): void { this.draftPerfis.clear(); }

  iconePapel(descricao: string | undefined): string {
    const d = (descricao ?? '').toLowerCase();
    if (d.includes('propriet')) return 'home';
    if (d.includes('locat') || d.includes('inquil')) return 'key';
    if (d.includes('sínd') || d.includes('sind')) return 'building';
    if (d.includes('morador')) return 'user';
    if (d.includes('depend')) return 'users';
    return 'users';
  }

  aplicar(): void {
    if (!this.temCriterio) {
      this.tentouAplicarSemCriterio = true;
      return;
    }
    this.aplicarSelecao.emit({
      papeis: [...this.draftPapeis].sort((a, b) => a - b),
      perfis: [...this.draftPerfis].sort((a, b) => a - b),
    });
  }
}