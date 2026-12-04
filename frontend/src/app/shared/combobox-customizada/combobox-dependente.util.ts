/** Rótulos canônicos — combos dependentes (Angular; espelhar no Flutter quando houver equivalente). */
export const COMBO_DEPENDENTE_ROTULOS = {
  listaNaoCarregada: 'Lista não carregada',
  carregando: 'Carregando…',
  selecione: 'Selecione…',
} as const;

/** Evita que respostas assíncronas antigas repovorem uma consulta mais recente. */
export class SequenciaCarregamentoOpcoes {
  private atual = 0;

  proxima(): number {
    return ++this.atual;
  }

  obsoleta(seq: number): boolean {
    return seq !== this.atual;
  }

  cancelarPendentes(): void {
    this.atual++;
  }
}