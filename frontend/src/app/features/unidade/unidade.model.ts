export interface Unidade {
  idUnidade?: number;
  idCondominio?: number;
  idBloco?: number;
  numero?: number;
  idTipoUnidade?: number;
  idHidrometro?: number;
  quantidadeVagas?: number | null;
  blocoDescricao?: string | null;
  tipoUnidadeDescricao?: string | null;
  hidrometroIdentificacao?: string | null;
  /** Rótulo canônico da API ({Bloco} — Unidade {Número}, com fallback #id). */
  descricaoExibicao?: string;
}