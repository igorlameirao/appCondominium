import {
  APP_BANNER_FORMATO,
  APP_BANNER_TIPO_DESTINO,
  AppBannerAtivoItem,
} from '../app-banner/app-banner.model';
import {
  CATEGORIA_OPCOES,
  iconeBannerCategoria,
} from '../app-banner/app-banner.constants';
import {
  estiloEnquadramentoPreview,
  lerEnquadramento,
} from '../app-banner/app-banner-framing.util';
import { sanitizarHtmlBanner } from '../app-banner/app-banner-html-sanitize.util';
import { InicioBannerViewModel } from './inicio-banner.model';

const COR_PADRAO = '#0e7490';
const COR_MODERNO_SEC = '#7c3aed';

export function mapAtivoParaInicioBanner(dto: AppBannerAtivoItem): InicioBannerViewModel {
  const cor = (dto.corDestaque ?? '').trim() || COR_PADRAO;
  const codigoIcone = (dto.codigoIcone ?? '').trim();
  const enq = dto.enquadramentoImagemJson ?? null;
  const framingArte = lerEnquadramento(enq, 'arteCompleta');
  const arteFramingAtivo =
    framingArte.scale !== 1 || framingArte.offsetX !== 0 || framingArte.offsetY !== 0;
  const rotuloAcao = (dto.rotuloAcao ?? '').trim();
  const tipoDestino = dto.tipoDestino ?? APP_BANNER_TIPO_DESTINO.nenhuma;

  return {
    idBanner: dto.idBanner,
    formato: dto.formato,
    titulo: dto.titulo ?? '',
    subtitulo: (dto.subtitulo ?? '').trim(),
    rotuloAcao,
    descricaoCompletaHtml: sanitizarHtmlBanner(dto.descricaoCompleta),
    codigoCategoria: dto.codigoCategoria,
    estiloVisual: dto.estiloVisual ?? 1,
    codigoIcone,
    corDestaque: cor,
    enquadramentoImagemJson: enq,
    ordemPrioridade: dto.ordemPrioridade ?? 0,
    versaoConteudo: dto.versaoConteudo ?? 1,
    tipoDestino,
    destinoPayload: dto.destinoPayload ?? null,
    temImagemLateral: dto.temImagemLateral === true,
    temArteCompleta: dto.temArteCompleta === true,
    dataFimUtc: dto.dataFim ? new Date(dto.dataFim) : null,
    rotuloCategoria:
      CATEGORIA_OPCOES.find(c => c.valor === dto.codigoCategoria)?.rotulo ?? 'Destaque',
    iconeSubtitulo: codigoIcone || iconeBannerCategoria(dto.codigoCategoria),
    iconeLateral: codigoIcone || iconeBannerCategoria(dto.codigoCategoria),
    corSecundaria: dto.estiloVisual === 3 ? COR_MODERNO_SEC : cor,
    urlLateral: null,
    urlArte: null,
    estiloLateral: estiloEnquadramentoPreview(lerEnquadramento(enq, 'lateral')),
    estiloArte: estiloEnquadramentoPreview(framingArte),
    arteUsarContain: !arteFramingAtivo,
    exibirAcao:
      tipoDestino !== APP_BANNER_TIPO_DESTINO.nenhuma && rotuloAcao.length > 0,
    isArteCompleta: dto.formato === APP_BANNER_FORMATO.arteCompleta,
  };
}

export function filtrarBannersVigentes(
  banners: InicioBannerViewModel[],
  agoraUtc = new Date(),
): InicioBannerViewModel[] {
  return banners.filter(b => {
    if (!b.dataFimUtc) return true;
    return b.dataFimUtc.getTime() > agoraUtc.getTime();
  });
}

export function ordenarBanners(banners: InicioBannerViewModel[]): InicioBannerViewModel[] {
  return [...banners].sort((a, b) => a.ordemPrioridade - b.ordemPrioridade);
}