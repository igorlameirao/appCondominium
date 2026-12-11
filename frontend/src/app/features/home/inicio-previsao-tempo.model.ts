export interface PrevisaoTempoPainel {
  disponivel: boolean;
  motivoIndisponivel?: string | null;
  fonte: string;
  municipio?: string | null;
  siglaUf?: string | null;
  temperaturaAtualC?: number | null;
  temperaturaMinimaC?: number | null;
  temperaturaMaximaC?: number | null;
  codigoSimbolo?: string | null;
  precipitacaoProximaHoraMm?: number | null;
  probabilidadePrecipitacaoPct?: number | null;
  atualizadoEmUtc?: string | null;
  validoAteUtc?: string | null;
  dadoDesatualizado: boolean;
}