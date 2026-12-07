export interface ChamadoResumo {
  idChamado: number;
  protocolo: string;
  assunto: string;
  /** Presente apenas na listagem administrativa. */
  solicitanteNome?: string | null;
  categoriaNome: string;
  situacao: number;
  visibilidade: number;
  dataHoraAbertura: string;
  dataHoraUltimaMovimentacao: string;
  reaberturaPendente: boolean;
  seguindo: boolean;
  ehAutor: boolean;
  localProblema?: string | null;
}

export interface ChamadoAutor {
  idPessoa: number;
  nome: string;
  idVinculo: number;
  unidadeExibicao?: string | null;
}

export interface ChamadoSolicitanteOpcao {
  idVinculo: number;
  idPessoa: number;
  nome: string;
  linhaSecundaria?: string | null;
}

export interface ChamadoAcoes {
  podeCancelar: boolean;
  podeComplementar: boolean;
  podeConfirmarRecebimento: boolean;
  podeAtualizarAdmin: boolean;
  podeAlterarVisibilidade: boolean;
  podeFinalizar: boolean;
  podeCancelarAdmin: boolean;
  podeSeguir: boolean;
  podeDeixarDeSeguir: boolean;
  podeSolicitarReabertura: boolean;
  podeDecidirReabertura: boolean;
}

export interface ChamadoAnexo {
  idChamadoAnexo: number;
  ordem: number;
}

export interface ChamadoHistoricoItem {
  idChamadoHistorico: number;
  tipoHistorico: string;
  dataHora: string;
  conteudo?: string | null;
  situacaoAnterior?: number | null;
  situacaoNova?: number | null;
  visibilidadeAnterior?: number | null;
  visibilidadeNova?: number | null;
  atorExibicao?: string | null;
  atorEhAdministracao: boolean;
  anexos: ChamadoAnexo[];
}

export interface ChamadoDetalhe extends ChamadoResumo {
  descricao: string;
  idCategoriaChamado: number;
  idUnidade?: number | null;
  idBloco?: number | null;
  unidadeExibicao?: string | null;
  blocoNome?: string | null;
  abertoPelaAdministracao: boolean;
  idChamadoHistoricoReaberturaPendente?: number | null;
  autor?: ChamadoAutor | null;
  historico: ChamadoHistoricoItem[];
  acoes: ChamadoAcoes;
}

export interface AbrirChamadoMoradorRequest {
  idCategoriaChamado: number;
  assunto: string;
  descricao: string;
  localProblema: string;
  visibilidade: number;
  idVinculoAutor: number;
}

export interface AbrirChamadoAdminRequest extends AbrirChamadoMoradorRequest {
  idUnidade?: number | null;
  idBloco?: number | null;
}

export interface ChamadoFiltroAdmin {
  page?: number;
  pageSize?: number;
  protocolo?: string | null;
  idPessoaAutor?: number | null;
  idCategoriaChamado?: number | null;
  situacao?: number | null;
  periodoDe?: string | null;
  periodoAte?: string | null;
  idBloco?: number | null;
  idUnidade?: number | null;
  reaberturaPendente?: boolean | null;
}

export interface ChamadoOpcoesVisibilidade {
  podePrivado: boolean;
  podePublicoBloco: boolean;
  podePublicoCondominio: boolean;
  idBlocoPadrao?: number | null;
}

export interface ChamadoAberturaResult {
  idChamado: number;
  protocolo: string;
  idChamadoHistorico: number;
}

export interface ChamadoNotificacaoDestinatarios {
  idPerfis: number[];
  idPessoas: number[];
  pessoas?: ChamadoNotificacaoCandidato[];
}

export interface ChamadoNotificacaoCandidato {
  idPessoa: number;
  nome: string;
  linhaSecundaria?: string | null;
}

export interface CategoriaChamadoResumoMorador {
  idCategoriaChamado: number;
  nome: string;
  ordem: number;
}