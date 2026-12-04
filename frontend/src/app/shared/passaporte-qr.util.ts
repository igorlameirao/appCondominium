import QRCode from 'qrcode';

/** Gera QR Code (data URL) para credencial AC-XXXXXXXX — processamento local no navegador. */
export async function gerarQrDataUrl(credencial: string): Promise<string> {
  return QRCode.toDataURL(credencial, {
    width: 220,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
}

export interface PassaporteImagemDados {
  credencial: string;
  nomeAutorizado: string;
  validadeTexto: string;
  encomendas: string[];
}

/** Monta PNG do passaporte (QR + metadados) para compartilhar ou baixar. */
export async function montarImagemPassaporte(dados: PassaporteImagemDados): Promise<Blob> {
  const qrDataUrl = await gerarQrDataUrl(dados.credencial);
  const imgQr = await carregarImagem(qrDataUrl);
  const w = 400;
  const pad = 24;
  const qrSize = 220;
  const linhasEnc = dados.encomendas.slice(0, 8);
  const extraEnc = dados.encomendas.length > 8 ? 18 : 0;
  const h =
    pad + 28 + pad + qrSize + 16 + 22 + 14 + 18 + 14 + 18 + 14 + linhasEnc.length * 16 + extraEnc + pad;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Passaporte Digital', w / 2, pad + 16);

  const qrX = (w - qrSize) / 2;
  ctx.drawImage(imgQr, qrX, pad + 28, qrSize, qrSize);

  let y = pad + 28 + qrSize + 20;
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText(dados.credencial, w / 2, y);
  y += 22;

  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText(`Autorizado: ${dados.nomeAutorizado}`, w / 2, y);
  y += 18;
  ctx.fillText(`Válido até ${dados.validadeTexto}`, w / 2, y);
  y += 20;

  ctx.fillStyle = '#64748b';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Encomendas (${dados.encomendas.length})`, w / 2, y);
  y += 16;
  for (const cod of linhasEnc) {
    ctx.fillText(cod, w / 2, y);
    y += 16;
  }
  if (dados.encomendas.length > 8) {
    ctx.fillText(`+ ${dados.encomendas.length - 8} outra(s)`, w / 2, y);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Falha ao gerar imagem'))), 'image/png');
  });
}

function carregarImagem(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Falha ao carregar QR'));
    img.src = src;
  });
}

export function baixarBlob(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}