/** Classificação de pré-visualização Hug (imagem ou PDF). */
export type HugArquivoPreviewTipo = 'imagem' | 'pdf';

const EXTENSOES_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
};

/** Normaliza aliases comuns (ex.: image/jpg → image/jpeg). */
export function normalizarMimeArquivo(mime?: string | null): string {
  const tipo = (mime || '').trim().toLowerCase();
  if (tipo === 'image/jpg') return 'image/jpeg';
  return tipo;
}

export function extensaoArquivo(nome?: string | null): string {
  if (!nome || !nome.includes('.')) return '';
  return nome.slice(nome.lastIndexOf('.')).toLowerCase();
}

export function inferirMimeArquivo(mime?: string | null, nomeArquivo?: string | null): string | null {
  const tipo = normalizarMimeArquivo(mime);
  if (tipo && tipo !== 'application/octet-stream') return tipo;
  const ext = extensaoArquivo(nomeArquivo);
  if (ext && EXTENSOES_MIME[ext]) return normalizarMimeArquivo(EXTENSOES_MIME[ext]);
  return tipo || null;
}

export function classificarArquivoPreview(
  mime?: string | null,
  nomeArquivo?: string | null,
): HugArquivoPreviewTipo | null {
  const resolvido = inferirMimeArquivo(mime, nomeArquivo);
  if (!resolvido) return null;
  if (resolvido === 'application/pdf') return 'pdf';
  if (resolvido.startsWith('image/')) return 'imagem';
  return null;
}

/**
 * Valida arquivo contra o atributo HTML `accept`.
 * Suporta MIME exatos, aliases (`image/jpg`), wildcards (`image/*`) e extensões (`.jpg`).
 */
export function arquivoAceitoPeloAccept(arquivo: File, accept: string): boolean {
  const partes = accept.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!partes.length) return true;

  const ext = extensaoArquivo(arquivo.name);
  const tipo = inferirMimeArquivo(arquivo.type, arquivo.name) || '';

  for (const parte of partes) {
    if (parte.startsWith('.')) {
      if (ext && ext === parte) return true;
      continue;
    }

    if (parte.endsWith('/*')) {
      const prefixo = parte.slice(0, -1); // ex.: "image/"
      if (tipo.startsWith(prefixo)) return true;
      continue;
    }

    const mimeParte = normalizarMimeArquivo(parte);
    if (tipo && tipo === mimeParte) return true;
    if (ext && normalizarMimeArquivo(EXTENSOES_MIME[ext] ?? '') === mimeParte) return true;
  }

  return false;
}

/** Garante Blob com MIME adequado (ex.: resposta da API como octet-stream). */
export function blobComTipo(blob: Blob, mime: string): Blob {
  const alvo = normalizarMimeArquivo(mime);
  const atual = normalizarMimeArquivo(blob.type);
  if (atual && atual !== 'application/octet-stream' && atual === alvo) return blob;
  return new Blob([blob], { type: alvo });
}

export function mimeArquivoLocal(arquivo: File): string {
  return inferirMimeArquivo(arquivo.type, arquivo.name) || arquivo.type || 'application/octet-stream';
}
