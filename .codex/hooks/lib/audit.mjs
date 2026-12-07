import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { findRepoRoot } from './repo-root.mjs';
import { loadHooksConfig } from './config.mjs';

const SECRET_PATTERNS = [
  /Bearer\s+\S+/gi,
  /password\s*[=:]\s*\S+/gi,
  /token\s*[=:]\s*\S+/gi,
  /api[_-]?key\s*[=:]\s*\S+/gi,
];

export function redactSecrets(text) {
  if (!text || typeof text !== 'string') return undefined;
  let out = text.slice(0, 500);
  for (const re of SECRET_PATTERNS) out = out.replace(re, '[REDACTED]');
  return out;
}

export function gitSummary(command) {
  const m = command?.trim().match(/^git\s+([a-zA-Z0-9_-]+)/);
  return m ? `git ${m[1]}` : command?.trim().match(/^gh\s/) ? 'gh' : null;
}

export function sha256Short(text) {
  if (!text) return null;
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function sanitizeAuditEntry(entry) {
  const safe = {};
  for (const [k, v] of Object.entries(entry)) {
    safe[k] = typeof v === 'string' ? redactSecrets(v) ?? v : v;
  }
  return safe;
}

export function writeAudit(entry) {
  const cfg = loadHooksConfig();
  if (!cfg.auditoria?.habilitada) return;
  const root = findRepoRoot();
  const dir = path.join(root, cfg.auditoria.diretorioRelativo || '.cursor/sco/audit');
  fs.mkdirSync(dir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  fs.appendFileSync(
    path.join(dir, `${day}.jsonl`),
    JSON.stringify({ ts: new Date().toISOString(), ...sanitizeAuditEntry(entry) }) + '\n',
    'utf8'
  );
}