import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';

const STAMP_REL = path.join('.cursor', 'mdatec', 'verify-stamp.json');

export function stampPath(repoRoot = findRepoRoot()) {
  return path.join(repoRoot, STAMP_REL);
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function hashFile(abs) {
  return sha256(fs.readFileSync(abs, 'utf8'));
}

export function loadStamp(repoRoot = findRepoRoot()) {
  const p = stampPath(repoRoot);
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export function invalidatePaths(relativePaths, repoRoot = findRepoRoot()) {
  const stamp = loadStamp(repoRoot);
  if (!stamp?.files) return;
  for (const rel of relativePaths) {
    const key = rel.replace(/\\/g, '/');
    delete stamp.files[key];
  }
  stamp.state = 'IMPLEMENTADO';
  stamp.invalidatedAt = new Date().toISOString();
  fs.writeFileSync(stampPath(repoRoot), JSON.stringify(stamp, null, 2) + '\n');
}

export function writeStamp({
  repoRoot = findRepoRoot(),
  metodologiaVersion,
  conversationId,
  scanRoot,
  violations,
  fileHashes,
}) {
  const payload = {
    schemaVersion: 1,
    metodologiaVersion,
    state: violations?.some((v) => v.severity === 'error') ? 'IMPLEMENTADO' : 'VALIDADO_TECNICAMENTE',
    validatedAt: new Date().toISOString(),
    conversationId: conversationId ?? null,
    scanRoot: scanRoot ?? null,
    files: fileHashes ?? {},
    violationSummary: {
      errors: (violations ?? []).filter((v) => v.severity === 'error').length,
      warns: (violations ?? []).filter((v) => v.severity === 'warn').length,
    },
  };
  fs.mkdirSync(path.dirname(stampPath(repoRoot)), { recursive: true });
  fs.writeFileSync(stampPath(repoRoot), JSON.stringify(payload, null, 2) + '\n');
  return payload;
}

export function stampMatchesFiles(repoRoot = findRepoRoot()) {
  const stamp = loadStamp(repoRoot);
  if (!stamp?.files || stamp.state !== 'VALIDADO_TECNICAMENTE') return { ok: false, reason: 'no-stamp' };
  for (const [rel, expected] of Object.entries(stamp.files)) {
    const abs = path.join(repoRoot, rel);
    if (!fs.existsSync(abs)) return { ok: false, reason: 'missing-file', file: rel };
    if (hashFile(abs) !== expected) return { ok: false, reason: 'hash-mismatch', file: rel };
  }
  return { ok: true, stamp };
}

export function buildHashesForPaths(relativePaths, repoRoot = findRepoRoot()) {
  const files = {};
  for (const rel of relativePaths) {
    const key = rel.replace(/\\/g, '/');
    const abs = path.join(repoRoot, key);
    if (fs.existsSync(abs)) files[key] = hashFile(abs);
  }
  return files;
}