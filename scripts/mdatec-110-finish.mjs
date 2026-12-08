#!/usr/bin/env node
/**
 * Conclusão MDATEC 1.1.0 — executar no terminal Windows (fora do shell do Agent).
 * node scripts/mdatec-110-finish.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(__dirname, '..');
const CENTRAL = path.resolve(APP, '..', 'MDATEC-Metodologia');

function run(cmd, args, cwd = APP) {
  console.log('\n>>', cmd, args.join(' '));
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if ((r.status ?? 1) !== 0) return r.status ?? 1;
  return 0;
}

function mergeCatalog() {
  const cat = path.join(APP, 'docs', 'mdatec-metodologia', 'catalogo-referencias-homologadas.json');
  const frag = path.join(__dirname, 'mdatec-11-payload', 'catalogo-lista-fila-email.fragment.json');
  if (!fs.existsSync(frag)) return 0;
  const data = JSON.parse(fs.readFileSync(cat, 'utf8'));
  if (data.referencias.some((r) => r.id === 'lista-fila-email')) {
    console.log('Catálogo: lista-fila-email já presente.');
    return 0;
  }
  JSON.parse(fs.readFileSync(frag, 'utf8'));
  data.referencias.push(JSON.parse(fs.readFileSync(frag, 'utf8')));
  fs.writeFileSync(cat, JSON.stringify(data, null, 2) + '\n');
  console.log('Catálogo: entrada lista-fila-email adicionada.');
  return 0;
}

let code = 0;
if (fs.existsSync(path.join(CENTRAL, 'scripts', 'mdatec-materialize.mjs'))) {
  code |= run(process.execPath, [path.join(__dirname, 'mdatec-11-install-central.mjs')]);
  code |= run(process.execPath, [
    path.join(CENTRAL, 'scripts', 'mdatec-materialize.mjs'),
    '--target',
    APP,
    '--force-same-version',
  ]);
} else {
  console.warn('Central não encontrado — materialize local.');
  code |= run(process.execPath, [path.join(__dirname, 'mdatec-materialize-local-110.mjs')]);
}
code |= mergeCatalog();
code |= run(process.execPath, [path.join(__dirname, 'mdatec-verify.mjs')]);
code |= run(process.execPath, [path.join(APP, '.cursor', 'hooks', 'mdatec-selftest.mjs')]);

const lock = JSON.parse(fs.readFileSync(path.join(APP, '.mdatec', 'version.lock'), 'utf8'));
console.log('\nVersão materializada:', lock.metodologiaVersion);
process.exit(code);