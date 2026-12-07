import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';

let cache = null;

const DEFAULTS = {
  schemaVersion: 1,
  systemId: 'unknown',
  displayName: 'Projeto',
  governanceDir: 'docs/mdatec-metodologia',
  commandPrefix: 'MDATEC',
  repoRootMarkers: [],
  orchestratorRule: 'mdatec-orquestrador',
  forbiddenExternalRoots: [],
};

const DISK_PROJECT_MARKERS = [
  path.join('.mdatec', 'project.json'),
  path.join('docs', 'mdatec-metodologia', 'arquivos-protegidos.json'),
];

export function hasDiskProjectMarker(rootDir) {
  const root = path.resolve(rootDir);
  return DISK_PROJECT_MARKERS.some((m) => fs.existsSync(path.join(root, m)));
}

function checkMarkersAtRoot(rootDir, markerRelPaths) {
  const root = path.resolve(rootDir);
  if (!markerRelPaths?.length) return { ok: true, root, missing: [] };
  const missing = markerRelPaths.filter((m) => !fs.existsSync(path.join(root, m.replace(/\//g, path.sep))));
  return { ok: missing.length === 0, root, missing };
}

function isPathWithinRoot(child, root) {
  const c = path.resolve(child);
  const r = path.resolve(root);
  const rel = path.relative(r, c);
  if (rel === '') return true;
  return !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function loadProjectProfile() {
  if (cache) return cache;
  const root = findRepoRoot();
  const profilePath = path.join(root, '.mdatec', 'project.json');
  if (!fs.existsSync(profilePath)) {
    cache = { ...DEFAULTS, _root: root, _from: 'defaults' };
    return cache;
  }
  try {
    const json = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    cache = {
      ...DEFAULTS,
      ...json,
      governanceDir: (json.governanceDir ?? DEFAULTS.governanceDir).replace(/\\/g, '/'),
      commandPrefix: String(json.commandPrefix ?? DEFAULTS.commandPrefix).toUpperCase(),
      _root: root,
      _from: 'file',
    };
    return cache;
  } catch {
    cache = { ...DEFAULTS, _root: root, _from: 'parse-error' };
    return cache;
  }
}

export function governanceDirAbs() {
  const p = loadProjectProfile();
  return path.join(p._root, p.governanceDir);
}

/**
 * Identifica o projeto ativo: raiz canónica via findRepoRoot() + marcadores em disco.
 * workspace_roots do Cursor é validação cruzada (isolamento), não substitui a raiz canónica.
 */
export function identifyActiveProject(workspaceRoots = []) {
  const profile = loadProjectProfile();
  if (profile._from !== 'file') {
    return { ok: false, reason: 'project-profile-missing', systemId: profile.systemId };
  }

  const canonical = path.resolve(findRepoRoot());
  if (!hasDiskProjectMarker(canonical)) {
    return { ok: false, reason: 'disk-marker-missing', systemId: profile.systemId, canonical };
  }

  const markers = profile.repoRootMarkers ?? [];
  const atCanonical = checkMarkersAtRoot(canonical, markers);
  if (!atCanonical.ok) {
    return {
      ok: false,
      reason: 'repo-markers-mismatch',
      systemId: profile.systemId,
      markers,
      missing: atCanonical.missing,
      canonical,
    };
  }

  if (workspaceRoots?.length) {
    for (const wr of workspaceRoots) {
      if (!wr || typeof wr !== 'string') continue;
      const abs = path.resolve(wr);
      if (isPathWithinRoot(abs, canonical) || isPathWithinRoot(canonical, abs)) continue;
      if (hasDiskProjectMarker(abs)) {
        return {
          ok: false,
          reason: 'workspace-root-outside-project',
          systemId: profile.systemId,
          canonical,
          foreignRoot: abs,
        };
      }
    }
  }

  return { ok: true, systemId: profile.systemId, root: canonical, reason: 'canonical-root' };
}

/** @deprecated use identifyActiveProject */
export function assertWorkspaceMarkers(workspaceRoots = []) {
  return identifyActiveProject(workspaceRoots);
}

export function normalizedPathWithinProject(normalizedPath, projectRoot) {
  if (!normalizedPath || !projectRoot) return false;
  const root = path.resolve(projectRoot);
  if (path.isAbsolute(normalizedPath.replace(/\//g, path.sep))) {
    const abs = path.normalize(normalizedPath.replace(/\//g, path.sep));
    return isPathWithinRoot(abs, root);
  }
  const abs = path.resolve(root, normalizedPath.replace(/\//g, path.sep));
  return isPathWithinRoot(abs, root);
}

export function resetProjectProfileCache() {
  cache = null;
}