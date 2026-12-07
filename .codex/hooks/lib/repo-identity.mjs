import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';
import { loadProjectProfile, hasDiskProjectMarker } from './project-profile.mjs';

function normalizeRemoteUrl(url) {
  if (!url) return null;
  let u = url.trim().toLowerCase().replace(/\\/g, '/');
  u = u.replace(/^(https?:\/\/)([^@/]+@)/, '$1');
  u = u.replace(/\.git$/, '');
  u = u.replace(/^git@([^:]+):/, 'https://$1/');
  return u || null;
}

function simplePathHash(absolutePath) {
  let h = 0;
  const s = path.resolve(absolutePath).toLowerCase();
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}

function hasRepoMarker(root) {
  if (hasDiskProjectMarker(root)) return true;
  return fs.existsSync(path.join(root, 'docs', 'sco-metodologia', 'arquivos-protegidos.json'));
}

function repoKeyFromRoot(root) {
  const configPath = path.join(root, '.git', 'config');
  if (fs.existsSync(configPath)) {
    try {
      const cfg = fs.readFileSync(configPath, 'utf8');
      const m = cfg.match(/\[remote "origin"\][\s\S]*?url\s*=\s*(.+)/i);
      const norm = normalizeRemoteUrl(m?.[1]?.trim());
      if (norm) return `remote:${norm}`;
    } catch {
      /* ignorar */
    }
  }
  try {
    const profile = loadProjectProfile();
    if (profile.systemId && profile._from === 'file') return `mdatec:${profile.systemId}`;
  } catch {
    /* ignorar */
  }
  if (hasRepoMarker(root)) {
    return `local:${path.basename(root).toLowerCase()}@${simplePathHash(root)}`;
  }
  return `local:${path.basename(root).toLowerCase()}@${simplePathHash(root)}`;
}

function pickWorkspaceRoot(workspaceRoots = []) {
  if (workspaceRoots?.length === 1) return path.resolve(workspaceRoots[0]);
  if (workspaceRoots?.length > 1) {
    const withMarker = workspaceRoots.filter((r) => r && hasRepoMarker(path.resolve(r)));
    if (withMarker.length === 1) return path.resolve(withMarker[0]);
    if (withMarker.length > 1) return { ambiguous: true, roots: withMarker.map((r) => path.resolve(r)) };
    return path.resolve(workspaceRoots[0]);
  }
  return findRepoRoot();
}

export function resolveRepoRoot(workspaceRoots = []) {
  const picked = pickWorkspaceRoot(workspaceRoots);
  if (picked?.ambiguous) return picked.roots[0];
  return picked;
}

export function resolveWorkspaceAmbiguity(workspaceRoots = []) {
  if (!workspaceRoots?.length || workspaceRoots.length === 1) return { ok: true };
  const withMarker = workspaceRoots.filter((r) => r && hasRepoMarker(path.resolve(r)));
  if (withMarker.length > 1) return { ok: false, reason: 'multi-root-ambiguous', roots: withMarker };
  return { ok: true };
}

export function resolveRepoKey(workspaceRoots = []) {
  if (process.env.MDATEC_REPO_KEY) return process.env.MDATEC_REPO_KEY;
  const picked = pickWorkspaceRoot(workspaceRoots);
  if (picked?.ambiguous) return `ambiguous:${picked.roots.length}`;
  return repoKeyFromRoot(picked);
}

export function resolveRepoKeyFromPath(rawPath, workspaceRoots = []) {
  if (!rawPath) return resolveRepoKey(workspaceRoots);
  const roots = (workspaceRoots?.length ? workspaceRoots : [findRepoRoot()]).map((r) => path.resolve(r));
  let absolute = path.isAbsolute(rawPath) ? path.normalize(rawPath) : null;
  if (!absolute) {
    for (const root of roots) {
      const candidate = path.resolve(root, rawPath);
      if (fs.existsSync(candidate) || fs.existsSync(path.join(candidate, '.git'))) {
        absolute = candidate;
        break;
      }
    }
    if (!absolute) absolute = path.resolve(roots[0], rawPath);
  }
  let dir = absolute;
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(dir, '.git')) || hasRepoMarker(dir)) {
      return repoKeyFromRoot(dir);
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return repoKeyFromRoot(path.dirname(absolute));
}