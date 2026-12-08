import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { findRepoRoot } from './repo-root.mjs';

const DEFAULT_REL = path.join('.cursor', 'mdatec', 'autorizacoes.local.json');

export function grantsFilePath() {
  if (process.env.MDATEC_GRANTS_FILE) {
    return path.isAbsolute(process.env.MDATEC_GRANTS_FILE)
      ? process.env.MDATEC_GRANTS_FILE
      : path.join(findRepoRoot(), process.env.MDATEC_GRANTS_FILE);
  }
  return path.join(findRepoRoot(), DEFAULT_REL);
}

export function grantsFileRelativePath() {
  return DEFAULT_REL.replace(/\\/g, '/');
}

function emptyStore() {
  return {
    schemaVersion: 2,
    protegidos: [],
    fluxosGit: [],
    subagentModelos: [],
    reprovacoesHomologacao: [],
    liberarCorrecaoHomologacao: [],
    excecoesContrato: [],
  };
}

export function loadStore() {
  const file = grantsFilePath();
  if (!fs.existsSync(file)) return emptyStore();
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data.schemaVersion === 1 && Array.isArray(data.autorizacoes)) {
      return { ...emptyStore(), protegidos: data.autorizacoes };
    }
    const base = emptyStore();
    return {
      schemaVersion: 2,
      protegidos: Array.isArray(data.protegidos) ? data.protegidos : [],
      fluxosGit: Array.isArray(data.fluxosGit) ? data.fluxosGit : [],
      subagentModelos: Array.isArray(data.subagentModelos) ? data.subagentModelos : [],
      reprovacoesHomologacao: Array.isArray(data.reprovacoesHomologacao) ? data.reprovacoesHomologacao : [],
      liberarCorrecaoHomologacao: Array.isArray(data.liberarCorrecaoHomologacao) ? data.liberarCorrecaoHomologacao : [],
      excecoesContrato: Array.isArray(data.excecoesContrato) ? data.excecoesContrato : [],
    };
  } catch {
    return emptyStore();
  }
}

export function saveStore(store) {
  const file = grantsFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ ...emptyStore(), ...store, schemaVersion: 2 }, null, 2) + '\n', 'utf8');
}

export function newId() {
  return crypto.randomBytes(8).toString('hex');
}

function isEntryValid(entry, now = new Date()) {
  if (!entry?.repoKey) return false;
  if (!entry || entry.criadoPor !== 'usuario-manual') return false;
  if (!entry.conversationId || !entry.finalidade || !entry.expiraEm) return false;
  const exp = new Date(entry.expiraEm);
  return !Number.isNaN(exp.getTime()) && exp > now;
}

export function listValidProtegidos(conversationId, repoKey) {
  const now = new Date();
  return loadStore().protegidos.filter(
    (e) => e.conversationId === conversationId && isEntryValid(e, now) && (!repoKey || e.repoKey === repoKey)
  );
}

export function listValidGitFluxos(conversationId, tipo, repoKey) {
  const now = new Date();
  return loadStore().fluxosGit.filter(
    (e) =>
      e.conversationId === conversationId &&
      (!tipo || e.tipo === tipo) &&
      isEntryValid(e, now) &&
      (!repoKey || e.repoKey === repoKey)
  );
}

export function addProtegidoGrant({ conversationId, repoKey, paths, pathPrefixes, finalidade, expiraEm }) {
  const store = loadStore();
  const entry = {
    id: newId(),
    conversationId,
    repoKey,
    paths: paths ?? [],
    pathPrefixes: pathPrefixes ?? [],
    finalidade,
    criadoEm: new Date().toISOString(),
    expiraEm,
    criadoPor: 'usuario-manual',
  };
  store.protegidos.push(entry);
  saveStore(store);
  return entry;
}

export function listValidSubagentModelos(conversationId, repoKey) {
  const now = new Date();
  const store = loadStore();
  const list = store.subagentModelos ?? [];
  return list.filter(
    (e) => e.conversationId === conversationId && isEntryValid(e, now) && (!repoKey || e.repoKey === repoKey)
  );
}

export function addSubagentModelGrant({ conversationId, repoKey, modelo, subagentTypes, finalidade, expiraEm }) {
  const store = loadStore();
  if (!store.subagentModelos) store.subagentModelos = [];
  const entry = {
    id: newId(),
    conversationId,
    repoKey,
    modelo,
    subagentTypes: subagentTypes ?? ['*'],
    finalidade,
    criadoEm: new Date().toISOString(),
    expiraEm,
    criadoPor: 'usuario-manual',
  };
  store.subagentModelos.push(entry);
  saveStore(store);
  return entry;
}

