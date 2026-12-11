import { APP_BANNER_FORMATO, APP_BANNER_SITUACAO } from './app-banner.model';

export const APP_BANNER_SITUACAO_OPCOES = [
  { valor: null as number | null, rotulo: 'Todas' },
  { valor: APP_BANNER_SITUACAO.agendado, rotulo: 'Agendado' },
  { valor: APP_BANNER_SITUACAO.vigente, rotulo: 'Vigente' },
  { valor: APP_BANNER_SITUACAO.inativo, rotulo: 'Inativo' },
  { valor: APP_BANNER_SITUACAO.arquivado, rotulo: 'Arquivado' },
];

export function rotuloSituacaoBanner(situacao: number): string {
  switch (situacao) {
    case APP_BANNER_SITUACAO.agendado:
      return 'Agendado';
    case APP_BANNER_SITUACAO.vigente:
      return 'Vigente';
    case APP_BANNER_SITUACAO.inativo:
      return 'Inativo';
    case APP_BANNER_SITUACAO.arquivado:
      return 'Arquivado';
    default:
      return '—';
  }
}

export function classeBadgeSituacaoBanner(situacao: number): string {
  switch (situacao) {
    case APP_BANNER_SITUACAO.vigente:
      return 'lst-badge--sucesso';
    case APP_BANNER_SITUACAO.agendado:
      return 'lst-badge--info';
    case APP_BANNER_SITUACAO.inativo:
      return 'lst-badge--neutro';
    case APP_BANNER_SITUACAO.arquivado:
      return 'lst-badge--perigo';
    default:
      return 'lst-badge--neutro';
  }
}

/** Valor de picker = 1 (modelo personalizado) ou 3 (arte). DB mantém 1=modelo, 2=foto lateral, 3=arte. */
export const FORMATO_OPCOES = [
  { valor: APP_BANNER_FORMATO.modeloPronto, rotulo: 'Modelo personalizado' },
  { valor: APP_BANNER_FORMATO.arteCompleta, rotulo: 'Arte completa' },
];

export const FORMATO_OPCOES_DETALHE = [
  {
    valor: APP_BANNER_FORMATO.modeloPronto,
    rotulo: 'Modelo personalizado',
    descricao: 'Textos, estilos Clássico/Clean/Moderno, cor de destaque e ícone ou imagem lateral.',
  },
  {
    valor: APP_BANNER_FORMATO.arteCompleta,
    rotulo: 'Arte completa',
    descricao:
      'Peça gráfica em tela cheia no carrossel, sem textos do sistema. Recomendado: 1200×412 px (proporção ~2,9:1).',
  },
];

export const LATERAL_MODO_OPCOES = [
  {
    valor: 'icone' as const,
    rotulo: 'Ícone',
    descricao: 'Categoria ou ícone personalizado.',
  },
  {
    valor: 'imagem' as const,
    rotulo: 'Imagem',
    descricao: 'Upload na faixa lateral (~27%).',
  },
];

/**
 * Slot do banner na prévia do editor (mesma regra de `AppBannerPreviewComponent`).
 * Flutter usa altura ≈ clamp(larguraViewport×0,30; 100–112) com largura útil menor (padding lateral).
 */
export const BANNER_PREVIEW_SLOT = {
  larguraRefPx: 256,
  fatorAltura: 0.3,
  alturaMinPx: 100,
  alturaMaxPx: 112,
} as const;

export function bannerPreviewSlotAlturaPx(
  larguraRefPx: number = BANNER_PREVIEW_SLOT.larguraRefPx,
): number {
  const { fatorAltura, alturaMinPx, alturaMaxPx } = BANNER_PREVIEW_SLOT;
  return Math.min(alturaMaxPx, Math.max(alturaMinPx, Math.round(larguraRefPx * fatorAltura)));
}

