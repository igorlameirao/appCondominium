import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';
import { matchesProtectedRule } from './paths.mjs';
import { loadProjectProfile } from './project-profile.mjs';

let cache = { mtimeMs: 0, rules: [], catalogPath: '' };

export function loadProtectedRules() {
  const root = findRepoRoot();
  const { governanceDir } = loadProjectProfile();
  const catalogPath = path.join(root, governanceDir, 'arquivos-protegidos.json');
  if (!fs.existsSync(catalogPath)) {
    return { rules: [], catalogPath };
  }
  const stat = fs.statSync(catalogPath);
  if (cache.mtimeMs === stat.mtimeMs && cache.catalogPath === catalogPath && cache.rules.length) return cache;
  let catalog;
  try {
    catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  } catch (err) {
    throw new Error(`arquivos-protegidos.json inválido: ${err?.message ?? err}`);
  }
  const rules = [];
  const govPrefix = `${governanceDir.replace(/\\/g, '/')}/`;
  for (const grupo of catalog.grupos ?? []) {
    if (grupo.prefixos) for (const p of grupo.prefixos) rules.push({ rule: p, grupoId: grupo.id });
    if (grupo.origem && grupo.campo === 'arquivos') {
      const origemPath = grupo.origem.startsWith(govPrefix)
        ? path.join(root, grupo.origem)
        : path.join(root, governanceDir, grupo.origem);
      let cat;
      try {
        cat = JSON.parse(fs.readFileSync(origemPath, 'utf8'));
      } catch (err) {
        throw new Error(`${grupo.origem} inválido: ${err?.message ?? err}`);
      }
      for (const ref of cat.referencias ?? [])
        for (const arquivo of ref.arquivos ?? []) rules.push({ rule: arquivo, grupoId: grupo.id, refId: ref.id });
    }
  }
  cache = { mtimeMs: stat.mtimeMs, rules, catalogPath };
  return cache;
}

export function classifyPathAgainstCatalog(normalizedPath) {
  if (!normalizedPath) return { protegido: false };
  for (const { rule, grupoId } of loadProtectedRules().rules) {
    if (matchesProtectedRule(normalizedPath, rule)) return { protegido: true, grupoId, rule };
  }
  return { protegido: false };
}