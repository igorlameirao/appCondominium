import { loadProjectProfile } from './project-profile.mjs';

const NEGATIVE =
  /(?:^|\n)\s*(?:não|nao|never|do not|don't|não\s+use|nao\s+use|sem\s+usar)\b[^\n]*\b[A-Z]{2,}-/i;

function commandPrefix() {
  return loadProjectProfile().commandPrefix || 'MDATEC';
}

function buildCmdRegex() {
  const p = commandPrefix().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    `^${p}-(AUTORIZAR|GIT-COMMIT|GIT-PR|SUBAGENT|REVOGAR|HOOKS-PAUSA|EXCECAO-CONTRATO|REGISTRAR-REPROVACAO|LIBERAR-CORRECAO):\\s*(.+)$`,
    'i'
  );
}

export function isExplicitAuthorizationPrompt(prompt) {
  if (!prompt || typeof prompt !== 'string') return false;
  if (prompt.includes('```')) return false;
  if (NEGATIVE.test(prompt)) return false;
  const lines = prompt
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length === 1 && buildCmdRegex().test(lines[0]);
}

export function parseAuthorizationPrompt(prompt) {
  if (!isExplicitAuthorizationPrompt(prompt)) return null;
  const m = prompt.trim().match(buildCmdRegex());
  if (!m) return null;
  const tipo = m[1].toUpperCase();
  const body = m[2].trim();

  if (tipo === 'REVOGAR') {
    const t = body.toLowerCase();
    if (t === 'todas' || t === 'tudo') return { kind: 'revogar', target: 'todas' };
    if (['protegidos', 'git-commit', 'git-pr', 'subagent', 'homologacao'].includes(t))
      return { kind: 'revogar', target: t };
    if (/^[a-f0-9]{8,}$/i.test(t)) return { kind: 'revogar', id: t };
    return null;
  }

  if (tipo === 'HOOKS-PAUSA') {
    const parts = body.split('|').map((p) => p.trim());
    const duration = parseDuration(parts[1] ?? '30m');
    if (!parts[0] || !duration) return null;
    return { kind: 'hooks-pausa', finalidade: parts[0], durationMinutes: duration };
  }

  const parts = body.split('|').map((p) => p.trim());

  if (tipo === 'AUTORIZAR') {
    if (parts.length < 3) return null;
    const duration = parseDuration(parts[parts.length - 1]);
    const finalidade = parts[parts.length - 2];
    const paths = parts
      .slice(0, -2)
      .join('|')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (!duration || !finalidade || !paths.length) return null;
    return { kind: 'protegidos', paths, finalidade, durationMinutes: duration };
  }

  if (tipo === 'SUBAGENT') {
    if (parts.length < 4) return null;
    const duration = parseDuration(parts[parts.length - 1]);
    const finalidade = parts[parts.length - 2];
    const agentesRaw = parts[1];
    const modelo = parts[0].replace(/^modelo=/i, '').trim();
    if (!duration || !finalidade || !modelo || !agentesRaw) return null;
    const subagentTypes = agentesRaw
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
    return { kind: 'subagent-model', modelo, subagentTypes, finalidade, durationMinutes: duration };
  }

  if (tipo === 'EXCECAO-CONTRATO') {
    if (parts.length < 4) return null;
    const duration = parseDuration(parts[parts.length - 1]);
    const finalidade = parts[parts.length - 2];
    const featureSlug = parts[1] || null;
    const ruleIds = parts[0]
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);
    if (!duration || !finalidade || !ruleIds.length) return null;
    return { kind: 'excecao-contrato', ruleIds, featureSlug, finalidade, durationMinutes: duration };
  }

  if (tipo === 'REGISTRAR-REPROVACAO' || tipo === 'LIBERAR-CORRECAO') {
    if (parts.length < 3) return null;
    const duration = parseDuration(parts[parts.length - 1]);
    const finalidade = parts.slice(1, -1).join('|').trim() || parts[1];
    const featureSlug = parts[0].trim();
    if (!duration || !finalidade || !featureSlug) return null;
    return {
      kind: tipo === 'REGISTRAR-REPROVACAO' ? 'registrar-reprovacao' : 'liberar-correcao',
      featureSlug,
      finalidade,
      durationMinutes: duration,
    };
  }

  if (parts.length < 2) return null;
  const duration = parseDuration(parts[parts.length - 1]);
  const finalidade = parts.slice(0, -1).join('|').trim();
  if (!duration || !finalidade) return null;
  if (tipo === 'GIT-COMMIT') return { kind: 'git-commit', finalidade, durationMinutes: duration };
  if (tipo === 'GIT-PR') return { kind: 'git-pr', finalidade, durationMinutes: duration };
  return null;
}

export function parseDuration(text) {
  if (!text) return null;
  const t = text.trim().toLowerCase();
  const hm = t.match(/^(\d+)\s*h(?:ours?)?$/);
  const mm = t.match(/^(\d+)\s*m(?:in(?:utos?)?)?$/);
  let mins = null;
  if (hm) mins = Number(hm[1]) * 60;
  else if (mm) mins = Number(mm[1]);
  else return null;
  if (!Number.isFinite(mins) || mins <= 0) return null;
  return Math.min(mins, 8 * 60);
}

export function expiraEmFromMinutes(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}