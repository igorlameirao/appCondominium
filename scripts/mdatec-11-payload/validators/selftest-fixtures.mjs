import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateRulesOnText, hasBlockingViolations, loadContracts } from './lib/engine.mjs';
import { evaluateFormGridTemplate } from './lib/form-grid-contract.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadFixture(name) {
  const file = path.join(__dirname, 'fixtures', name);
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/export const template = `([\s\S]*)`;/);
  return m ? m[1] : raw;
}

function loadFixtureStyles(name) {
  const file = path.join(__dirname, 'fixtures', name);
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/export const styles = `([\s\S]*)`;/);
  return m ? m[1] : '';
}

export function runSelftest() {
  const contracts = loadContracts();
  let ok = true;

  const negative = [
    ['negative/lista-fila-regressao-v1.ts', ['LST-01', 'LST-02']],
    ['negative/lista-ngif-table.ts', ['LST-02']],
    ['negative/combo-texto-abaixo.ts', ['CBX-01']],
    ['negative/data-sem-feedback.ts', ['DAT-01']],
    ['negative/bypass-hooks.ts', ['BYP-01']],
  ];

  for (const [file, expectIds] of negative) {
    const text = loadFixture(file);
    const v = evaluateRulesOnText(text, 'features/x/x-list.component.ts', contracts);
    for (const id of expectIds) {
      if (!v.some((x) => x.id === id)) {
        console.error(`FAIL negative ${file}: esperava ${id}`);
        ok = false;
      }
    }
    if (hasBlockingViolations(v) === false && expectIds.some((id) => contracts.rules.find((r) => r.id === id)?.severity === 'error')) {
      console.error(`FAIL negative ${file}: deveria bloquear`);
      ok = false;
    }
  }

  const pos = loadFixture('positive/fila-email-ok.ts');
  const vp = evaluateRulesOnText(pos, 'features/fila-email/fila-email-list.component.ts', contracts);
  const posCss = ':host .lst-grade { table-layout: fixed; }\n' + pos;
  const vp2 = evaluateRulesOnText(posCss, 'features/fila-email/fila-email-list.component.ts', contracts);
  if (hasBlockingViolations(vp) || hasBlockingViolations(vp2)) {
    console.error('FAIL positive fila-email-ok:', vp, vp2);
    ok = false;
  }

  const negFrm = loadFixture('negative/form-grid-host-sem-fg-col.ts');
  const vFrmNeg = evaluateFormGridTemplate(negFrm, '', 'features/demo/demo-form.component.ts');
  if (!vFrmNeg.some((x) => x.id === 'FRM-01')) {
    console.error('FAIL negative form-grid-host-sem-fg-col: esperava FRM-01');
    ok = false;
  }

  const posFrmTpl = loadFixture('positive/form-grid-fg-col-ok.ts');
  const posFrmStyles = loadFixtureStyles('positive/form-grid-fg-col-ok.ts');
  const vFrmPos = evaluateFormGridTemplate(posFrmTpl, posFrmStyles, 'features/app-banner/app-banner-form.component.ts');
  if (vFrmPos.length > 0) {
    console.error('FAIL positive form-grid-fg-col-ok:', vFrmPos);
    ok = false;
  }

  if (ok) console.log('selftest-fixtures OK');
  return ok;
}

if (process.argv[1] && process.argv[1].includes('selftest-fixtures')) {
  process.exit(runSelftest() ? 0 : 1);
}