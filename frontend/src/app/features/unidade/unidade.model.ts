export interface Unidade {
  idUnidade?: number;
  idCondominio?: number;
  idBloco?: number;
  numero?: number;
  idTipoUnidade?: number;
  idHidrometro?: number;
  /** Rótulo canônico da API ({Bloco} — Unidade {Número}, com fallback #id). */
  descricaoExibicao?: string;
}