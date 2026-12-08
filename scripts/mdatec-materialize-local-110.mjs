#!/usr/bin/env node
/**
 * Materializa MDATEC 1.1.0 a partir do payload (espelho do central) para este repo.
 * Executar no terminal local: node scripts/mdatec-materialize-local-110.mjs
 * Depois sincronizar fonte: node scripts/mdatec-11-install-central.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(__dirname, '..');
const PAYLOAD = path.join(__dirname, 'mdatec-11-payload');
const CENTRAL_PATCH = path.join(PAYLOAD, 'central-patches');

function sha256File(file) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else copyFile(s, d);
  }
}

function patchPolicyInPlace(policyPath) {
  let policy = fs.readFileSync(policyPath, 'utf8');
  if (!policy.includes('contractsPreToolUse') && fs.existsSync(path.join(__dirname, 'mdatec-11-install-central.mjs'))) {
    spawnSync(process.execPath, [path.join(__dirname, 'mdatec-11-install-central.mjs')], {
      env: { ...process.env, MDATEC_POLICY_ONLY: policyPath },
    });
  }
}

function buildPolicyFromBase(basePath) {
  let src = fs.readFileSync(basePath, 'utf8');
  if (src.includes('enforceContractGate')) return src;

  const importBlock = `import { splitCommandChain, extractGitGhCommands } from './lib/git-shell.mjs';

import {
  isContractSurface,
  evaluateMutationContent,
  featureSlugFromPath,
} from './lib/contracts-eval.mjs';
import { invalidatePaths } from './lib/verify-stamp.mjs';
import {
  listValidExcecoesContrato,
  addExcecaoContratoGrant,
} from './lib/grants-store.mjs';`;

  src = src.replace(
    `import { splitCommandChain, extractGitGhCommands } from './lib/git-shell.mjs';`,
    importBlock
  );

  const helpers = `
function violationCoveredByExcecao(violations, relativePath, conv, repoKey) {
  const grants = listValidExcecoesContrato(conv, repoKey);
  if (!grants.length || !violations.length) return false;
  const slug = featureSlugFromPath(relativePath);
  return violations.every((v) =>
    grants.some(
      (g) =>
        (g.ruleIds ?? []).includes(v.id) &&
        (!g.featureSlug || !slug || g.featureSlug === slug)
    )
  );
}

function mutationTextForTool(toolName, toolInput, repoRoot, relativePath) {
  const input = typeof toolInput === 'string' ? JSON.parse(toolInput) : toolInput ?? {};
  if (toolName === 'Write') return input.contents ?? '';
  if (toolName === 'StrReplace') {
    const abs = path.join(repoRoot, relativePath);
    if (!fs.existsSync(abs)) return input.new_string ?? '';
    let text = fs.readFileSync(abs, 'utf8');
    const oldS = input.old_string;
    const newS = input.new_string ?? '';
    if (!oldS) return newS;
    if (input.replace_all) text = text.split(oldS).join(newS);
    else text = text.includes(oldS) ? text.replace(oldS, newS) : text + newS;
    return text;
  }
  return '';
}

async function enforceContractGate({ toolName, toolInput, paths, conv, repoKey, cfg, identify }) {
  if (cfg.enforcement?.contractsPreToolUse === false) return { ok: true };
  const relRoot = identify.root ?? repoRoot();
  for (const p of paths) {
    const rel = p.replace(/\\\\/g, '/');
    if (!isContractSurface(rel)) continue;
    const content = mutationTextForTool(toolName, toolInput, relRoot, rel);
    if (!content && toolName !== 'Delete') continue;
    const verdict = await evaluateMutationContent(rel, content, relRoot);
    if (verdict.skip) continue;
    const blocking = (verdict.violations ?? []).filter((v) => v.severity === 'error');
    if (blocking.length && !violationCoveredByExcecao(blocking, rel, conv, repoKey)) {
      const ids = blocking.map((v) => v.id).join(', ');
      return {
        ok: false,
        user_message: \`Contrato UI bloqueado (\${ids}) em \${rel}. EXCECAO: linha \${authPrefix()}-EXCECAO-CONTRATO.\`,
        agent_message: blocking.map((v) => \`\${v.id}: \${v.description}\`).join('; '),
      };
    }
  }
  return { ok: true };
}

async function handleAfterFileEdit(payload, cfg) {
  let rel = payload.file_path ?? payload.path ?? null;
  if (!rel && payload.tool_input?.path) {
    rel = String(payload.tool_input.path).replace(/\\\\/g, '/');
    const roots = payload.workspace_roots ?? [];
    for (const r of roots) {
      const prefix = r.replace(/\\\\/g, '/') + '/';
      if (rel.startsWith(prefix)) {
        rel = rel.slice(prefix.length);
        break;
      }
    }
  }
  if (rel) invalidatePaths([String(rel).replace(/\\\\/g, '/')]);
  await handleAuditOnly(payload);
}
`;

  src = src.replace('async function handlePreToolUse(payload, cfg) {', `${helpers}\nasync function handlePreToolUse(payload, cfg) {`);

  src = src.replace(
    `  if (blocked.length) {
    const first = blocked[0];
    return respondPermission({
      permission: 'deny',
      user_message: \`Bloqueado (\${first.reason}): \${first.path}. Utilizador: enviar linha única \${authPrefix()}-AUTORIZAR (README).\`,
      agent_message:
        \`Protegido sem concessão. Orquestrador: fornecer comando \${authPrefix()}-AUTORIZAR pronto; utilizador cola como única linha; depois grep + mdatec-qualidade.\`,
    });
  }
  return respondPermission({ permission: 'allow' });`,
    `  if (blocked.length) {
    const first = blocked[0];
    return respondPermission({
      permission: 'deny',
      user_message: \`Bloqueado (\${first.reason}): \${first.path}. Utilizador: enviar linha única \${authPrefix()}-AUTORIZAR (README).\`,
      agent_message:
        \`Protegido sem concessão. Orquestrador: fornecer comando \${authPrefix()}-AUTORIZAR pronto; utilizador cola como única linha; depois grep + mdatec-qualidade.\`,
    });
  }

  const contractVerdict = await enforceContractGate({
    toolName,
    toolInput: payload.tool_input,
    paths,
    conv,
    repoKey,
    cfg,
    identify,
  });
  if (!contractVerdict.ok) {
    writeAudit({ event, decision: 'deny', reason: 'contrato-ui', conversationId: conv });
    return respondPermission({
      permission: 'deny',
      user_message: contractVerdict.user_message,
      agent_message: contractVerdict.agent_message,
    });
  }
  return respondPermission({ permission: 'allow' });`
  );

  const excecaoHandler = `
  if (parsed.kind === 'excecao-contrato') {
    const entry = addExcecaoContratoGrant({
      conversationId: conv,
      repoKey,
      ruleIds: parsed.ruleIds,
      featureSlug: parsed.featureSlug,
      finalidade: parsed.finalidade,
      expiraEm,
    });
    writeAudit({ event, decision: 'excecao-contrato', id: entry.id, conversationId: conv });
    process.stdout.write(
      JSON.stringify({
        continue: true,
        user_message: \`Exceção contrato \${entry.id} até \${expiraEm} (regras: \${parsed.ruleIds.join(', ')}).\`,
      })
    );
    return;
  }

`;

  src = src.replace(`  if (parsed.kind === 'subagent-model') {`, `${excecaoHandler}  if (parsed.kind === 'subagent-model') {`);

  src = src.replace(
    `    \`Hooks MDATEC (\${profile.systemId}): protegidos via arquivos-protegidos.json. Autorizar: \${pfx}-AUTORIZAR / \${pfx}-GIT-COMMIT / \${pfx}-GIT-PR / \${pfx}-SUBAGENT. Pausa: \${pfx}-HOOKS-PAUSA. Subagents mdatec-*: Composer 2.5 Standard por defeito.\`;`,
    `\`Hooks MDATEC 1.1 (\${profile.systemId}): protegidos + contratos UI. \${pfx}-AUTORIZAR / \${pfx}-EXCECAO-CONTRATO. Verify: node scripts/mdatec-verify.mjs.\`;`
  );

  src = src.replace(
    `      case 'afterFileEdit':
      case 'afterTabFileEdit':
        await handleAuditOnly(payload);
        break;`,
    `      case 'afterFileEdit':
      case 'afterTabFileEdit':
        await handleAfterFileEdit(payload, cfg);
        break;`
  );

  return src;
}

function patchToolPaths(t) {
  if (t.includes('run-contracts.mjs')) return t;
  return t.replace(
    `/diff-lock\\.mjs$/i,`,
    `/diff-lock\\.mjs$/i,\n  /(^|\\/)run-contracts\\.mjs$/i,\n  /(^|\\/)mdatec-verify\\.mjs$/i,\n  /(^|\\/)mdatec-materialize-local-110\\.mjs$/i,\n  /(^|\\/)mdatec-11-install-central\\.mjs$/i,`
  );
}

function main() {
  const staged = {};
  const hooksLib = path.join(APP, '.cursor', 'hooks', 'lib');
  const hooksDir = path.join(APP, '.cursor', 'hooks');

  copyFile(path.join(PAYLOAD, 'hooks-lib', 'contracts-eval.mjs'), path.join(hooksLib, 'contracts-eval.mjs'));
  copyFile(path.join(PAYLOAD, 'hooks-lib', 'verify-stamp.mjs'), path.join(hooksLib, 'verify-stamp.mjs'));
  copyFile(path.join(PAYLOAD, 'hooks-lib', 'session-homologacao.mjs'), path.join(hooksLib, 'session-homologacao.mjs'));
  copyFile(path.join(CENTRAL_PATCH, 'grants-store.mjs'), path.join(hooksLib, 'grants-store.mjs'));
  copyFile(path.join(CENTRAL_PATCH, 'prompt-auth.mjs'), path.join(hooksLib, 'prompt-auth.mjs'));

  let tp = fs.readFileSync(path.join(hooksLib, 'tool-paths.mjs'), 'utf8');
  fs.writeFileSync(path.join(hooksLib, 'tool-paths.mjs'), patchToolPaths(tp));

  const policyPath = path.join(hooksDir, 'mdatec-policy.mjs');
  fs.writeFileSync(policyPath, buildPolicyFromBase(policyPath));

  copyFile(path.join(CENTRAL_PATCH, 'hooks-config.template.json'), path.join(APP, '.cursor', 'mdatec', 'hooks-config.json'));

  const valRoot = path.join(APP, 'scripts', 'mdatec-validators');
  copyDir(path.join(PAYLOAD, 'validators', 'contracts'), path.join(valRoot, 'contracts'));
  copyDir(path.join(PAYLOAD, 'validators', 'lib'), path.join(valRoot, 'lib'));
  copyDir(path.join(PAYLOAD, 'validators', 'fixtures'), path.join(valRoot, 'fixtures'));
  copyFile(path.join(PAYLOAD, 'validators', 'run-contracts.mjs'), path.join(valRoot, 'run-contracts.mjs'));
  copyFile(path.join(PAYLOAD, 'validators', 'selftest-fixtures.mjs'), path.join(valRoot, 'selftest-fixtures.mjs'));
  copyFile(path.join(CENTRAL_PATCH, 'mdatec-verify.mjs'), path.join(APP, 'scripts', 'mdatec-verify.mjs'));

  const track = (rel) => {
    const abs = path.join(APP, rel);
    if (fs.existsSync(abs)) staged[rel.replace(/\\/g, '/')] = sha256File(abs);
  };
  for (const rel of [
    '.cursor/hooks/mdatec-policy.mjs',
    '.cursor/hooks/lib/tool-paths.mjs',
    '.cursor/hooks/lib/grants-store.mjs',
    '.cursor/hooks/lib/prompt-auth.mjs',
    '.cursor/hooks/lib/contracts-eval.mjs',
    '.cursor/mdatec/hooks-config.json',
    'scripts/mdatec-verify.mjs',
    'scripts/mdatec-validators/run-contracts.mjs',
  ]) {
    track(rel);
  }

  const lock = {
    schemaVersion: 1,
    metodologiaVersion: '1.1.0',
    materializedAt: new Date().toISOString(),
    centralRootHint: 'Sincronizar: node scripts/mdatec-11-install-central.mjs',
    files: staged,
  };
  fs.mkdirSync(path.join(APP, '.mdatec'), { recursive: true });
  fs.writeFileSync(path.join(APP, '.mdatec', 'version.lock'), JSON.stringify(lock, null, 2) + '\n');

  console.log('Materializado local 1.1.0 — executar install-central para atualizar MDATEC-Metodologia.');
}

main();