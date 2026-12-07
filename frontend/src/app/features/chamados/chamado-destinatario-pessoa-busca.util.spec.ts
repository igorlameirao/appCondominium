import { mapearCandidatosDestinatarioCombobox } from './chamado-destinatario-pessoa-busca.util';
import { rotuloComboboxSolicitanteChamado } from './chamado-solicitante-busca.util';

describe('mapearCandidatosDestinatarioCombobox', () => {
  it('exibe nome e linha secundária na lista', () => {
    const items = mapearCandidatosDestinatarioCombobox(
      [{ idPessoa: 5, nome: 'Carlos', linhaSecundaria: 'Síndico · Bloco B · 202' }],
      new Set(),
    );
    expect(items[0].label).toBe(
      rotuloComboboxSolicitanteChamado('Carlos', 'Síndico · Bloco B · 202'),
    );
    expect(items[0].label).toContain('\n');
  });

  it('omite pessoas já incluídas nos chips', () => {
    const items = mapearCandidatosDestinatarioCombobox(
      [{ idPessoa: 1, nome: 'A' }, { idPessoa: 2, nome: 'B' }],
      new Set([1]),
    );
    expect(items.length).toBe(1);
    expect(items[0].id).toBe('2');
  });
});