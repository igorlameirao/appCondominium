import { Unidade } from './unidade.model';

/** Rótulo de exibição retornado pela API ou fallback legado mínimo. */
export function rotuloUnidadeExibicao(u: Pick<Unidade, 'idUnidade' | 'numero' | 'descricaoExibicao'>): string {
  if (u.descricaoExibicao?.trim()) return u.descricaoExibicao.trim();
  if (u.numero != null) return `Unidade ${u.numero}`;
  if (u.idUnidade != null) return `#${u.idUnidade}`;
  return '—';
}

export function opcaoComboboxUnidade(u: Unidade): { value: number; label: string } | null {
  if (u.idUnidade == null) return null;
  return { value: u.idUnidade, label: rotuloUnidadeExibicao(u) };
}