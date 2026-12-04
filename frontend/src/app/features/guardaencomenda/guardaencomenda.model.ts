export interface MoradorEncomendaContagens {
  pendentes: number;
  retiradas: number;
}

export interface PortariaEncomendaContagens {
  pendentes: number;
}

export interface EncomendaAutorizacaoVigenteResumo {
  idReferencia: number;
  tipo: number;
  nomeAutorizado: string;
}

export interface GuardaEncomendaResumo {
  idGuardaEncomenda: number;
  codigoEncomenda?: string;
  situacao?: number;
  idUnidade?: number;
  idVinculoDestinatario?: number;
  dataHoraEntrada?: string;
  dataHoraRetirada?: string;
  transportadora?: string;
  codigoRastreio?: string;
  idLocal?: number;
  rotuloLocalArmazenamento?: string;
  possuiPassaporteDigitalAtivo?: boolean;
  idPassaporteRetiradaAtivo?: number;
  autorizacoesVigentes?: EncomendaAutorizacaoVigenteResumo[];
}

export interface GuardaEncomendaDetalhe extends GuardaEncomendaResumo {
  idLocal?: number;
  chaveFotoEncomenda?: string;
  tipoRetirante?: number;
  nomeRetirante?: string;
  documentoRetirante?: string;
  metodoValidacao?: number;
  idAutorizacaoRetirada?: number;
  idPessoaEntrada?: number;
  idPessoaFuncionarioRetirada?: number;
}

export interface ReceberEncomendaRequest {
  idUnidade: number;
  idVinculoDestinatario: number;
  idLocal?: number;
  transportadora?: string;
  codigoRastreio?: string;
  chaveFotoEncomenda?: string;
}

export interface RetirarEncomendaManualRequest {
  tipoRetirante: number;
  nomeRetirante?: string;
  nomeAutorizadoReferencia?: string;
  documentoRetirante: string;
  idAutorizacaoRetirada?: number;
}

export interface RetirarEncomendaManualLoteRequest {
  idsGuardaEncomenda: number[];
  tipoRetirante: number;
  nomeRetirante: string;
  nomeAutorizadoReferencia?: string;
  documentoRetirante: string;
  idAutorizacaoRetirada?: number;
}

export interface RetirarEncomendaManualLoteResponse {
  idsGuardaEncomendaRetiradas: number[];
}

export interface CriarAutorizacaoRetiradaRequest {
  tipoAutorizacao: number;
  idGuardaEncomenda?: number;
  idVinculoConcedente: number;
  idPessoaTerceiro?: number;
  nomeTerceiro: string;
  dataValidade?: string;
}

export interface CriarAutorizacoesPontuaisRetiradaRequest {
  idVinculoConcedente: number;
  idPessoaTerceiro?: number;
  nomeTerceiro: string;
  idsGuardaEncomenda: number[];
}

export interface PessoaAutorizacaoRetiradaLookup {
  idPessoa: number;
  nome: string;
  identificacaoSecundaria?: string;
}

export interface MoradorAutorizacaoDetalhe {
  idAutorizacaoReferencia: number;
  tipoAutorizacao: number;
  idVinculoConcedente: number;
  idPessoaTerceiro?: number;
  nomeTerceiro?: string;
  situacaoAgregada?: number;
  dataCriacao?: string;
  dataValidade?: string;
  dataRevogacao?: string;
  idPessoaCriador?: number;
  podeEditar: boolean;
  nomeTerceiroBloqueado: boolean;
  idsAutorizacaoAtivasPassaporte: number[];
  encomendas: AutorizacaoEncomendaVinculoMorador[];
  historico: EncomendaEvento[];
}

export interface AutorizacaoEncomendaVinculoMorador {
  idAutorizacaoRetirada?: number;
  idGuardaEncomenda: number;
  codigoEncomenda?: string;
  situacaoAutorizacao?: number;
  situacaoEncomenda?: number;
  bloqueadaParaEdicao: boolean;
}

export interface EditarAutorizacaoPontualRequest {
  idAutorizacaoReferencia: number;
  nomeTerceiro?: string;
  idsGuardaEncomenda: number[];
}

export interface EditarAutorizacaoPermanenteRequest {
  dataValidade?: string;
  semDataTermino: boolean;
}

export interface EmitirPassaporteRetiradaRequest {
  idsAutorizacao?: number[];
  idAutorizacao?: number;
  idsGuardaEncomenda?: number[];
  nomeTerceiro?: string;
  validadeHoras: number;
}

export interface PassaporteRetiradaEmitido {
  idPassaporteRetirada: number;
  credencial: string;
  dataEmissao: string;
  dataValidade: string;
  tipoVinculo?: number;
  nomeTerceiroExibicao?: string;
  idVinculoConcedente?: number;
  encomendas?: PassaporteEncomendaElegivel[];
}

export interface PassaporteRetiradaConsultaMorador extends PassaporteRetiradaEmitido {
  situacao: number;
}

export interface PassaporteRetiradaResumoMorador {
  idPassaporteRetirada: number;
  tipoVinculo: number;
  situacao: number;
  dataValidade?: string;
  idAutorizacaoRetirada?: number;
  nomeTerceiroExibicao?: string;
  quantidadeEncomendasElegiveis?: number;
  idsGuardaEncomendaElegiveis?: number[];
}

export interface EncomendaAutorizacaoRetirada {
  idAutorizacaoRetirada?: number;
  idCondominio?: number;
  tipoAutorizacao?: number;
  idGuardaEncomenda?: number;
  idVinculoConcedente?: number;
  idPessoaTerceiro?: number;
  nomeTerceiro?: string;
  situacao?: number;
  dataCriacao?: string;
  idPessoaCriador?: number;
  dataValidade?: string;
  dataRevogacao?: string;
}

export interface EncomendaEvento {
  idEncomendaEvento: number;
  tipoEvento?: string;
  dataHoraEvento?: string;
  idPessoaAtor?: number;
  idVinculoAtor?: number;
  detalhe?: string;
  nomeResponsavel?: string;
}

export interface MoradorUnidadeLookup {
  idVinculo: number;
  idPessoa: number;
  nome?: string;
}

export interface ValidarPassaporteRetiradaRequest {
  credencial: string;
}

export interface PassaporteEncomendaElegivel {
  idGuardaEncomenda: number;
  codigoEncomenda?: string;
  idUnidade?: number;
  transportadora?: string;
  idAutorizacaoRetirada?: number;
}

export interface ValidarPassaporteRetiradaResponse {
  sessaoValidacao: string;
  dataExpiracaoSessao: string;
  nomeTerceiroExibicao?: string;
  idUnidade?: number;
  rotuloUnidade?: string;
  tipoVinculo: number;
  encomendasElegiveis: PassaporteEncomendaElegivel[];
}

export interface ConfirmarRetiradaPassaporteRequest {
  sessaoValidacao: string;
  idsGuardaEncomenda: number[];
  tipoRetirante: number;
  nomeRetirante?: string;
  documentoRetirante?: string;
}

/** Entidade gerada — não usar na portaria operacional (Fase 2). */
export interface GuardaEncomenda extends GuardaEncomendaDetalhe {
  idCondominio?: number;
}