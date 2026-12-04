/** Rotas de autenticação/recuperação que não devem levar JWT nem encerrar sessão em 401. */
export function requisicaoCredenciaisPublicas(url: string): boolean {
  const path = url.toLowerCase();
  if (path.includes('/auth/login')) return true;
  if (path.includes('/auth/vinculos')) return true;
  if (path.includes('/auth/recuperacao-senha')) return true;
  if (path.includes('/auth/redefinir-senha')) return true;
  if (path.includes('/convite/validar')) return true;
  if (path.includes('/convite/aceitar')) return true;
  if (path.includes('/lookup/condominio-por-dominio')) return true;
  return false;
}

/** 401 em rota autenticada pode encerrar a sessão de forma centralizada. */
export function rotaHttpAutenticada(url: string): boolean {
  if (requisicaoCredenciaisPublicas(url)) return false;
  if (url.toLowerCase().includes('/auth/vinculos-ativos')) return true;
  return true;
}