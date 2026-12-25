export interface AuditoriaListaItem {
  idAuditoria: number;
  idCondominio: number | null;
  entidade: string;
  entidadeId: string;
  entidadeRotulo?: string | null;
  modulo: string;
  tipoOperacao: number;
  acao: string;
  idPessoaAtor?: number | null;
  nomeAtor?: string | null;
  idVinculoAtor?: number | null;
  idPerfilAtor?: number | null;
  nomePerfil?: string | null;
  dataHora: string;
  origem: number;
  ip?: string | null;
}

export interface AuditoriaDadoLinha {
  campo: string;
  valor?: string | null;
  valorAnterior?: string | null;
  valorNovo?: string | null;
}

export interface AuditoriaDetalhe extends AuditoriaListaItem {
  dados?: string | null;
  linhasDados?: AuditoriaDadoLinha[];
  vinculoAtorRotulo?: string | null;
}

export interface AuditoriaFiltros {
  dataInicio?: string;
  dataFim?: string;
  entidade?: string;
  entidadeId?: string;
  tipoOperacao?: number | null;
  acao?: string;
  idPessoaAtor?: number | null;
  origem?: number | null;
  modulo?: string;
}

const ENTIDADE_AMIGAVEL: Record<string, string> = {
  Condominio: 'Condomínio',
  Unidade: 'Unidade',
  Pessoa: 'Pessoa',
  PessoaVinculo: 'Vínculo da pessoa',
  Pessoafisica: 'Pessoa física',
  PessoaJuridica: 'Pessoa jurídica',
  PerfilAcesso: 'Perfil de acesso',
  PerfilPermissao: 'Permissão do perfil',
  PessoaPermissaoExcecao: 'Exceção de permissão',
  ConfiguracaoCondominio: 'Configuração do condomínio',
  VeiculoTipo: 'Tipo de veículo',
  VeiculoFabricante: 'Fabricante de veículo',
  VeiculoModelo: 'Modelo de veículo',
  PermissionKey: 'Funcionalidade (chave)',
};

const ACAO_AMIGAVEL: Record<string, string> = {
  INCLUIR: 'Incluir',
  ALTERAR: 'Alterar',
  INATIVAR: 'Inativar',
  REATIVAR: 'Reativar',
  EXCLUIR: 'Excluir',
  RESTAURAR: 'Restaurar',
  TROCAR_PLACA: 'Trocar placa',
  TRANSFERIR_UNIDADE: 'Transferir unidade',
  SAIDA_AVULSA: 'Saída avulsa',
  LIBERACAO_EXCEPCIONAL: 'Liberação excepcional',
  CANCELAR_ENTRADA: 'Cancelar entrada',
  CANCELAR_SAIDA: 'Cancelar saída',
};

const MODULO_AMIGAVEL: Record<string, string> = {
  Condominio: 'Condomínio',
  Pessoas: 'Pessoas',
  Permissoes: 'Permissões',
  Veiculos: 'Veículos',
  Geral: 'Geral',
};

export function labelTipoOperacao(v: number): string {
  switch (v) {
    case 1: return 'Inclusão';
    case 2: return 'Alteração';
    case 3: return 'Exclusão';
    case 4: return 'Ação de negócio';
    default: return String(v);
  }
}

export function labelOrigem(v: number): string {
  switch (v) {
    case 1: return 'Web';
    case 2: return 'App';
    case 3: return 'Api';
    case 4: return 'Processo interno';
    default: return String(v);
  }
}

export function labelEntidade(codigo: string): string {
  return ENTIDADE_AMIGAVEL[codigo] ?? codigo;
}

export function labelAcao(codigo: string): string {
  return ACAO_AMIGAVEL[codigo] ?? codigo;
}

export function labelModulo(codigo: string): string {
  return MODULO_AMIGAVEL[codigo] ?? codigo;
}

export function labelEntidadeComCodigo(codigo: string): string {
  const amigavel = labelEntidade(codigo);
  return amigavel === codigo ? codigo : `${amigavel} (${codigo})`;
}

export function labelAcaoComCodigo(codigo: string): string {
  const amigavel = labelAcao(codigo);
  return amigavel === codigo ? codigo : `${amigavel} (${codigo})`;
}

export function labelResponsavel(item: AuditoriaListaItem): string {
  if (item.nomeAtor) {
    const perfil = item.nomePerfil ? ` — ${item.nomePerfil}` : '';
    return `${item.nomeAtor}${perfil}`;
  }
  if (item.idPessoaAtor) return `Responsável #${item.idPessoaAtor}`;
  return 'Processo interno';
}

/** Listagem: só nome (perfil e códigos ficam no detalhe). */
export function labelResponsavelLista(item: AuditoriaListaItem): string {
  if (item.nomeAtor) return item.nomeAtor;
  if (item.idPessoaAtor) return `Responsável #${item.idPessoaAtor}`;
  return 'Processo interno';
}

export function exibirIdRegistro(item: AuditoriaListaItem): string {
  return item.entidadeRotulo || item.entidadeId;
}

/** Identificador técnico só quando acrescenta contexto (evita 52 (52)). */
export function identificadorTecnicoRegistro(item: AuditoriaListaItem): string | null {
  const tecnico = item.entidadeId?.trim();
  if (!tecnico) return null;
  const exib = exibirIdRegistro(item).trim();
  if (exib === tecnico) return null;
  const pk = tecnico.split('|')[0]?.trim();
  if (pk && exib === pk) return null;
  return tecnico;
}

/** Tooltip do ID na listagem (inclui identificador técnico quando há rótulo amigável). */
export function tooltipIdRegistro(item: AuditoriaListaItem): string {
  const exib = exibirIdRegistro(item);
  const tecnico = identificadorTecnicoRegistro(item);
  if (tecnico) return `${exib} (${tecnico})`;
  return exib;
}

export function labelVinculoAtorDetalhe(item: AuditoriaDetalhe): string {
  if (item.vinculoAtorRotulo?.trim()) return item.vinculoAtorRotulo.trim();
  if (item.idVinculoAtor) return `Vínculo #${item.idVinculoAtor}`;
  return '—';
}