export function addGitFluxoGrant({ conversationId, repoKey, tipo, finalidade, expiraEm, meta }) {
  const store = loadStore();
  const entry = {
    id: newId(),
    conversationId,
    repoKey,
    tipo,
    finalidade,
    meta: meta ?? {},
    criadoEm: new Date().toISOString(),
    expiraEm,
    criadoPor: 'usuario-manual',
  };
  store.fluxosGit.push(entry);
  saveStore(store);
  return entry;
}

export function listValidReprovacoes(conversationId, repoKey) {
  const now = new Date();
  return (loadStore().reprovacoesHomologacao ?? []).filter(
    (e) => e.conversationId === conversationId && isEntryValid(e, now) && (!repoKey || e.repoKey === repoKey)
  );
}

export function addReprovacaoGrant({ conversationId, repoKey, featureSlug, finalidade, expiraEm }) {
  const store = loadStore();
  const entry = {
    id: newId(),
    conversationId,
    repoKey,
    featureSlug,
    finalidade,
    criadoEm: new Date().toISOString(),
    expiraEm,
    criadoPor: 'usuario-manual',
  };
  store.reprovacoesHomologacao.push(entry);
  saveStore(store);
  return entry;
}

export function listValidLiberarCorrecao(conversationId, repoKey) {
  const now = new Date();
  return (loadStore().liberarCorrecaoHomologacao ?? []).filter(
    (e) => e.conversationId === conversationId && isEntryValid(e, now) && (!repoKey || e.repoKey === repoKey)
  );
}

export function addLiberarCorrecaoGrant({ conversationId, repoKey, featureSlug, finalidade, expiraEm }) {
  const store = loadStore();
  const entry = {
    id: newId(),
    conversationId,
    repoKey,
    featureSlug,
    finalidade,
    criadoEm: new Date().toISOString(),
    expiraEm,
    criadoPor: 'usuario-manual',
  };
  store.liberarCorrecaoHomologacao.push(entry);
  saveStore(store);
  return entry;
}

export function listValidExcecoesContrato(conversationId, repoKey) {
  const now = new Date();
  return (loadStore().excecoesContrato ?? []).filter(
    (e) => e.conversationId === conversationId && isEntryValid(e, now) && (!repoKey || e.repoKey === repoKey)
  );
}

export function addExcecaoContratoGrant({ conversationId, repoKey, ruleIds, featureSlug, finalidade, expiraEm }) {
  const store = loadStore();
  const entry = {
    id: newId(),
    conversationId,
    repoKey,
    ruleIds: ruleIds ?? [],
    featureSlug: featureSlug ?? null,
    finalidade,
    criadoEm: new Date().toISOString(),
    expiraEm,
    criadoPor: 'usuario-manual',
  };
  store.excecoesContrato.push(entry);
  saveStore(store);
  return entry;
}

export function revokeGrants({ conversationId, target, id }) {
  const store = loadStore();
  const drop = (arr, predicate) => arr.filter((e) => !predicate(e));

  if (target === 'todas' || target === 'protegidos' || id) {
    store.protegidos = drop(store.protegidos, (e) => {
      if (e.conversationId !== conversationId) return false;
      if (id) return e.id === id;
      if (target === 'todas' || target === 'protegidos') return true;
      return false;
    });
  }
  if (target === 'todas' || target === 'git-commit' || target === 'git-pr' || id) {
    store.fluxosGit = drop(store.fluxosGit, (e) => {
      if (e.conversationId !== conversationId) return false;
      if (id) return e.id === id;
      if (target === 'todas') return true;
      if (target === 'git-commit') return e.tipo === 'git-commit';
      if (target === 'git-pr') return e.tipo === 'git-pr';
      return false;
    });
  }
  if (target === 'todas' || target === 'subagent' || id) {
    if (!store.subagentModelos) store.subagentModelos = [];
    store.subagentModelos = drop(store.subagentModelos, (e) => {
      if (e.conversationId !== conversationId) return false;
      if (id) return e.id === id;
      if (target === 'todas' || target === 'subagent') return true;
      return false;
    });
  }
  if (target === 'todas' || target === 'homologacao' || id) {
    store.reprovacoesHomologacao = drop(store.reprovacoesHomologacao ?? [], (e) => {
      if (e.conversationId !== conversationId) return false;
      if (id) return e.id === id;
      return target === 'todas' || target === 'homologacao';
    });
    store.liberarCorrecaoHomologacao = drop(store.liberarCorrecaoHomologacao ?? [], (e) => {
      if (e.conversationId !== conversationId) return false;
      if (id) return e.id === id;
      return target === 'todas' || target === 'homologacao';
    });
    store.excecoesContrato = drop(store.excecoesContrato ?? [], (e) => {
      if (e.conversationId !== conversationId) return false;
      if (id) return e.id === id;
      return target === 'todas' || target === 'homologacao';
    });
  }
  saveStore(store);
}