import { Injectable } from '@angular/core';

export interface GuardaEncomendaReceberContextoContinuidade {
  idUnidade?: number;
  idVinculoDestinatario?: number;
  idLocal?: number;
  transportadora: string;
}

export interface GuardaEncomendaReceberConfirmacaoSnapshot {
  ultimaId: number;
  ultimaCodigo: string;
  contagemSequencia: number;
  contexto: GuardaEncomendaReceberContextoContinuidade;
}

const CONFIRMACAO_KEY = 'guardaencomenda.receberConfirmacao';
const DETALHE_ORIGEM_KEY = 'guardaencomenda.detalheOrigemReceber';

/** Persistência da confirmação pós-recebimento (sessionStorage) para retorno do detalhe. */
@Injectable({ providedIn: 'root' })
export class GuardaEncomendaReceberSessaoService {
  persistirConfirmacao(snapshot: GuardaEncomendaReceberConfirmacaoSnapshot): void {
    try {
      sessionStorage.setItem(CONFIRMACAO_KEY, JSON.stringify(snapshot));
    } catch {
      /* sessionStorage indisponível */
    }
  }

  lerConfirmacao(): GuardaEncomendaReceberConfirmacaoSnapshot | null {
    try {
      const raw = sessionStorage.getItem(CONFIRMACAO_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GuardaEncomendaReceberConfirmacaoSnapshot;
      if (parsed?.ultimaId == null || !parsed.ultimaCodigo) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  limparConfirmacao(): void {
    try {
      sessionStorage.removeItem(CONFIRMACAO_KEY);
      sessionStorage.removeItem(DETALHE_ORIGEM_KEY);
    } catch {
      /* sessionStorage indisponível */
    }
  }

  registrarDetalheDesdeReceber(idEncomenda: number): void {
    try {
      sessionStorage.setItem(DETALHE_ORIGEM_KEY, String(idEncomenda));
    } catch {
      /* sessionStorage indisponível */
    }
  }

  detalheDeveVoltarParaReceber(idEncomenda: number | string): boolean {
    try {
      return sessionStorage.getItem(DETALHE_ORIGEM_KEY) === String(idEncomenda);
    } catch {
      return false;
    }
  }

  consumirRetornoDetalheParaReceber(idEncomenda: number | string): boolean {
    if (!this.detalheDeveVoltarParaReceber(idEncomenda)) return false;
    try {
      sessionStorage.removeItem(DETALHE_ORIGEM_KEY);
    } catch {
      /* sessionStorage indisponível */
    }
    return true;
  }
}