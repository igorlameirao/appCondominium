import {
  EstadoCarregamentoLista,
  finalizarCarregamentoListaErro,
  finalizarCarregamentoListaSucesso,
  iniciarCarregamentoLista,
} from './lista-sge-erro.util';

export type MotivoConsultaLista =
  | 'inicial'
  | 'filtrar'
  | 'limpar'
  | 'paginar'
  | 'redimensionar';

export interface EstadoConsultaLista extends EstadoCarregamentoLista {
  motivoConsulta?: MotivoConsultaLista | null;
  possuiResultadosAnteriores?: boolean;
}

export function iniciarConsultaLista(
  estado: EstadoConsultaLista,
  motivo: MotivoConsultaLista,
): void {
  iniciarCarregamentoLista(estado);
  estado.motivoConsulta = motivo;
}

export function finalizarConsultaListaSucesso(estado: EstadoConsultaLista): void {
  finalizarCarregamentoListaSucesso(estado);
  estado.motivoConsulta = null;
  estado.possuiResultadosAnteriores = true;
}

export function finalizarConsultaListaErro(
  estado: EstadoConsultaLista,
  erro: unknown,
  fallback?: string,
): void {
  finalizarCarregamentoListaErro(estado, erro, fallback);
  estado.motivoConsulta = null;
}

/**
 * Consultas concorrentes: só redimensionamento automático do viewport
 * pode disparar nova carga enquanto outra consulta está em andamento.
 */
export function podeDispararConsulta(
  estado: EstadoConsultaLista,
  motivo: MotivoConsultaLista,
): boolean {
  if (!estado.loading) return true;
  return motivo === 'redimensionar';
}

/** Opacidade/interação na grade apenas ao atualizar resultados já exibidos. */
export function gradeListaEmAtualizacao(estado: EstadoConsultaLista): boolean {
  return !!estado.loading && !!estado.possuiResultadosAnteriores;
}

/** Indicador centralizado na área vazia (primeira carga sem registros anteriores). */
export function indicadorListaModoVazio(estado: EstadoConsultaLista): boolean {
  return !!estado.loading && !estado.possuiResultadosAnteriores;
}

/** Indicador em sobreposição local sobre o corpo da grade (atualização). */
export function indicadorListaModoSobreposicao(estado: EstadoConsultaLista): boolean {
  return gradeListaEmAtualizacao(estado);
}

export function rotuloAreaLista(estado: EstadoConsultaLista): string {
  return estado.possuiResultadosAnteriores
    ? 'Atualizando resultados...'
    : 'Carregando registros...';
}

export function rotuloBotaoFiltrar(estado: EstadoConsultaLista): string {
  return estado.loading && estado.motivoConsulta === 'filtrar' ? 'Filtrando...' : 'Filtrar';
}

export function rotuloBotaoLimpar(estado: EstadoConsultaLista): string {
  return estado.loading && estado.motivoConsulta === 'limpar' ? 'Limpando...' : 'Limpar';
}

export function botoesFiltroDesabilitados(estado: EstadoConsultaLista): boolean {
  return !!estado.loading;
}