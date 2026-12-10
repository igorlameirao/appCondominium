import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  evaluateFormGridContract,
  isFormGridLegacyAllowed,
  normalizeRepoPath,
} from './form-grid-contract.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function defaultContractsPath() {
  return path.join(__dirname, '..', 'contracts', 'ui-sge.json');
}

export function loadContracts(file) {
  const p = file ?? defaultContractsPath();
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function matchPattern(text, spec) {
  const re = new RegExp(spec.pattern, spec.flags ?? '');
  return re.test(text);
}

function whenAll(text, specs) {
  return specs.every((s) => matchPattern(text, s));
}

function whenAny(text, specs) {
  return specs.some((s) => matchPattern(text, s));
}

function unlessAny(text, specs) {
  if (!specs?.length) return false;
  return specs.some((s) => matchPattern(text, s));
}

function classifySurface(filePath) {
  const p = (filePath ?? '').replace(/\\/g, '/');
  if (/-list\.component\.ts$/i.test(p)) return ['list-component', 'feature-ts', 'any'];
  if (/-list\.component\.css$/i.test(p)) return ['list-css', 'any'];
  if (/-form\.component\.ts$/i.test(p)) return ['form-component', 'feature-ts', 'any'];
  if (/\/features\//i.test(p) && /\.ts$/i.test(p)) return ['feature-ts', 'any'];
  return ['any'];
}

export function evaluateRulesOnText(text, filePath, contracts) {
  const c = contracts ?? loadContracts();
  const surfaces = classifySurface(filePath);
  const violations = [];

  for (const rule of c.rules ?? []) {
    if (rule.engine && rule.engine !== 'regex') continue;
    const ruleSurfaces = rule.surfaces ?? ['any'];
    if (!ruleSurfaces.some((s) => surfaces.includes(s))) continue;
    if (rule.requiresAll && !whenAll(text, rule.requiresAll)) continue;

    let triggered = false;
    if (rule.whenAll) triggered = whenAll(text, rule.whenAll);
    else if (rule.whenAny) triggered = whenAny(text, rule.whenAny);
    else continue;

    if (!triggered) continue;
    if (unlessAny(text, rule.unlessAny ?? [])) continue;

    violations.push({
      id: rule.id,
      severity: rule.severity ?? 'error',
      description: rule.description,
      file: filePath,
    });
  }
  return violations;
}

export function evaluateListPair(tsPath, tsText, cssText, contracts) {
  return evaluateRulesOnText(`${tsText}\n${cssText ?? ''}`, tsPath, contracts);
}

export function listListComponents(rootDir) {
  const out = [];
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/-list\.component\.ts$/i.test(ent.name)) out.push(full);
    }
  }
  walk(rootDir);
  return out;
}

export function listFormComponents(rootDir, repoRoot) {
  const out = [];
  const root = path.resolve(rootDir);
  const base = path.resolve(repoRoot ?? root);
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/-form\.component\.ts$/i.test(ent.name)) {
        out.push(normalizeRepoPath(path.relative(base, full)));
      }
    }
  }
  walk(root);
  return out;
}

export function scanFeaturesDir(featuresRoot, contracts, repoRoot) {
  const violations = [];
  const root = repoRoot ?? path.resolve(featuresRoot, '..', '..', '..');
  for (const tsPath of listListComponents(featuresRoot)) {
    const tsText = fs.readFileSync(tsPath, 'utf8');
    const cssPath = tsPath.replace(/\.ts$/i, '.css');
    const cssText = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
    violations.push(...evaluateListPair(tsPath, tsText, cssText, contracts));
  }
  for (const rel of listFormComponents(featuresRoot, root)) {
    if (isFormGridLegacyAllowed(rel)) continue;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const tsText = fs.readFileSync(abs, 'utf8');
    violations.push(...evaluateFormGridContract(rel, tsText));
  }
  return violations;
}

export function hasBlockingViolations(violations) {
  return violations.some((v) => v.severity === 'error');
}