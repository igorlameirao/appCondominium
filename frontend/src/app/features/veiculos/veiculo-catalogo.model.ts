/** Espelha `CadastroSituacao` da API (valores numéricos no JSON). */
export const CADASTRO_SITUACAO = {
  livre: 0,
  ativo: 1,
  excluido: 2,
} as const;

export interface CadastroSituacaoDto {
  situacao: number;
  resumo?: string | null;
}

export function cadastroSituacaoEhExcluido(situacao: number | null | undefined): boolean {
  return situacao === CADASTRO_SITUACAO.excluido;
}

export function cadastroSituacaoEhAtivo(situacao: number | null | undefined): boolean {
  return situacao === CADASTRO_SITUACAO.ativo;
}

export function mensagemErroApi(e: unknown): string {
  const err = e as { error?: string | { message?: string; title?: string }; message?: string };
  if (typeof err?.error === 'string') return err.error;
  return err?.error?.message ?? err?.error?.title ?? err?.message ?? 'Não foi possível concluir a operação.';
}