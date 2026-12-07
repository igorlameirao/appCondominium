import fs from 'node:fs';
import path from 'node:path';
import { findRepoRoot } from './repo-root.mjs';

const CONFIG_REL = path.join('.cursor', 'mdatec', 'hooks-config.json');
const PAUSA_REL = path.join('.cursor', 'mdatec', 'hooks.pausa');

const DEFAULTS = {
  auditoria: { habilitada: true, diretorioRelativo: '.cursor/mdatec/audit' },
  enforcement: {
    protegidosPreToolUse: true,
    gitBloqueioDestrutivo: true,
    gitBloquearNoVerify: true,
    subagentModeloPreToolUse: true,
    catalogoJsonValido: true,
    failClosedOnHookError: true,
  },
  segmentosSomenteLeitura: [],
  ficheirosAgenteNaoPodeEscrever: ['.cursor/mdatec/autorizacoes.local.json'],
};

export function loadHooksConfig() {
  const root = findRepoRoot();
  const file = path.join(root, CONFIG_REL);
  if (!fs.existsSync(file)) return { ...DEFAULTS, _from: 'defaults' };
  try {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      ...DEFAULTS,
      ...json,
      auditoria: { ...DEFAULTS.auditoria, ...json.auditoria },
      enforcement: { ...DEFAULTS.enforcement, ...json.enforcement },
      _from: 'file',
    };
  } catch {
    return { ...DEFAULTS, _from: 'parse-error' };
  }
}

export function hooksPausedByHuman() {
  const root = findRepoRoot();
  const f = path.join(root, PAUSA_REL);
  if (!fs.existsSync(f)) return false;
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (j.criadoPor !== 'usuario-manual') return false;
    return new Date(j.expiraEm) > new Date();
  } catch {
    return false;
  }
}