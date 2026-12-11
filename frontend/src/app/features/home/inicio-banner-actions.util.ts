import { Router } from '@angular/router';
import { APP_BANNER_TIPO_DESTINO } from '../app-banner/app-banner.model';
import { InicioBannerViewModel } from './inicio-banner.model';

export type InicioBannerAcao =
  | { kind: 'detalhes'; titulo: string; html: string }
  | { kind: 'ampliar'; url: string; titulo: string }
  | null;

export function resolverAcaoBanner(
  banner: InicioBannerViewModel,
): InicioBannerAcao {
  switch (banner.tipoDestino) {
    case APP_BANNER_TIPO_DESTINO.detalhes:
      if (!banner.descricaoCompletaHtml) return null;
      return {
        kind: 'detalhes',
        titulo: banner.titulo,
        html: banner.descricaoCompletaHtml,
      };
    case APP_BANNER_TIPO_DESTINO.ampliarImagem: {
      const url = banner.isArteCompleta ? banner.urlArte : banner.urlLateral;
      if (!url) return null;
      return { kind: 'ampliar', url, titulo: banner.titulo };
    }
    default:
      return null;
  }
}

export function executarDestinoBanner(
  banner: InicioBannerViewModel,
  router: Router,
  handlers: {
    detalhes: (acao: Extract<InicioBannerAcao, { kind: 'detalhes' }>) => void;
    ampliar: (acao: Extract<InicioBannerAcao, { kind: 'ampliar' }>) => void;
  },
): void {
  switch (banner.tipoDestino) {
    case APP_BANNER_TIPO_DESTINO.nenhuma:
      return;
    case APP_BANNER_TIPO_DESTINO.detalhes: {
      const acao = resolverAcaoBanner(banner);
      if (acao?.kind === 'detalhes') handlers.detalhes(acao);
      return;
    }
    case APP_BANNER_TIPO_DESTINO.ampliarImagem: {
      const acao = resolverAcaoBanner(banner);
      if (acao?.kind === 'ampliar') handlers.ampliar(acao);
      return;
    }
    case APP_BANNER_TIPO_DESTINO.rotaInterna:
      abrirRotaInterna(banner.destinoPayload, router);
      return;
    case APP_BANNER_TIPO_DESTINO.linkExterno:
      abrirLinkExterno(banner.destinoPayload);
      return;
    default:
      return;
  }
}

function abrirRotaInterna(payload: string | null, router: Router): void {
  if (!payload?.trim()) return;
  try {
    const map = JSON.parse(payload) as Record<string, unknown>;
    const rota = (map['rota'] ?? map['path']) as string | undefined;
    if (!rota?.trim()) return;
    const path = rota.startsWith('/') ? rota : `/${rota}`;
    void router.navigateByUrl(path);
  } catch {
    /* ignora payload inválido */
  }
}

function abrirLinkExterno(payload: string | null): void {
  if (!payload?.trim()) return;
  let url: string | undefined;
  try {
    const map = JSON.parse(payload) as Record<string, unknown>;
    url = (map['url'] ?? map['link']) as string | undefined;
  } catch {
    url = payload.trim();
  }
  if (!url?.trim()) return;
  const href = url.match(/^https?:\/\//i) ? url : `https://${url}`;
  window.open(href, '_blank', 'noopener,noreferrer');
}