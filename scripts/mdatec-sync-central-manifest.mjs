#!/usr/bin/env node
/** Copia managedPaths do central → App e actualiza .mdatec/version.lock */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(__dirname, '..');
const CENTRAL = path.resolve(APP, '..', 'MDATEC-Metodologia');

function sha256File(file) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

const manifest = JSON.parse(
  fs.readFileSync(path.join(CENTRAL, 'packages', 'core', 'materialize-manifest.json'), 'utf8')
);
const staged = {};
for (const entry of manifest.managedPaths) {
  const src = path.join(CENTRAL, entry.src);
  const dest = path.join(APP, entry.dest);
  if (!fs.existsSync(src)) throw new Error(`Fonte em falta: ${entry.src}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  staged[entry.dest.replace(/\\/g, '/')] = sha256File(dest);
}

const lock = {
  schemaVersion: 1,
  metodologiaVersion: manifest.metodologiaVersion,
  materializedAt: new Date().toISOString(),
  centralRootHint: 'MDATEC-Metodologia (fonte oficial)',
  files: staged,
};
fs.writeFileSync(path.join(APP, '.mdatec', 'version.lock'), JSON.stringify(lock, null, 2) + '\n');
fs.writeFileSync(
  path.join(APP, '.mdatec', 'materialize.manifest.json'),
  JSON.stringify({ ...manifest, target: APP, materializedAt: lock.materializedAt }, null, 2) + '\n'
);
console.log(`Sincronizado v${manifest.metodologiaVersion} (${manifest.managedPaths.length} artefactos).`);