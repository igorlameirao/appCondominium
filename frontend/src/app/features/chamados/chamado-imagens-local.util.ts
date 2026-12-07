/** Prévia local de imagem selecionada (object URL) antes do envio. */
export interface ChamadoImagemLocal {
  file: File;
  url: string;
}

export function criarImagemLocal(file: File): ChamadoImagemLocal {
  return { file, url: URL.createObjectURL(file) };
}

export function adicionarImagemLocal(
  atuais: readonly ChamadoImagemLocal[],
  file: File,
  max: number,
): ChamadoImagemLocal[] {
  if (atuais.length >= max) return [...atuais];
  return [...atuais, criarImagemLocal(file)];
}

export function removerImagemLocal(
  atuais: readonly ChamadoImagemLocal[],
  indice: number,
): ChamadoImagemLocal[] {
  const alvo = atuais[indice];
  if (alvo) URL.revokeObjectURL(alvo.url);
  return atuais.filter((_, i) => i !== indice);
}

export function liberarImagensLocal(imagens: readonly ChamadoImagemLocal[]): void {
  for (const img of imagens) {
    URL.revokeObjectURL(img.url);
  }
}

export function arquivosDasImagensLocal(imagens: readonly ChamadoImagemLocal[]): File[] {
  return imagens.map(i => i.file);
}
