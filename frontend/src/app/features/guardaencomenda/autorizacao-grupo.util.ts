import { EncomendaAutorizacaoRetirada } from './guardaencomenda.model';
import { autorizacaoExpiradaPorValidade } from './autorizacao-validade.util';
import {
  autorizacaoPermanenteOperacional,
  rotuloSituacaoAutorizacao,
  rotuloTipoAutorizacao,
  SITUACAO_AUTORIZACAO,
  TIPO_AUTORIZACAO,
} from './encomenda.constants';

export type FiltroSituacaoAutorizacaoLista = 'ativas' | 'revogadas' | 'expiradas' | 'todas';
export type FiltroTipoAutorizacaoLista = 'todos' | 'pontual' | 'permanente';

export interface AutorizacaoLinhaLista {
  idReferencia: number;
  tipoAutorizacao: number;
  nomeTerceiro: string;
  rotuloTipo: string;
  rotuloEncomendas: string;
  rotuloValidade: string;
  situacaoExibicao: string;
  situacaoBadge: 'sucesso' | 'perigo';
  idsAutorizacaoGrupo: number[];
  podeEditar: boolean;
  podeRevogar: boolean;
  podePassaporte: boolean;
  idAutorizacaoPassaporte?: number;
  registros: EncomendaAutorizacaoRetirada[];
}

function chaveGrupoPontual(a: EncomendaAutorizacaoRetirada): string {
  const nome = (a.nomeTerceiro ?? '').trim().toUpperCase();
  const criacao = a.dataCriacao ?? '';
  return `${a.idVinculoConcedente}|${a.idPessoaCriador}|${criacao}|${nome}`;
}

function vigente(a: EncomendaAutorizacaoRetirada): boolean {
  if (!autorizacaoPermanenteOperacional(a.tipoAutorizacao, a.idPessoaTerceiro)) return false;
  if (a.situacao !== SITUACAO_AUTORIZACAO.ativa) return false;
  if (autorizacaoExpiradaPorValidade(a.dataValidade)) return false;
  return true;
}

function situacaoAgregadaGrupo(regs: EncomendaAutorizacaoRetirada[]): {
  rotulo: string;
  badge: 'sucesso' | 'perigo';
  categoria: FiltroSituacaoAutorizacaoLista;
} {
  const algumaVigente = regs.some(vigente);
  if (algumaVigente) {
    return { rotulo: 'Ativa', badge: 'sucesso', categoria: 'ativas' };
  }
  const algumaExpirada = regs.some(
    a => a.situacao === SITUACAO_AUTORIZACAO.ativa && autorizacaoExpiradaPorValidade(a.dataValidade),
  );
  if (algumaExpirada) {
    return { rotulo: 'Expirada', badge: 'perigo', categoria: 'expiradas' };
  }
  if (regs.every(a => a.situacao === SITUACAO_AUTORIZACAO.revogada)) {
    return { rotulo: 'Revogada', badge: 'perigo', categoria: 'revogadas' };
  }
  return { rotulo: 'Encerrada', badge: 'perigo', categoria: 'expiradas' };
}

function situacaoAgregadaPermanente(a: EncomendaAutorizacaoRetirada) {
  if (vigente(a)) return { rotulo: 'Ativa', badge: 'sucesso' as const, categoria: 'ativas' as const };
  if (a.situacao === SITUACAO_AUTORIZACAO.revogada) {
    return { rotulo: 'Revogada', badge: 'perigo' as const, categoria: 'revogadas' as const };
  }
  if (a.situacao === SITUACAO_AUTORIZACAO.ativa && autorizacaoExpiradaPorValidade(a.dataValidade)) {
    return { rotulo: 'Expirada', badge: 'perigo' as const, categoria: 'expiradas' as const };
  }
  return { rotulo: rotuloSituacaoAutorizacao(a.situacao), badge: 'perigo' as const, categoria: 'expiradas' as const };
}

