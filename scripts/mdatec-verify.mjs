#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const validators = path.join(root, 'scripts', 'mdatec-validators', 'run-contracts.mjs');
const selftest = path.join(root, '.cursor', 'hooks', 'mdatec-selftest.mjs');

function run(nodeArgs) {
  const r = spawnSync(process.execPath, nodeArgs, { cwd: root, stdio: 'inherit' });
  return r.status ?? 1;
}

let code = 0;
if (fs.existsSync(validators)) code |= run([validators, '--selftest']);
else console.warn('Aviso: scripts/mdatec-validators ausente.');

if (fs.existsSync(selftest)) code |= run([selftest]);

const features = path.join(root, 'frontend', 'src', 'app', 'features');
if (fs.existsSync(validators) && fs.existsSync(features)) {
  code |= run([validators, '--scan', features]);
}

process.exit(code);