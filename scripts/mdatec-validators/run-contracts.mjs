#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  evaluateListPair,
  evaluateRulesOnText,
  hasBlockingViolations,
  loadContracts,
  scanFeaturesDir,
} from './lib/engine.mjs';
import { runSelftest } from './selftest-fixtures.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function usage() {
  console.log(`Uso:
  node run-contracts.mjs --selftest
  node run-contracts.mjs --scan <features-root>
  node run-contracts.mjs --file <path> [--css <path>]`);
}

function printViolations(v) {
  if (!v.length) {
    console.log('OK: nenhuma violacao de contrato.');
    return;
  }
  for (const x of v) {
    console.log(`${x.severity.toUpperCase()} ${x.id} ${x.file ?? ''}: ${x.description}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  if (!args.length) {
    usage();
    process.exit(2);
  }

  if (args[0] === '--selftest') {
    process.exit(runSelftest() ? 0 : 1);
  }

  const contracts = loadContracts();

  if (args[0] === '--scan') {
    const root = path.resolve(args[1] ?? '');
    const repoRoot = path.resolve(__dirname, '..', '..');
    const v = scanFeaturesDir(root, contracts, repoRoot);
    printViolations(v);
    process.exit(hasBlockingViolations(v) ? 1 : 0);
  }

  if (args[0] === '--file') {
    const tsPath = path.resolve(args[1]);
    const tsText = fs.readFileSync(tsPath, 'utf8');
    let cssText = '';
    const cssIdx = args.indexOf('--css');
    if (cssIdx >= 0 && args[cssIdx + 1]) {
      cssText = fs.readFileSync(path.resolve(args[cssIdx + 1]), 'utf8');
    } else {
      const auto = tsPath.replace(/\.ts$/i, '.css');
      if (fs.existsSync(auto)) cssText = fs.readFileSync(auto, 'utf8');
    }
    const v = evaluateListPair(tsPath, tsText, cssText, contracts);
    printViolations(v);
    process.exit(hasBlockingViolations(v) ? 1 : 0);
  }

  usage();
  process.exit(2);
}

main();