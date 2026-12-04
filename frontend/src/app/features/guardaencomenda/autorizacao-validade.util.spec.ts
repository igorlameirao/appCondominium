import { dataTerminoNoPassado, resolverDataValidadePermanente } from './autorizacao-validade.util';

describe('autorizacao-validade.util', () => {
  function ymdHoje(): string {
    const h = new Date();
    const m = String(h.getMonth() + 1).padStart(2, '0');
    const d = String(h.getDate()).padStart(2, '0');
    return `${h.getFullYear()}-${m}-${d}`;
  }

  it('modo indefinida não envia data', () => {
    expect(resolverDataValidadePermanente('indefinida', '2020-01-01')).toEqual({
      ok: true,
      dataValidade: undefined,
    });
  });

  it('modo comTermino exige data', () => {
    expect(resolverDataValidadePermanente('comTermino', '')).toEqual({
      ok: false,
      mensagem: 'Informe a data de término da autorização.',
    });
  });

  it('rejeita data no passado', () => {
    expect(dataTerminoNoPassado('1999-12-31')).toBe(true);
    expect(resolverDataValidadePermanente('comTermino', '1999-12-31')).toEqual({
      ok: false,
      mensagem: 'A data de término não pode estar no passado.',
    });
  });

  it('aceita hoje ou futuro', () => {
    const hoje = ymdHoje();
    expect(dataTerminoNoPassado(hoje)).toBe(false);
    expect(resolverDataValidadePermanente('comTermino', hoje)).toEqual({
      ok: true,
      dataValidade: hoje,
    });
  });
});