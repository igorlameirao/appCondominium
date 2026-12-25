import {
  identificadorTecnicoRegistro,
  tooltipIdRegistro,
  labelVinculoAtorDetalhe,
  type AuditoriaDetalhe,
  type AuditoriaListaItem,
} from './auditoria.model';

function item(partial: Partial<AuditoriaListaItem>): AuditoriaListaItem {
  return {
    idAuditoria: 1,
    idCondominio: 1,
    entidade: 'Unidade',
    entidadeId: '52',
    modulo: 'Condominio',
    tipoOperacao: 1,
    acao: 'INCLUIR',
    dataHora: '2024-01-01T12:00:00Z',
    origem: 1,
    ...partial,
  };
}

describe('auditoria.model apresentação', () => {
  it('não repete ID técnico quando rótulo é só o número', () => {
    const row = item({ entidadeRotulo: '52', entidadeId: '52' });
    expect(identificadorTecnicoRegistro(row)).toBeNull();
    expect(tooltipIdRegistro(row)).toBe('52');
  });

  it('mostra ID técnico quando rótulo difere', () => {
    const row = item({ entidadeRotulo: 'Unidade 101', entidadeId: '52' });
    expect(identificadorTecnicoRegistro(row)).toBe('52');
    expect(tooltipIdRegistro(row)).toBe('Unidade 101 (52)');
  });

  it('labelVinculoAtorDetalhe prioriza rótulo da API', () => {
    const det = { ...item({}), vinculoAtorRotulo: 'Maria — Morador', idVinculoAtor: 9 } as AuditoriaDetalhe;
    expect(labelVinculoAtorDetalhe(det)).toBe('Maria — Morador');
  });
});