/** Largura ÷ altura do slot na prévia Angular (miniaturas do picker de formato). */
export function bannerPreviewSlotAspectRatio(
  larguraRefPx: number = BANNER_PREVIEW_SLOT.larguraRefPx,
): number {
  return larguraRefPx / bannerPreviewSlotAlturaPx(larguraRefPx);
}

/** Dimensões de referência alinhadas ao carrossel Flutter (`HomeLayout.bannerHeight` 100–116 lógicos). */
export const BANNER_ARTE_CARROSSEL = {
  larguraPx: 1200,
  alturaPx: 412,
  proporcaoTexto: '~2,9:1',
  rotuloDimensao: '1200×412 px (~2,9:1)',
} as const;

/** Faixa lateral no modelo personalizado — 27% de 1200 × 412 px (largura × altura do banner). */
export const BANNER_LATERAL_FAIXA = {
  larguraPx: 324,
  alturaPx: 412,
  fracaoLarguraBanner: 0.27,
  proporcaoTexto: '~0,79:1',
  rotuloDimensao: '324×412 px (~0,79:1)',
} as const;

export function rotuloFormatoBanner(formato: number): string {
  if (formato === APP_BANNER_FORMATO.arteCompleta) return 'Arte completa';
  return 'Modelo personalizado';
}

export function lateralModoFromFormatoDb(formato: number): 'icone' | 'imagem' {
  return formato === APP_BANNER_FORMATO.fotoPersonalizada ? 'imagem' : 'icone';
}

export function formatoDbFromEditor(
  formatoPicker: number,
  lateralModo: 'icone' | 'imagem',
): number {
  if (formatoPicker === APP_BANNER_FORMATO.arteCompleta) {
    return APP_BANNER_FORMATO.arteCompleta;
  }
  return lateralModo === 'imagem'
    ? APP_BANNER_FORMATO.fotoPersonalizada
    : APP_BANNER_FORMATO.modeloPronto;
}

export function formatoPickerFromDb(formatoDb: number): number {
  return formatoDb === APP_BANNER_FORMATO.arteCompleta
    ? APP_BANNER_FORMATO.arteCompleta
    : APP_BANNER_FORMATO.modeloPronto;
}

export function isFormatoModeloDb(formato: number): boolean {
  return (
    formato === APP_BANNER_FORMATO.modeloPronto
    || formato === APP_BANNER_FORMATO.fotoPersonalizada
  );
}

/** Recomendações de exibição no card (limites do banco permanecem nos maxlength). */
export const BANNER_TEXTO_RECOMENDADO = {
  titulo: 48,
  subtitulo: 72,
  rotuloAcao: 24,
} as const;

export const BANNER_NOTIFICACAO_MSG_INSTITUCIONAL =
  'Há um novo destaque publicado no condomínio (mobile e painel Início).';

export const CATEGORIA_OPCOES = [
  { valor: 1, rotulo: 'Comunicado' },
  { valor: 2, rotulo: 'Assembleia' },
  { valor: 3, rotulo: 'Manutenção' },
  { valor: 4, rotulo: 'Eventos' },
  { valor: 5, rotulo: 'Atenção' },
  { valor: 6, rotulo: 'Segurança' },
  { valor: 7, rotulo: 'Área de lazer' },
  { valor: 8, rotulo: 'Personalizado' },
];

export const ESTILO_OPCOES = [
  { valor: 1, rotulo: 'Clássico' },
  { valor: 2, rotulo: 'Clean' },
  { valor: 3, rotulo: 'Moderno' },
];

export const ESTILO_OPCOES_DETALHE = [
  {
    valor: 1,
    rotulo: 'Clássico',
    descricao: 'Cor sólida, contraste forte e destaque objetivo.',
  },
  {
    valor: 2,
    rotulo: 'Clean',
    descricao: 'Visual leve, minimalista e elegante.',
  },
  {
    valor: 3,
    rotulo: 'Moderno',
    descricao: 'Degradê, elementos gráficos e botão em destaque.',
  },
];

