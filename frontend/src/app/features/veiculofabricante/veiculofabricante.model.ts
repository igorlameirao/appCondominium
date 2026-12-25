export interface VeiculoFabricante {
  idVeiculoFabricante?: number;
  nome?: string;
  ativo?: boolean;
}

export interface VeiculoFabricanteCreateRequest {
  nome?: string;
  confirmarRestauracao?: boolean;
}

export interface VeiculoFabricanteUpdateRequest {
  nome?: string;
  ativo?: boolean;
}