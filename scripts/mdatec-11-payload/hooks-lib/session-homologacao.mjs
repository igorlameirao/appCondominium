import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';
import { listValidLiberarCorrecao, listValidReprovacoes, addReprovacaoGrant } from './grants-store.mjs';

const SESSION_REL = path.join('.cursor', 'mdatec', 'session-homologacao.json');

export function sessionPath(repoRoot = findRepoRoot()) {
  return path.join(repoRoot, SESSION_REL);
}

export function loadSession(repoRoot = findRepoRoot()) {
  const p = sessionPath(repoRoot);
  if (!fs.existsSync(p)) return { reprovacoes: [] };
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return { reprovacoes: [] };
  }
}

export function saveSession(data, repoRoot = findRepoRoot()) {
  fs.mkdirSync(path.dirname(sessionPath(repoRoot)), { recursive: true });
  fs.writeFileSync(sessionPath(repoRoot), JSON.stringify(data, null, 2) + '\n');
}

export function registerReprovacao({ featureSlug, motivo, conversationId, repoKey, expiraEm, repoRoot = findRepoRoot() }) {
  const s = loadSession(repoRoot);
  s.reprovacoes = s.reprovacoes ?? [];
  s.reprovacoes.push({
    featureSlug,
    motivo,
    conversationId,
    at: new Date().toISOString(),
  });
  saveSession(s, repoRoot);
  if (conversationId && repoKey && expiraEm) {
    addReprovacaoGrant({
      conversationId,
      repoKey,
      featureSlug,
      finalidade: motivo,
      expiraEm,
    });
  }
}

export function isSpeculativePatchBlocked({ relativePath, conversationId, repoKey }) {
  const slug = relativePath.replace(/\\/g, '/').match(/features\/([^/]+)\//i)?.[1];
  if (!slug) return { block: false };

  const reprov = listValidReprovacoes(conversationId, repoKey).filter((r) => r.featureSlug === slug);
  if (!reprov.length) return { block: false };

  const liberar = listValidLiberarCorrecao(conversationId, repoKey).filter((r) => r.featureSlug === slug);
  if (liberar.length) return { block: false, liberado: true };

  return {
    block: true,
    featureSlug: slug,
    message: `Reprovacao visual activa para "${slug}". Investigacao (Read/Grep) permitida. Correcao exige linha ${process.env.MDATEC_PREFIX || 'APP'}-LIBERAR-CORRECAO.`,
  };
}