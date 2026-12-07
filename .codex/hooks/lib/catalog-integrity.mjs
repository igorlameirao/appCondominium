import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';
import { loadProjectProfile } from './project-profile.mjs';

let cache = { ok: true, errors: [], checkedAt: 0 };

export function validateMetodologiaJson() {
  const now = Date.now();
  if (now - cache.checkedAt < 1500 && (cache.ok || cache.errors.length)) return cache;
  const root = findRepoRoot();
  const { governanceDir } = loadProjectProfile();
  const errors = [];
  const files = [
    path.join(root, governanceDir, 'arquivos-protegidos.json'),
    path.join(root, governanceDir, 'catalogo-referencias-homologadas.json'),
  ];
  for (const file of files) {
    try {
      if (!fs.existsSync(file)) {
        errors.push({ file: path.relative(root, file).replace(/\\/g, '/'), message: 'ficheiro em falta' });
        continue;
      }
      JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      errors.push({ file: path.relative(root, file).replace(/\\/g, '/'), message: String(err?.message ?? err) });
    }
  }
  cache = { ok: errors.length === 0, errors, checkedAt: now };
  return cache;
}