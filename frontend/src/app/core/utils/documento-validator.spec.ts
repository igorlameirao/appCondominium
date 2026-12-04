import {
  mascaraCnpj,
  validarCnpj,
  validarCnpjAlfanumerico,
  validarCnpjNumerico,
} from './documento-validator';

describe('documento-validator — CNPJ (IN RFB 2.229/2024)', () => {
  it('aceita CNPJ numérico válido', () => {
    expect(validarCnpjNumerico('11222333000181')).toBe(true);
    expect(validarCnpj('11.222.333/0001-81')).toBe(true);
  });

  it('aceita CNPJ alfanumérico com DV 00 (exemplo informado)', () => {
    expect(validarCnpjAlfanumerico('TQV5UZ31000100')).toBe(true);
    expect(validarCnpj('TQ.V5U.Z31/0001-00')).toBe(true);
  });

  it('aceita exemplo RFB 12.ABC.345/01DE-35', () => {
    expect(validarCnpjAlfanumerico('12ABC34501DE35')).toBe(true);
    expect(validarCnpj('12.ABC.345/01DE-35')).toBe(true);
  });

  it('rejeita DV não numérico nas posições 13–14', () => {
    expect(validarCnpjAlfanumerico('12ABC34501DEAB')).toBe(false);
  });

  it('máscara CNPJ preserva letras', () => {
    expect(mascaraCnpj('TQV5UZ31000100')).toBe('TQ.V5U.Z31/0001-00');
  });
});