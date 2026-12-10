export interface AppBannerFramingValues {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export type AppBannerFramingChave = 'lateral' | 'arteCompleta';

export function lerEnquadramento(
  json: string | null | undefined,
  chave: AppBannerFramingChave,
): AppBannerFramingValues {
  const padrao: AppBannerFramingValues = { scale: 1, offsetX: 0, offsetY: 0 };
  if (!json?.trim()) return padrao;
  try {
    const root = JSON.parse(json) as Record<string, unknown>;
    const node = root[chave];
    if (!node || typeof node !== 'object') return padrao;
    const o = node as Record<string, unknown>;
    return {
      scale: typeof o['scale'] === 'number' ? o['scale'] : padrao.scale,
      offsetX: typeof o['offsetX'] === 'number' ? o['offsetX'] : padrao.offsetX,
      offsetY: typeof o['offsetY'] === 'number' ? o['offsetY'] : padrao.offsetY,
    };
  } catch {
    return padrao;
  }
}

export function gravarEnquadramento(
  json: string | null | undefined,
  chave: AppBannerFramingChave,
  valores: AppBannerFramingValues,
): string {
  let root: Record<string, unknown> = {};
  if (json?.trim()) {
    try {
      const parsed = JSON.parse(json);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        root = parsed as Record<string, unknown>;
      }
    } catch {
      root = {};
    }
  }
  root[chave] = {
    scale: valores.scale,
    offsetX: valores.offsetX,
    offsetY: valores.offsetY,
  };
  return JSON.stringify(root);
}

export function estiloEnquadramentoPreview(valores: AppBannerFramingValues): Record<string, string> {
  return {
    transform: `scale(${valores.scale}) translate(${valores.offsetX}%, ${valores.offsetY}%)`,
    transformOrigin: 'center center',
  };
}