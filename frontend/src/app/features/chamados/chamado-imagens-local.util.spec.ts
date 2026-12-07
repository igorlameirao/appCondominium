import {
  adicionarImagemLocal,
  arquivosDasImagensLocal,
  liberarImagensLocal,
  removerImagemLocal,
} from './chamado-imagens-local.util';

describe('chamado-imagens-local.util', () => {
  const arquivo = (nome: string) => new File([new Uint8Array([1, 2, 3])], nome, { type: 'image/jpeg' });

  it('adiciona prévia com object URL e respeita o máximo', () => {
    const a = adicionarImagemLocal([], arquivo('a.jpg'), 2);
    expect(a.length).toBe(1);
    expect(a[0].file.name).toBe('a.jpg');
    expect(a[0].url.startsWith('blob:')).toBe(true);

    const b = adicionarImagemLocal(a, arquivo('b.jpg'), 2);
    expect(b.length).toBe(2);

    const c = adicionarImagemLocal(b, arquivo('c.jpg'), 2);
    expect(c.length).toBe(2);
    liberarImagensLocal(b);
  });

  it('remove, revoga URL e expõe arquivos para envio', () => {
    const lista = adicionarImagemLocal(
      adicionarImagemLocal([], arquivo('a.jpg'), 5),
      arquivo('b.jpg'),
      5,
    );
    const restante = removerImagemLocal(lista, 0);
    expect(restante.length).toBe(1);
    expect(restante[0].file.name).toBe('b.jpg');
    expect(arquivosDasImagensLocal(restante).map(f => f.name)).toEqual(['b.jpg']);
    liberarImagensLocal(restante);
  });
});
