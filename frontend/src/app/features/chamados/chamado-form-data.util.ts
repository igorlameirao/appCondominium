import { AbrirChamadoAdminRequest, AbrirChamadoMoradorRequest } from './chamado.model';

export function appendAberturaChamadoForm(
  fd: FormData,
  req: AbrirChamadoMoradorRequest | AbrirChamadoAdminRequest,
): void {
  fd.append('IdCategoriaChamado', String(req.idCategoriaChamado));
  fd.append('Assunto', req.assunto);
  fd.append('Descricao', req.descricao);
  fd.append('LocalProblema', req.localProblema ?? '');
  fd.append('Visibilidade', String(req.visibilidade));
  fd.append('IdVinculoAutor', String(req.idVinculoAutor));
  const admin = req as AbrirChamadoAdminRequest;
  if (admin.idUnidade != null) fd.append('IdUnidade', String(admin.idUnidade));
  if (admin.idBloco != null) fd.append('IdBloco', String(admin.idBloco));
}

export function appendArquivosChamado(fd: FormData, arquivos: File[]): void {
  for (const arquivo of arquivos) {
    fd.append('arquivos', arquivo, arquivo.name);
  }
}