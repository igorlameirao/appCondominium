export function formatarDescricaoModeloVeiculo(
  fabricanteNome?: string | null,
  modeloNome?: string | null,
): string {
  const fabricante = (fabricanteNome ?? '').trim();
  const modelo = (modeloNome ?? '').trim();
  if (!modelo) return fabricante;
  if (!fabricante) return modelo;
  if (modelo.length >= fabricante.length && modelo.slice(0, fabricante.length).toLowerCase() === fabricante.toLowerCase()) {
    if (modelo.length === fabricante.length) return modelo;
    const sep = modelo.charAt(fabricante.length);
    if (sep === ' ' || sep === '-' || sep === '/') return modelo;
  }
  return `${fabricante} ${modelo}`;
}

export function descricaoModeloVeiculo(item: {
  descricaoModelo?: string | null;
  fabricanteNome?: string | null;
  modeloNome?: string | null;
}): string {
  const api = item.descricaoModelo?.trim();
  if (api) return api;
  return formatarDescricaoModeloVeiculo(item.fabricanteNome, item.modeloNome);
}