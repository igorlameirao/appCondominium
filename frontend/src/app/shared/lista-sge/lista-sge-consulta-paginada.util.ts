import { PagedResult } from '../../core/models/paged-result';
import {
  EstadoConsultaLista,
  finalizarConsultaListaErro,
  finalizarConsultaListaSucesso,
} from './lista-sge-carregamento.util';
import {
  PedidoConsultaListaPaginada,
  SequenciaConsultaListaPaginada,
  respostaListaPaginadaCoerente,
} from './lista-sge-pagina.util';

/** Estado mínimo de uma listagem com consulta paginada homologada. */
export interface HostConsultaPaginadaLista<T> extends EstadoConsultaLista {
  paged: PagedResult<T> | null;
  page: number;
  pageSize: number;
  sequenciaConsulta: SequenciaConsultaListaPaginada;
}

/**
 * Aplica resposta válida: atualiza registros, página e tamanho exibidos em conjunto.
 * Ignora respostas obsoletas ou incoerentes (preserva o estado anterior).
 */
export function processarSucessoConsultaPaginada<T>(
  host: HostConsultaPaginadaLista<T>,
  pedido: PedidoConsultaListaPaginada,
  resposta: PagedResult<T>,
): void {
  if (!host.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
  if (!respostaListaPaginadaCoerente(pedido, resposta)) return;
  host.paged = resposta;
  host.page = resposta.page;
  host.pageSize = resposta.pageSize;
  finalizarConsultaListaSucesso(host);
}

/** Erro: encerra loading sem alterar registros nem paginação exibida. */
export function processarErroConsultaPaginada(
  host: HostConsultaPaginadaLista<unknown>,
  pedido: PedidoConsultaListaPaginada,
  erro: unknown,
  fallback?: string,
): void {
  if (!host.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
  finalizarConsultaListaErro(host, erro, fallback);
}