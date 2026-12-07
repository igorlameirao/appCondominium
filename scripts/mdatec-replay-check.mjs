#!/usr/bin/env node
/**
 * Replay não destrutivo MDATEC 1.0.5 — só leitura de artefatos.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
function ok(label, cond) {
  if (cond) console.log('OK', label);
  else {
    console.error('FAIL', label);
    fail++;
  }
}

const orch = fs.readFileSync(path.join(root, '.cursor/rules/mdatec-orquestrador-appcondominium.mdc'), 'utf8');
const indice = fs.readFileSync(path.join(root, 'docs/mdatec-metodologia/INDICE-mdatec.md'), 'utf8');
const catalog = JSON.parse(
  fs.readFileSync(path.join(root, 'docs/mdatec-metodologia/catalogo-referencias-homologadas.json'), 'utf8')
);

ok('skill listagens referenciada no INDICE', indice.includes('listagens-sge-viewport'));
ok('orquestrador aponta INDICE', orch.includes('INDICE-mdatec.md'));
ok('orquestrador sem skill removida tabelas-paginacao', !orch.includes('tabelas-paginacao-responsiva'));
ok('skill consolidada existe', fs.existsSync(path.join(root, '.cursor/skills/listagens-sge-viewport/SKILL.md')));
ok('skills legadas removidas', !fs.existsSync(path.join(root, '.cursor/skills/padronizacao-listagens')));
ok('fallback subagent no orquestrador', orch.includes('limitacao: subagent'));
ok('lista chamados homologada no catalogo', catalog.referencias.some((r) => r.id === 'lista-controle-chamados' && r.statusHomologacao === 'homologado'));
ok('agent angular sem rbac fantasma', !fs.readFileSync(path.join(root, '.cursor/agents/mdatec-angular.md'), 'utf8').includes('rbac-catalogo'));

const naturezas = ['cadastro', 'lista', 'operacional-legado', 'backend'];
ok('triagem natureza no orquestrador', naturezas.every((n) => orch.includes(n)));

process.exit(fail ? 1 : 0);