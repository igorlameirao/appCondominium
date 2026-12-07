#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (!target) {
  console.error('Uso: node validate-catalog-references.mjs <repo-sistema>');
  process.exit(2);
}

const catalogPath = path.join(target, 'docs/mdatec-metodologia/catalogo-referencias-homologadas.json');
if (!fs.existsSync(catalogPath)) {
  console.error(`Catálogo em falta: ${catalogPath}`);
  process.exit(1);
}

let catalog;
try {
  catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
} catch (e) {
  console.error(`JSON inválido: ${e.message}`);
  process.exit(1);
}

let fails = 0;
let warns = 0;
for (const ref of catalog.referencias ?? []) {
  const arquivos = ref.arquivos ?? [];
  if (!arquivos.length) {
    console.warn(`WARN ${ref.id}: sem arquivos listados`);
    warns++;
    continue;
  }
  const status = ref.statusHomologacao ?? 'candidato';
  const vis = ref.homologacaoVisual?.status;
  const fun = ref.homologacaoFuncional?.status;
  if (status === 'homologado' && vis && vis !== 'aprovada' && vis !== 'aprovada_com_ressalvas') {
    console.warn(`WARN ${ref.id}: statusHomologacao homologado mas homologacaoVisual=${vis}`);
    warns++;
  }
  if (status === 'homologado' && fun && fun !== 'aprovada' && fun !== 'aprovada_com_ressalvas') {
    console.warn(`WARN ${ref.id}: homologacaoFuncional=${fun}`);
    warns++;
  }
  for (const rel of arquivos) {
    const file = path.join(target, rel.replace(/\\/g, '/'));
    if (!fs.existsSync(file)) {
      console.error(`MISSING ${ref.id} [${status}]: ${rel}`);
      fails++;
    } else {
      console.log(`OK ${ref.id}: ${rel}`);
    }
  }
}

if (fails) {
  console.error(`${fails} referência(s) com caminho inexistente`);
  process.exit(1);
}
console.log(`validate-catalog-references OK (warnings: ${warns})`);
