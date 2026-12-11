import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** RT-Gerais 12 (Regra de Ouro): IdCondominio global do usuário logado. */
@Injectable({ providedIn: 'root' })
export class CondominioContextService {
  private readonly KEY = 'idCondominio';
  private readonly alterado = new Subject<number | null>();

  /** Emitido ao trocar ou limpar o condomínio ativo (mesma sessão). */
  readonly condominioAlterado$ = this.alterado.asObservable();

  get idCondominio(): number | null {
    const v = sessionStorage.getItem(this.KEY);
    return v ? Number(v) : null;
  }

  setCondominio(id: number): void {
    sessionStorage.setItem(this.KEY, String(id));
    this.alterado.next(id);
  }

  clear(): void {
    sessionStorage.removeItem(this.KEY);
    this.alterado.next(null);
  }
}
