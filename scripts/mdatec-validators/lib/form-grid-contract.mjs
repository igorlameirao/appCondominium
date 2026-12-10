import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * FRM-01: filhos diretos de `.form-grid` (grade SCO 12 colunas) devem declarar `fg-col-*`
 * ou estar em `.form-group` com `fg-col-*`. Hosts Angular (`app-*`) contam como filho direto.
 */

const FRM_ID = 'FRM-01';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const RELAXED_GRID_CLASS_RE =
  /__(?:destino-linha|linha(?:-\d+)?|campos|grade)\b|[-_]dados(?:__|$)|[-_]campos\b|smtp-dados|pessoa-(?:pf|pj|contatos|vinculo)-dados|config-condominio-retencao__campos/i;

export function extractInlineTemplate(tsText) {
  const m = tsText.match(/template\s*:\s*`([\s\S]*?)`\s*,?\s*(?:styles|styleUrl|templateUrl|standalone)/);
  return m ? m[1] : null;
}

export function extractComponentStyles(tsText) {
  const m = tsText.match(/styles\s*:\s*\[\s*`([\s\S]*?)`\s*\]/);
  return m ? m[1] : '';
}

export function classesWithCustomGridTemplate(stylesText) {
  const out = new Set();
  if (!stylesText) return out;
  const re = /\.([a-zA-Z0-9_-]+)\s*\{[^}]*grid-template-columns\s*:/gi;
  let m;
  while ((m = re.exec(stylesText)) !== null) {
    out.add(m[1]);
  }
  return out;
}

function hasClass(token, name) {
  return new RegExp(`\\b${name}\\b`).test(token);
}

function extractClassAttr(openTag) {
  const m = openTag.match(/\bclass\s*=\s*"([^"]*)"/i);
  return m ? m[1] : '';
}

function isRelaxedFormGrid(classAttr, customGridClasses) {
  const parts = classAttr.split(/\s+/).filter(Boolean);
  if (parts.some((p) => RELAXED_GRID_CLASS_RE.test(p))) return true;
  if (parts.some((p) => customGridClasses.has(p))) return true;
  return false;
}

function extractBalancedDiv(text, start) {
  let depth = 1;
  let i = start;
  while (i < text.length && depth > 0) {
    const nextOpen = text.indexOf('<div', i);
    const nextClose = text.indexOf('</div>', i);
    if (nextClose === -1) {
      return { inner: text.slice(start), end: text.length };
    }
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
    } else {
      depth -= 1;
      if (depth === 0) {
        return { inner: text.slice(start, nextClose), end: nextClose + 6 };
      }
      i = nextClose + 6;
    }
  }
  return { inner: text.slice(start), end: text.length };
}

function parseDirectChildTags(inner) {
  const tags = [];
  let i = 0;
  while (i < inner.length) {
    while (i < inner.length && /\s/.test(inner[i])) i += 1;
    if (i >= inner.length) break;
    if (inner.startsWith('<!--', i)) {
      const end = inner.indexOf('-->', i);
      i = end === -1 ? inner.length : end + 3;
      continue;
    }
    if (inner[i] !== '<') {
      i += 1;
      continue;
    }
    const tagMatch = inner.slice(i).match(/^<([a-zA-Z0-9-]+)/);
    if (!tagMatch) {
      i += 1;
      continue;
    }
    const name = tagMatch[1];
    const closeAng = inner.indexOf('>', i);
    if (closeAng === -1) break;
    const openTag = inner.slice(i, closeAng + 1);
    tags.push({ name, openTag });
    i = closeAng + 1;
    const selfClose = /\/\s*>$/.test(openTag);
    const voidLike = /^(input|img|br|hr|meta|link)$/i.test(name);
    if (!selfClose && !voidLike && name === 'div') {
      const { end } = extractBalancedDiv(inner, i);
      i = end;
    } else if (!selfClose && !voidLike && name === 'ng-container') {
      const endTag = inner.indexOf('</ng-container>', i);
      i = endTag === -1 ? inner.length : endTag + 15;
    }
  }
  return tags;
}

function childIsAllowed(openTag, relaxed) {
  const nameMatch = openTag.match(/^<([a-zA-Z0-9-]+)/);
  const name = nameMatch ? nameMatch[1] : '';
  if (name === 'ng-container') return true;
  if (/^input$/i.test(name) && /\btype\s*=\s*"hidden"/i.test(openTag)) return true;

  const cls = extractClassAttr(openTag);
  const hasFg = /\bfg-col-\d+\b/.test(cls);
  const hasFormGroup = hasClass(cls, 'form-group');

  if (hasFg) return true;
  if (relaxed && hasFormGroup) return true;
  return false;
}

export function findFormGridBlocks(template) {
  const blocks = [];
  const re = /<div\b[^>]*\bclass\s*=\s*"[^"]*\bform-grid\b[^"]*"[^>]*>/gi;
  let m;
  while ((m = re.exec(template)) !== null) {
    const fullOpen = m[0];
    const cls = extractClassAttr(fullOpen);
    const startInner = m.index + fullOpen.length;
    const { inner } = extractBalancedDiv(template, startInner);
    blocks.push({ classAttr: cls, inner });
  }
  return blocks;
}

export function evaluateFormGridTemplate(template, stylesText, filePath) {
  if (!template) return [];
  const customGrid = classesWithCustomGridTemplate(stylesText);
  const violations = [];

  for (const block of findFormGridBlocks(template)) {
    const relaxed = isRelaxedFormGrid(block.classAttr, customGrid);
    for (const child of parseDirectChildTags(block.inner)) {
      if (childIsAllowed(child.openTag, relaxed)) continue;
      const snippet = child.openTag.replace(/\s+/g, ' ').slice(0, 120);
      violations.push({
        id: FRM_ID,
        severity: 'error',
        description: relaxed
          ? `Filho direto de form-grid sem form-group/fg-col: ${snippet}`
          : `Filho direto de form-grid (grade 12 col) sem fg-col-*: ${snippet}`,
        file: filePath,
      });
    }
  }
  return violations;
}

export function evaluateFormGridContract(relativePath, tsText) {
  const template = extractInlineTemplate(tsText);
  if (template === null) return [];
  const styles = extractComponentStyles(tsText);
  return evaluateFormGridTemplate(template, styles, relativePath);
}

export function normalizeRepoPath(p) {
  return (p ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
}

export function loadFormGridLegacyAllowlistSync() {
  const file = path.join(__dirname, '..', 'contracts', 'form-grid-legacy.json');
  if (!fs.existsSync(file)) return new Set();
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return new Set((data.files ?? []).map(normalizeRepoPath));
}

export function isFormGridLegacyAllowed(relativePath) {
  const normalized = normalizeRepoPath(relativePath);
  return loadFormGridLegacyAllowlistSync().has(normalized);
}