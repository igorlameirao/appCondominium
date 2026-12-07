import { matchesProtectedRule, normalizePath, collapseDotSegments } from './paths.mjs';
import { grantsFileRelativePath, listValidProtegidos } from './grants-store.mjs';

export function authFileRelativePath() {
  return grantsFileRelativePath();
}

export function isAuthorizedForPath(conversationId, normalizedPath, repoKey) {
  if (!conversationId || !normalizedPath) return { ok: false };
  for (const entry of listValidProtegidos(conversationId, repoKey)) {
    for (const p of entry.paths ?? []) {
      const norm = collapseDotSegments(normalizePath(p, []) ?? p.replace(/\\/g, '/'));
      if (!norm) continue;
      if (normalizedPath === norm || matchesProtectedRule(normalizedPath, norm)) {
        return { ok: true, id: entry.id };
      }
    }
    for (const prefix of entry.pathPrefixes ?? []) {
      if (matchesProtectedRule(normalizedPath, prefix)) return { ok: true, id: entry.id };
    }
  }
  return { ok: false };
}
