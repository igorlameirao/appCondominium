export const APP_BANNER_SITUACAO = {
  agendado: 1,
  vigente: 2,
  inativo: 3,
  arquivado: 4,
} as const;

export const APP_BANNER_FORMATO = {
  modeloPronto: 1,
  fotoPersonalizada: 2,
  arteCompleta: 3,
} as const;

export const APP_BANNER_CATEGORIA = {
  comunicado: 1,
  assembleia: 2,
  manutencao: 3,
  eventos: 4,
  atencao: 5,
  seguranca: 6,
  areaLazer: 7,
  personalizado: 8,
} as const;

export const APP_BANNER_ESTILO = {
  classico: 1,
  clean: 2,
  moderno: 3,
} as const;

export const APP_BANNER_TIPO_DESTINO = {
  nenhuma: 1,
  detalhes: 2,
  ampliarImagem: 3,
  rotaInterna: 4,
  linkExterno: 5,
} as const;

export type AppBannerImagemTipo = 'lateral' | 'arte-completa';

/** Resposta de `GET /api/app-banner/ativos` (morador / consumo no app e painel). */
export interface AppBannerAtivoItem {
  idBanner: number;
  formato: number;
  titulo: string;
  subtitulo?: string | null;
  rotuloAcao?: string | null;
  descricaoCompleta?: string | null;
  codigoCategoria: number;
  estiloVisual: number;
  codigoIcone?: string | null;
  corDestaque?: string | null;
  modeloTemplateId?: string | null;
  enquadramentoImagemJson?: string | null;
  dataInicio: string;
  dataFim?: string | null;
  ordemPrioridade: number;
  versaoConteudo: number;
  tipoDestino: number;
  destinoPayload?: string | null;
  temImagemLateral: boolean;
  temArteCompleta: boolean;
  midiaLateralObjectId?: string | null;
  midiaArteObjectId?: string | null;
}

export interface AppBannerAtivosMoradorResposta {
  revision: number;
  itens: AppBannerAtivoItem[];
}

export interface AppBannerListItem {
  idBanner: number;
  situacao: number;
  formato: number;
  titulo: string;
  codigoCategoria: number;
  dataInicio: string;
  dataFim?: string | null;
  ordemPrioridade: number;
  temImagemLateral: boolean;
  temArteCompleta: boolean;
  versaoConteudo: number;
  estiloVisual: number;
  codigoIcone?: string | null;
  corDestaque?: string | null;
}

export interface AppBannerDetalhe extends AppBannerListItem {
  subtitulo?: string | null;
  rotuloAcao?: string | null;
  descricaoCompleta?: string | null;
  estiloVisual: number;
  codigoIcone?: string | null;
  corDestaque?: string | null;
  modeloTemplateId?: string | null;
  enquadramentoImagemJson?: string | null;
  tipoDestino: number;
  destinoPayload?: string | null;
  segmentacaoAtiva: boolean;
  publicoAlvoPapeisJson?: string | null;
  publicoAlvoPerfisJson?: string | null;
  notificarPush: boolean;
  notificarEmail: boolean;
  notificacaoTitulo?: string | null;
  notificacaoMensagem?: string | null;
  idBannerOrigem?: number | null;
}

export interface AppBannerSalvarRequest {
  formato: number;
  titulo: string;
  subtitulo?: string | null;
  rotuloAcao?: string | null;
  descricaoCompleta?: string | null;
  codigoCategoria: number;
  estiloVisual: number;
  codigoIcone?: string | null;
  corDestaque?: string | null;
  modeloTemplateId?: string | null;
  enquadramentoImagemJson?: string | null;
  dataInicio: string;
  dataFim?: string | null;
  tipoDestino: number;
  destinoPayload?: string | null;
  segmentacaoAtiva: boolean;
  publicoAlvoPapeisJson?: string | null;
  publicoAlvoPerfisJson?: string | null;
  notificarPush: boolean;
  notificarEmail: boolean;
  notificacaoTitulo?: string | null;
  notificacaoMensagem?: string | null;
  uploadSessaoGuid?: string | null;
  confirmarChavesStaging?: boolean;
}

export interface AppBannerListarResultado {
  itens: AppBannerListItem[];
  total: number;
  pagina: number;
  tamanhoPagina: number;
}

export interface AppBannerOrdenacaoItem {
  idBanner: number;
  ordemPrioridade: number;
}