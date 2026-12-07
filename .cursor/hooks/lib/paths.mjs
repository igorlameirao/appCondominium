import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';

const CASE_INSENSITIVE = process.platform === 'win32';

export function normalizePath(input, workspaceRoots = []) {
  if (!input || typeof input !== 'string') return null;
  let raw = input.trim().replace(/\//g, '\\');
  raw = raw.replace(/^["']|["']$/g, '');

  const repoRoot = findRepoRoot();
  let absolute;
  if (path.isAbsolute(raw)) {
    absolute = path.normalize(raw);
  } else {
    const roots = (workspaceRoots?.length ? workspaceRoots : [repoRoot]).map((r) => path.resolve(r));
    let matched = path.resolve(repoRoot, raw.replace(/\//g, path.sep));
    for (const root of roots) {
      const candidate = path.resolve(root, raw.replace(/\//g, path.sep));
      const rel = path.relative(root, candidate);
      if (!rel.startsWith('..') && !path.isAbsolute(rel)) {
        matched = candidate;
        break;
      }
    }
    absolute = path.normalize(matched);
  }

  const rel = path.relative(repoRoot, absolute);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    const lower = CASE_INSENSITIVE ? absolute.toLowerCase() : absolute;
    return lower.split(path.sep).join('/');
  }
  const posix = rel.split(path.sep).join('/');
  return CASE_INSENSITIVE ? posix.toLowerCase() : posix;
}

export function collapseDotSegments(posixPath) {
  if (!posixPath) return null;
  const parts = posixPath.split('/').filter((p) => p && p !== '.');
  const out = [];
  for (const part of parts) {
    if (part === '..') {
      out.pop();
      continue;
    }
    out.push(part);
  }
  return out.join('/');
}

export function matchesProtectedRule(normalizedPath, ruleRaw) {
  const rule = collapseDotSegments(
    CASE_INSENSITIVE ? ruleRaw.toLowerCase().replace(/\\/g, '/') : ruleRaw.replace(/\\/g, '/')
  );
  const np = collapseDotSegments(normalizedPath);
  if (!rule || !np) return false;
  if (rule.endsWith('/')) {
    const base = rule.slice(0, -1);
    return np === base || np.startsWith(rule);
  }
  if (np === rule) return true;
  return np.startsWith(`${rule}/`);
}

export function pathHasReadOnlySegment(normalizedPath, segments) {
  if (!normalizedPath) return false;
  const parts = normalizedPath.split('/');
  const lowerParts = CASE_INSENSITIVE ? parts.map((p) => p.toLowerCase()) : parts;
  for (const seg of segments) {
    const s = CASE_INSENSITIVE ? seg.toLowerCase() : seg;
    if (lowerParts.includes(s)) return true;
  }
  return false;
}