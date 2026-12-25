import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scoSql = path.resolve(
  __dirname,
  '../../SCO/src/ControleOcorrencias.Infrastructure/Migrations/NovaTabelaVeiculosMd001.sql',
);
const out = path.resolve(__dirname, '../database/scripts/_veiculo_catalogos_import_data.sql');

const src = fs.readFileSync(scoSql, 'utf8');
const fab = [];
const mod = [];
for (const line of src.split(/\r?\n/)) {
  const mFab = line.match(/^\((\d+),'((?:[^'\\]|\\.)*)'\),?$/);
  if (mFab) {
    fab.push({ id: +mFab[1], nome: mFab[2].replace(/\\'/g, "'") });
    continue;
  }
  const mMod = line.match(/^\((\d+),'((?:[^'\\]|\\.)*)',(\d+),(\d+)\),?$/);
  if (mMod) {
    mod.push({
      id: +mMod[1],
      nome: mMod[2].replace(/\\'/g, "'"),
      fab: +mMod[3],
      tipo: +mMod[4],
    });
  }
}

const esc = (s) => s.replace(/'/g, "''");
let sql = `-- Gerado por tools/generate-veiculo-catalog-import.mjs (${fab.length} fabricantes, ${mod.length} modelos)\n`;
sql += 'INSERT INTO VeiculoFabricante (IdVeiculoFabricante, Nome, Excluido) VALUES\n';
sql += `${fab.map((r) => `(${r.id},'${esc(r.nome)}',0)`).join(',\n')};\n\n`;
sql += 'INSERT INTO VeiculoModelo (IdVeiculoModelo, Nome, IdVeiculoFabricante, IdVeiculoTipo, Excluido) VALUES\n';
sql += `${mod.map((r) => `(${r.id},'${esc(r.nome)}',${r.fab},${r.tipo},0)`).join(',\n')};\n`;

fs.writeFileSync(out, sql, 'utf8');
console.log(`Wrote ${out} (${fab.length} fab, ${mod.length} mod)`);