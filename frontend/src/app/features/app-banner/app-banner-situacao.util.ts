import { APP_BANNER_SITUACAO } from './app-banner.model';

export function podeDesativarBanner(situacao: number): boolean {
  return situacao === APP_BANNER_SITUACAO.vigente || situacao === APP_BANNER_SITUACAO.agendado;
}

export function podeReativarBanner(situacao: number): boolean {
  return situacao === APP_BANNER_SITUACAO.inativo;
}

export function situacaoBannerDestinoReativar(): number {
  return APP_BANNER_SITUACAO.vigente;
}

export function situacaoBannerDestinoDesativar(): number {
  return APP_BANNER_SITUACAO.inativo;
}

export function descricaoConfirmarSituacaoBanner(titulo: string, desativar: boolean): string {
  if (desativar) {
    return `O banner «${titulo}» deixará de aparecer no mobile e no painel Início. A vigência cadastrada será preservada.`;
  }
  return `O banner «${titulo}» volta a respeitar a vigência cadastrada. As notificações de primeira publicação não serão reenviadas.`;
}

export function descricaoResumoSituacaoBanner(situacao: number): string {
  switch (situacao) {
    case APP_BANNER_SITUACAO.agendado:
      return 'Aguardando o início da vigência para aparecer no mobile e no painel Início.';
    case APP_BANNER_SITUACAO.vigente:
      return 'Visível nos carrosséis do mobile e do painel Início para o público definido.';
    case APP_BANNER_SITUACAO.inativo:
      return 'Fora do carrossel; a vigência permanece cadastrada para reativação.';
    case APP_BANNER_SITUACAO.arquivado:
      return 'Encerrado; disponível somente para consulta e duplicação.';
    default:
      return '';
  }
}