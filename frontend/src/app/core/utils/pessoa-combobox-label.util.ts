import {
  inferirTipoPessoaPorDocumento,
  mascaraCnpj,
  mascaraCpf,
  mascaraDocumentoUnificado,
  normalizarDocumento,
} from './documento-validator';

/** Rótulo padrão de combobox: `CPF/CNPJ - Nome/Razão social`. */
export function rotuloPessoaCombobox(
  cpfcnpj?: string | null,
  nome?: string | null,
  idPessoa?: number | null
): string {
  const nomeTrim = nome?.trim();
  const doc = normalizarDocumento(cpfcnpj ?? '');
  let docFmt = '';
  if (doc) {
    const inferido = inferirTipoPessoaPorDocumento(doc);
    if (inferido === 'PJ') docFmt = mascaraCnpj(doc);
    else if (inferido === 'PF') docFmt = mascaraCpf(doc);
    else docFmt = mascaraDocumentoUnificado(doc);
  }
  if (docFmt && nomeTrim) return `${docFmt} - ${nomeTrim}`;
  if (nomeTrim) return nomeTrim;
  if (docFmt) return docFmt;
  if (idPessoa != null) return String(idPessoa);
  return '';
}