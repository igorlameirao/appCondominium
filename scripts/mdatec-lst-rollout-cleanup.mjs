#!/usr/bin/env node
/**
 * Remove imports mortos do rollout e corrige this.page=1 antes do HTTP em filtros.
 * Uso: node scripts/mdatec-lst-rollout-cleanup.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const FEATURES = path.join(import.meta.dirname, '../frontend/src/app/features');

const fixFilter = [
  'categoriachamado/categoriachamado-list.component.ts',
  'veiculotipo/veiculotipo-list.component.ts',
  'veiculomodelo/veiculomodelo-list.component.ts',
  'veiculofabricante/veiculofabricante-list.component.ts',
];

const applyFilterOld = /applyFilter\(\): void \{\s*this\.page = 1;\s*this\.loadPage\(1\);\s*\}/;
const applyFilterNew = `applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }`;

for (const rel of fixFilter) {
  const f = path.join(FEATURES, rel);
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace(applyFilterOld, applyFilterNew);
  s = s.replace(/(\s+)this\.page = 1;\s*\n(\s*this\.loadPage\(1, undefined, 'limpar'\);)/g, '\n$2');
  fs.writeFileSync(f, s);
  console.log('filter fix', rel);
}

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.name.endsWith('-list.component.ts')) acc.push(p);
  }
  return acc;
}

let cleaned = 0;
for (const f of walk(FEATURES)) {
  let s = fs.readFileSync(f, 'utf8');
  if (!s.includes('processarSucessoConsultaPaginada')) continue;
  if (!s.includes('finalizarConsultaListaSucesso')) continue;
  const orig = s;
  s = s.replace(/\n  finalizarConsultaListaErro,\n  finalizarConsultaListaSucesso,/g, '');
  s = s.replace(/  finalizarConsultaListaErro,\n  finalizarConsultaListaSucesso,\n/g, '');
  if (s !== orig) {
    fs.writeFileSync(f, s);
    cleaned++;
    console.log('imports', path.relative(FEATURES, f).replace(/\\/g, '/'));
  }
}

// guardaencomenda: usa finalizar* de propósito; remover só imports mortos de processar*
const guarda = path.join(FEATURES, 'guardaencomenda/guardaencomenda-list.component.ts');
let gs = fs.readFileSync(guarda, 'utf8');
if (gs.includes('processarSucessoConsultaPaginada')) {
  gs = gs.replace(
    /import \{\s*processarErroConsultaPaginada,\s*processarSucessoConsultaPaginada,\s*\} from '\.\.\/\.\.\/shared\/lista-sge\/lista-sge-consulta-paginada\.util';\r?\n/,
    '',
  );
  fs.writeFileSync(guarda, gs);
  console.log('imports guardaencomenda removed unused processar*');
}

// respostaListaPaginadaCoerente morto quando usa processarSucesso*
let coerente = 0;
for (const f of walk(FEATURES)) {
  let s = fs.readFileSync(f, 'utf8');
  if (!s.includes('processarSucessoConsultaPaginada')) continue;
  if (!s.includes('respostaListaPaginadaCoerente')) continue;
  if (s.includes('respostaListaPaginadaCoerente(')) continue;
  const orig = s;
  s = orig.replace(
    /(import \{[^}]*),\s*respostaListaPaginadaCoerente,([^}]*\} from '\.\.\/\.\.\/shared\/lista-sge\/lista-sge-pagina\.util';)/,
    '$1$2',
  );
  s = s.replace(
    /(import \{)\s*respostaListaPaginadaCoerente,\s*([^}]*\} from '\.\.\/\.\.\/shared\/lista-sge\/lista-sge-pagina\.util';)/,
    '$1 $2',
  );
  if (s !== orig) {
    fs.writeFileSync(f, s);
    coerente++;
    console.log('coerente import', path.relative(FEATURES, f).replace(/\\/g, '/'));
  }
}

console.log('cleaned import blocks:', cleaned, 'coerente imports:', coerente);