export const TIPO_DESTINO_OPCOES = [
  { valor: 1, rotulo: 'Nenhuma ação' },
  { valor: 2, rotulo: 'Exibir detalhes' },
  { valor: 3, rotulo: 'Ampliar imagem' },
  { valor: 4, rotulo: 'Rota interna (app)' },
  { valor: 5, rotulo: 'Abrir um site' },
];

/** Conteúdo fixo das miniaturas de formato/estilo (demonstração editorial). */
export const BANNER_DEMO_CONTEUDO = {
  titulo: 'Piscina em manutenção',
  subtitulo: 'Retorno previsto em breve',
  rotuloAcao: 'Saiba mais',
  rotuloCategoria: 'Manutenção',
  codigoCategoria: 3,
  cor: '#0E7490',
  iconeLateral: 'settings',
} as const;

export const BANNER_DEMO_ASSETS = {
  lateral: 'assets/app-banner/demo/piscina-lateral.svg',
  arte: 'assets/app-banner/demo/piscina-arte.svg',
  /** Miniatura na aba Conteúdo (formato Arte completa). */
  arteFormatoPicker: 'assets/app-banner/demo/natal-arte-demo.svg',
  /** Miniaturas demonstrativas nos cards de formato (2,1:1 — slot efetivo na prévia do editor). */
  formatoThumbModelo: 'assets/app-banner/demo/formato-demo-modelo.svg',
  formatoThumbArte: 'assets/app-banner/demo/formato-demo-arte-lazer.png',
} as const;

/** Largura ÷ altura do banner na prévia do smartphone (medido no layout do editor, ~2,1:1). */
export const BANNER_FORMATO_THUMB_ASPECT = 2.1;

export const BANNER_DESTINO_AJUDA: Record<number, string> = {
  1: 'O banner permanece apenas visual no carrossel, sem ação ao toque.',
  2: 'Abre a tela de detalhes com a descrição completa do banner.',
  3: 'Amplia a imagem lateral ou a arte em tela cheia, conforme o formato.',
  4: 'Abre uma rota interna legada já configurada neste registro.',
  5: 'Abre o endereço informado no navegador do dispositivo.',
};

/** Modelos fixos (formato «Modelo pronto») — catálogo local conforme planejamento. */
export const MODELO_TEMPLATE_OPCOES = [
  { id: 'destaque-classico', rotulo: 'Destaque clássico' },
  { id: 'comunicado-soft', rotulo: 'Comunicado suave' },
  { id: 'evento-bold', rotulo: 'Evento em evidência' },
  { id: 'manutencao-tecnica', rotulo: 'Manutenção técnica' },
  { id: 'seguranca-alert', rotulo: 'Alerta de segurança' },
];

/** Amostras rápidas alinhadas à paleta Hug / destaques do app. */
export const BANNER_CORES_DESTAQUE = [
  '#0E7490',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#CA8A04',
  '#16A34A',
  '#475569',
];

export function iconeBannerCategoria(codigoCategoria: number): string {
  switch (codigoCategoria) {
    case 2:
      return 'calendar';
    case 3:
      return 'settings';
    case 4:
      return 'bell';
    case 5:
      return 'alert';
    case 6:
      return 'shield';
    case 7:
      return 'image';
    case 8:
      return 'rocket';
    default:
      return 'message-square';
  }
}

export const BANNER_ICONE_OPCOES = [
  { valor: '', rotulo: 'Automático (categoria)' },
  { valor: 'message-square', rotulo: 'Comunicado' },
  { valor: 'calendar', rotulo: 'Assembleia / evento' },
  { valor: 'settings', rotulo: 'Manutenção' },
  { valor: 'bell', rotulo: 'Eventos' },
  { valor: 'alert', rotulo: 'Atenção' },
  { valor: 'shield', rotulo: 'Segurança' },
  { valor: 'image', rotulo: 'Área de lazer' },
  { valor: 'rocket', rotulo: 'Personalizado' },
];