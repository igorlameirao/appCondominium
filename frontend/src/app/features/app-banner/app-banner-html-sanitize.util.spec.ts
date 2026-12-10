import { sanitizarHtmlBanner } from './app-banner-html-sanitize.util';

describe('sanitizarHtmlBanner', () => {
  it('preserva texto em português com negrito e itálico', () => {
    const entrada =
      'Com distribuição de brindes, o Papai Noel chegará as 12h de <strong><em>Helicóptero</em></strong>';
    const saida = sanitizarHtmlBanner(entrada);
    expect(saida).toContain('distribuição de brindes');
    expect(saida).toContain('Papai Noel chegará as 12h de');
    expect(saida).toContain('<strong><em>Helicóptero</em></strong>');
    expect(saida).not.toContain('Comção');
  });

  it('remove atributos perigosos em tags permitidas', () => {
    const entrada = '<p onclick="x">A</p>';
    const saida = sanitizarHtmlBanner(entrada);
    expect(saida).toBe('<p>A</p>');
  });
});