export interface UnidadeFichaVeicular {
  principal: string;
  bloco: string | null;
}

function limparSeparadoresRotuloUnidade(fragmento: string): string {
  return fragmento.replace(/^[\s·|–—\-]+/, '').replace(/[\s·|–—\-]+$/, '').trim();
}

/** Separa rótulo de unidade (API) em título principal e linha de bloco, quando aplicável. */
export function parseUnidadeRotuloFichaVeicular(rotulo: string | null | undefined): UnidadeFichaVeicular {
  const texto = (rotulo ?? '').trim();
  if (!texto) {
    return { principal: '—', bloco: null };
  }
  const matchBloco = texto.match(/\b[Bb]loco\s+[\p{L}\d./-]+/u);
  if (matchBloco) {
    const bloco = matchBloco[0].trim();
    const resto = limparSeparadoresRotuloUnidade(texto.replace(matchBloco[0], ''));
    return { principal: resto || texto, bloco };
  }
  const partes = texto
    .split(/\s*[·|–—]\s*/)
    .map(p => limparSeparadoresRotuloUnidade(p))
    .filter(Boolean);
  if (partes.length >= 2 && /bloco/i.test(partes[1])) {
    return { principal: partes[0], bloco: partes[1] };
  }
  return { principal: limparSeparadoresRotuloUnidade(texto) || texto, bloco: null };
}