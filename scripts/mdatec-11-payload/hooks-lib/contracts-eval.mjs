import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { findRepoRoot } from './repo-root.mjs';

const SURFACE_RE =
  /-list\.component\.(ts|css)$|-form\.component\.(ts|css)$|\/features\/.*\.(ts|css)$/i;

export function isContractSurface(relativePath) {
  if (!relativePath) return false;
  const p = relativePath.replace(/\\/g, '/').toLowerCase();
  return SURFACE_RE.test(p);
}

function validatorsRoot(repoRoot) {
  return path.join(repoRoot, 'scripts', 'mdatec-validators');
}

export function validatorsAvailable(repoRoot = findRepoRoot()) {
  return fs.existsSync(path.join(validatorsRoot(repoRoot), 'run-contracts.mjs'));
}

export async function evaluatePathOnDisk(relativePath, repoRoot = findRepoRoot()) {
  const root = validatorsRoot(repoRoot);
  const enginePath = path.join(root, 'lib', 'engine.mjs');
  if (!fs.existsSync(enginePath)) return { ok: true, violations: [], skip: 'validators-missing' };

  const { evaluateListPair, evaluateRulesOnText, hasBlockingViolations, loadContracts } = await import(
    pathToFileURL(enginePath)
  );

  const contracts = loadContracts(path.join(root, 'contracts', 'ui-sge.json'));
  const abs = path.join(repoRoot, relativePath);
  if (!fs.existsSync(abs)) return { ok: true, violations: [] };

  const text = fs.readFileSync(abs, 'utf8');
  let violations = [];

  if (/-list\.component\.ts$/i.test(relativePath)) {
    const cssPath = abs.replace(/\.ts$/i, '.css');
    const cssText = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
    violations = evaluateListPair(relativePath, text, cssText, contracts);
  } else if (/-list\.component\.css$/i.test(relativePath)) {
    const tsPath = abs.replace(/\.css$/i, '.ts');
    const tsText = fs.existsSync(tsPath) ? fs.readFileSync(tsPath, 'utf8') : '';
    violations = evaluateListPair(tsPath.replace(/\\/g, '/').replace(repoRoot.replace(/\\/g, '/'), '').replace(/^\//, ''), tsText, text, contracts);
  } else {
    violations = evaluateRulesOnText(text, relativePath, contracts);
  }

  return { ok: !hasBlockingViolations(violations), violations };
}

export async function evaluateMutationContent(relativePath, newContent, repoRootArg = findRepoRoot()) {
  const repoRoot = repoRootArg;
  const root = validatorsRoot(repoRoot);
  const enginePath = path.join(root, 'lib', 'engine.mjs');
  if (!fs.existsSync(enginePath)) return { ok: true, violations: [], skip: 'validators-missing' };

  const { evaluateListPair, evaluateRulesOnText, hasBlockingViolations, loadContracts } = await import(
    pathToFileURL(enginePath)
  );
  const contracts = loadContracts(path.join(root, 'contracts', 'ui-sge.json'));

  let violations = [];
  if (/-list\.component\.ts$/i.test(relativePath)) {
    const cssAbs = path.join(repoRoot, relativePath.replace(/\.ts$/i, '.css'));
    const cssText = fs.existsSync(cssAbs) ? fs.readFileSync(cssAbs, 'utf8') : '';
    violations = evaluateListPair(relativePath, newContent, cssText, contracts);
  } else {
    violations = evaluateRulesOnText(newContent, relativePath, contracts);
  }
  return { ok: !hasBlockingViolations(violations), violations };
}

export function featureSlugFromPath(relativePath) {
  const m = relativePath.replace(/\\/g, '/').match(/features\/([^/]+)\//i);
  return m ? m[1] : null;
}