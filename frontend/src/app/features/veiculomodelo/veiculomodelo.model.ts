export interface VeiculoModelo {
  idVeiculoModelo?: number;
  nome?: string;
  idVeiculoFabricante?: number;
  idVeiculoTipo?: number;
  veiculoFabricanteNome?: string | null;
  veiculoTipoNome?: string | null;
  ativo?: boolean;
}

export interface VeiculoModeloCreateRequest {
  nome?: string;
  idVeiculoFabricante?: number;
  idVeiculoTipo?: number;
  confirmarRestauracao?: boolean;
}

export interface VeiculoModeloUpdateRequest {
  nome?: string;
  idVeiculoFabricante?: number;
  idVeiculoTipo?: number;
  ativo?: boolean;
}