#!/usr/bin/env node
/**
 * Bootstrap MDATEC 1.1.0 no repo central (executar uma vez; ficheiro temporário no AppCondominium).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const central = path.resolve(appRoot, '..', 'MDATEC-Metodologia');

function w(rel, content) {
  const full = path.join(central, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  console.log('wrote', rel);
}

// --- validators (content loaded from embedded strings in follow-up writes via separate w calls in script expansion)

export { central, w };