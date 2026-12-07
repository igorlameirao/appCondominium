import fs from 'node:fs';
import path from 'node:path';

const MARKERS = [
  path.join('.mdatec', 'project.json'),
  path.join('docs', 'mdatec-metodologia', 'arquivos-protegidos.json'),
  path.join('docs', 'sco-metodologia', 'arquivos-protegidos.json'),
];

let cachedRoot = null;

export function findRepoRoot(start = process.cwd()) {
  if (cachedRoot) return cachedRoot;
  let dir = path.resolve(start);
  for (let i = 0; i < 14; i++) {
    for (const marker of MARKERS) {
      if (fs.existsSync(path.join(dir, marker))) {
        cachedRoot = dir;
        return dir;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(start);
}

export function resetRepoRootCache() {
  cachedRoot = null;
}