export function agruparAutorizacoesMorador(
  brutos: EncomendaAutorizacaoRetirada[],
  idPessoaAtual?: number,
): AutorizacaoLinhaLista[] {
  const permanentes = brutos.filter(
    a => a.tipoAutorizacao === TIPO_AUTORIZACAO.permanente && autorizacaoPermanenteOperacional(a.tipoAutorizacao, a.idPessoaTerceiro),
  );
  const pontuais = brutos.filter(a => a.tipoAutorizacao === TIPO_AUTORIZACAO.pontual);

  const grupos = new Map<string, EncomendaAutorizacaoRetirada[]>();
  for (const p of pontuais) {
    const k = chaveGrupoPontual(p);
    const g = grupos.get(k) ?? [];
    g.push(p);
    grupos.set(k, g);
  }

  const linhas: AutorizacaoLinhaLista[] = [];

  for (const regs of grupos.values()) {
    const ref = regs.find(r => r.idAutorizacaoRetirada != null);
    if (!ref?.idAutorizacaoRetirada) continue;
    const sit = situacaoAgregadaGrupo(regs);
    const idsAtivas = regs
      .filter(r => r.situacao === SITUACAO_AUTORIZACAO.ativa && r.idAutorizacaoRetirada != null)
      .map(r => r.idAutorizacaoRetirada!);
    const qtd = regs.length;
    linhas.push({
      idReferencia: ref.idAutorizacaoRetirada,
      tipoAutorizacao: TIPO_AUTORIZACAO.pontual,
      nomeTerceiro: ref.nomeTerceiro ?? '—',
      rotuloTipo: rotuloTipoAutorizacao(TIPO_AUTORIZACAO.pontual),
      rotuloEncomendas: qtd === 1 ? '1 encomenda' : `${qtd} encomendas`,
      rotuloValidade: '—',
      situacaoExibicao: sit.rotulo,
      situacaoBadge: sit.badge,
      idsAutorizacaoGrupo: regs.map(r => r.idAutorizacaoRetirada!).filter(Boolean),
      podeEditar: sit.categoria === 'ativas' && ref.idPessoaCriador === idPessoaAtual,
      podeRevogar: sit.categoria === 'ativas' && ref.idPessoaCriador === idPessoaAtual,
      podePassaporte: idsAtivas.length > 0 && ref.idPessoaCriador === idPessoaAtual,
      registros: regs,
    });
  }

  for (const a of permanentes) {
    if (!a.idAutorizacaoRetirada) continue;
    const sit = situacaoAgregadaPermanente(a);
    linhas.push({
      idReferencia: a.idAutorizacaoRetirada,
      tipoAutorizacao: TIPO_AUTORIZACAO.permanente,
      nomeTerceiro: a.nomeTerceiro ?? '—',
      rotuloTipo: rotuloTipoAutorizacao(TIPO_AUTORIZACAO.permanente),
      rotuloEncomendas: 'Encomendas futuras',
      rotuloValidade: a.dataValidade ? formatarData(a.dataValidade) : 'Sem data de término',
      situacaoExibicao: sit.rotulo,
      situacaoBadge: sit.badge,
      idsAutorizacaoGrupo: [a.idAutorizacaoRetirada],
      podeEditar: sit.categoria === 'ativas' && a.idPessoaCriador === idPessoaAtual,
      podeRevogar: sit.categoria === 'ativas' && a.idPessoaCriador === idPessoaAtual,
      podePassaporte: sit.categoria === 'ativas' && a.idPessoaCriador === idPessoaAtual,
      idAutorizacaoPassaporte: a.idAutorizacaoRetirada,
      registros: [a],
    });
  }

  return linhas.sort((a, b) => {
    const da = a.registros[0]?.dataCriacao ?? '';
    const db = b.registros[0]?.dataCriacao ?? '';
    return db.localeCompare(da);
  });
}

export function filtrarLinhasAutorizacao(
  linhas: AutorizacaoLinhaLista[],
  busca: string,
  tipo: FiltroTipoAutorizacaoLista,
  situacao: FiltroSituacaoAutorizacaoLista,
): AutorizacaoLinhaLista[] {
  const termo = busca.trim().toLowerCase();
  return linhas.filter(l => {
    if (tipo === 'pontual' && l.tipoAutorizacao !== TIPO_AUTORIZACAO.pontual) return false;
    if (tipo === 'permanente' && l.tipoAutorizacao !== TIPO_AUTORIZACAO.permanente) return false;
    if (termo && !(l.nomeTerceiro ?? '').toLowerCase().includes(termo)) return false;
    if (situacao === 'todas') return true;
    const sit = l.tipoAutorizacao === TIPO_AUTORIZACAO.permanente
      ? situacaoAgregadaPermanente(l.registros[0]).categoria
      : situacaoAgregadaGrupo(l.registros).categoria;
    if (situacao === 'ativas') return sit === 'ativas';
    if (situacao === 'revogadas') return sit === 'revogadas';
    if (situacao === 'expiradas') return sit === 'expiradas';
    return true;
  });
}

export function contarIndicadoresAutorizacao(linhas: AutorizacaoLinhaLista[]) {
  let ativas = 0;
  let pontuaisAtivas = 0;
  let permanentesAtivas = 0;
  for (const l of linhas) {
    const sit = l.tipoAutorizacao === TIPO_AUTORIZACAO.permanente
      ? situacaoAgregadaPermanente(l.registros[0]).categoria
      : situacaoAgregadaGrupo(l.registros).categoria;
    if (sit !== 'ativas') continue;
    ativas++;
    if (l.tipoAutorizacao === TIPO_AUTORIZACAO.pontual) pontuaisAtivas++;
    else permanentesAtivas++;
  }
  return { ativas, pontuaisAtivas, permanentesAtivas };
}

function formatarData(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}