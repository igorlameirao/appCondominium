#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (!target) {
  console.error('Uso: node validate-governance-json.mjs <repo-sistema>');
  process.exit(2);
}
const files = [
  path.join(target, 'docs/mdatec-metodologia/arquivos-protegidos.json'),
  path.join(target, 'docs/mdatec-metodologia/catalogo-referencias-homologadas.json'),
  path.join(target, '.mdatec/project.json'),
];
let fails = 0;
for (const f of files) {
  try {
    JSON.parse(fs.readFileSync(f, 'utf8'));
    console.log(`OK ${path.relative(target, f)}`);
  } catch (e) {
    console.error(`FAIL ${f}: ${e.message}`);
    fails++;
  }
}
process.exit(fails ? 1 : 0);