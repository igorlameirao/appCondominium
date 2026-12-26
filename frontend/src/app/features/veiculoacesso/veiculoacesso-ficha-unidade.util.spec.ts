import { parseUnidadeRotuloFichaVeicular } from './veiculoacesso-ficha-unidade.util';

describe('parseUnidadeRotuloFichaVeicular', () => {
  it('retorna travessão quando vazio', () => {
    expect(parseUnidadeRotuloFichaVeicular(null)).toEqual({ principal: '—', bloco: null });
  });

  it('separa bloco quando presente no rótulo', () => {
    expect(parseUnidadeRotuloFichaVeicular('Unidade 101 · Bloco 1')).toEqual({
      principal: 'Unidade 101',
      bloco: 'Bloco 1',
    });
  });

  it('mantém texto único sem bloco', () => {
    expect(parseUnidadeRotuloFichaVeicular('101')).toEqual({ principal: '101', bloco: null });
  });

  it('remove separador residual antes do rótulo principal', () => {
    expect(parseUnidadeRotuloFichaVeicular('· Unidade 101 · Bloco 1')).toEqual({
      principal: 'Unidade 101',
      bloco: 'Bloco 1',
    });
  });
});