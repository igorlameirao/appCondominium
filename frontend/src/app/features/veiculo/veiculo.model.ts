export interface VeiculoLista {
  idVeiculo: number;
  placa: string;
  idUnidade?: number | null;
  unidadeRotulo?: string | null;
  idVeiculoModelo: number;
  modeloNome: string;
  fabricanteNome: string;
  descricaoModelo?: string;
  tipoNome: string;
  cor: number;
  ativo: boolean;
  presente: boolean;
}

export interface VeiculoDetalhe extends VeiculoLista {
  idMovimentacaoAberta?: number | null;
}

export interface VeiculoCreateRequest {
  placa: string;
  idUnidade?: number | null;
  idVeiculoModelo: number;
  cor: number;
  ativo?: boolean;
  confirmarRestauracao?: boolean;
}

export interface VeiculoUpdateRequest {
  placa: string;
  idUnidade?: number | null;
  idVeiculoModelo: number;
  cor: number;
  ativo: boolean;
}

export interface Vaga {
  idVaga: number;
  codigoVaga: string;
  idUnidade?: number | null;
  unidadeRotulo?: string | null;
  status: number;
}

export interface VagaSaveRequest {
  codigoVaga: string;
  idUnidade?: number | null;
  status: number;
}

export interface VeiculoConfig {
  modoControleLimiteVagas: number;
  mensagemAlertaLimiteUnidadeVeiculo?: string | null;
  mensagemBloqueioLimiteUnidadeVeiculo?: string | null;
  mensagemAlertaCapacidadeGeralVeiculo?: string | null;
}

export interface VeiculoAlertaLimiteUnidade {
  unidadeRotulo: string;
  limiteVagas?: number | null;
  veiculosPresentesUnidade: number;
  mensagemPersonalizada: boolean;
}

export interface VeiculoAlertaCapacidadeGeral {
  capacidadeGeral: number;
  veiculosPresentesGeral: number;
  mensagemPersonalizada: boolean;
}

export interface VeiculoAcessoPesquisa {
  codigo: string;
  mensagem: string;
  veiculo?: VeiculoDetalhe | null;
  exigeCadastro?: boolean;
  exigeConfirmacao?: boolean;
  alertaLimiteUnidade?: VeiculoAlertaLimiteUnidade | null;
  alertaCapacidadeGeral?: VeiculoAlertaCapacidadeGeral | null;
}

export interface VeiculoEntradaRequest {
  idVeiculo: number;
  finalidadeEntrada: number;
  idUnidade?: number | null;
  confirmarAlertaUnidade?: boolean;
  confirmarAlertaCapacidade?: boolean;
  confirmarLiberacaoExcepcional?: boolean;
}

export interface VeiculoSaidaRequest {
  idVeiculoMovimentacao: number;
}

export interface VeiculoSaidaAvulsaRequest {
  idVeiculo: number;
  finalidadeEntrada: number;
  idUnidade?: number | null;
  confirmarSaidaAvulsa: boolean;
}

export interface VeiculoCancelamentoRequest {
  justificativa: string;
}

export interface Presente {
  idVeiculoMovimentacao: number;
  idVeiculo: number;
  placa: string;
  idUnidade?: number | null;
  unidadeRotulo?: string | null;
  dataHoraEntrada: string;
  finalidadeEntrada: number;
  tipoNome?: string;
  descricaoModelo?: string;
  cor?: number;
}

export interface VeiculoPainel {
  presentesTotal: number;
  capacidadeGeral?: number | null;
  modoControleLimiteVagas: number;
}

export interface VeiculoPainelOperacional {
  painel: VeiculoPainel;
  presentes: Presente[];
}

export interface VeiculoHistoricoDetalhe {
  idVeiculoMovimentacao: number;
  idVeiculo: number;
  placa: string;
  idUnidade?: number | null;
  unidadeRotulo?: string | null;
  dataHoraEntrada?: string | null;
  dataHoraSaida: string;
  finalidadeEntrada: number;
  saidaAvulsa: boolean;
  responsavelEntradaRotulo?: string | null;
  responsavelSaidaRotulo?: string | null;
  tipoNome?: string;
  descricaoModelo?: string;
  cor?: number | null;
}

export interface VeiculoHistorico {
  idVeiculoMovimentacao: number;
  idVeiculo: number;
  placa: string;
  idUnidade?: number | null;
  unidadeRotulo?: string | null;
  dataHoraEntrada?: string | null;
  dataHoraSaida: string;
  finalidadeEntrada: number;
  saidaAvulsa: boolean;
  /** Elegibilidade de cancelamento de saída (validação definitiva na API). */
  podeCancelarSaida?: boolean;
  tipoNome?: string;
  descricaoModelo?: string;
  cor?: number | null;
}

export interface VeiculoTipoLookup {
  idVeiculoTipo: number;
  nome: string;
}

export interface VeiculoFabricanteLookup {
  idVeiculoFabricante: number;
  nome: string;
}

export interface VeiculoModeloLookup {
  idVeiculoModelo: number;
  nome: string;
  idVeiculoFabricante: number;
  idVeiculoTipo: number;
}