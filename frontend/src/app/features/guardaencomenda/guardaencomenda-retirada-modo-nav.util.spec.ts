import {
  SEQUENCIA_MODOS_RETIRADA_VISUAL,
  modoRetiradaAdjacenteCircular,
} from './guardaencomenda-retirada-modo-nav.util';

describe('guardaencomenda-retirada-modo-nav', () => {
  it('define sequência visual destinatario → terceiro → passaporte', () => {
    expect(SEQUENCIA_MODOS_RETIRADA_VISUAL).toEqual(['destinatario', 'terceiro', 'passaporte']);
  });

  it('avança à direita percorrendo os três modos em ciclo', () => {
    expect(modoRetiradaAdjacenteCircular('destinatario', 1)).toBe('terceiro');
    expect(modoRetiradaAdjacenteCircular('terceiro', 1)).toBe('passaporte');
    expect(modoRetiradaAdjacenteCircular('passaporte', 1)).toBe('destinatario');
  });

  it('avança à esquerda percorrendo os três modos em ciclo', () => {
    expect(modoRetiradaAdjacenteCircular('destinatario', -1)).toBe('passaporte');
    expect(modoRetiradaAdjacenteCircular('terceiro', -1)).toBe('destinatario');
    expect(modoRetiradaAdjacenteCircular('passaporte', -1)).toBe('terceiro');
  });
});