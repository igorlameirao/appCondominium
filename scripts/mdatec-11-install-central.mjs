#!/usr/bin/env node
/**
 * Instala MDATEC 1.1.0 no repositório central a partir do payload em appCondominium.
 * Uso: node scripts/mdatec-11-install-central.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAYLOAD = path.join(__dirname, 'mdatec-11-payload');
const APP_ROOT = path.resolve(__dirname, '..');
const CENTRAL = process.env.MDATEC_CENTRAL_ROOT ?? path.resolve(APP_ROOT, '..', 'MDATEC-Metodologia');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function patchPolicy(policyPath) {
  let src = fs.readFileSync(policyPath, 'utf8');
  if (src.includes('contractsPreToolUse')) {
    console.log('mdatec-policy.mjs já contém contratos 1.1 — skip patch');
    return;
  }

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

  const homologHandlers = `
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

  src = src.replace(
    `  if (parsed.kind === 'subagent-model') {`,
    `${homologHandlers}  if (parsed.kind === 'subagent-model') {`
  );

  src = src.replace(
    `    \`Hooks MDATEC (\${profile.systemId}): protegidos via arquivos-protegidos.json. Autorizar: \${pfx}-AUTORIZAR / \${pfx}-GIT-COMMIT / \${pfx}-GIT-PR / \${pfx}-SUBAGENT. Pausa: \${pfx}-HOOKS-PAUSA. Subagents mdatec-*: Composer 2.5 Standard por defeito.\`;`,
    `\`Hooks MDATEC 1.1 (\${profile.systemId}): protegidos + contratos UI locais. Autorizar: \${pfx}-AUTORIZAR / \${pfx}-EXCECAO-CONTRATO. Verify: node scripts/mdatec-verify.mjs. Pausa: \${pfx}-HOOKS-PAUSA.\`;`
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

  fs.writeFileSync(policyPath, src);
}

function patchToolPaths(toolPathsFile) {
  let t = fs.readFileSync(toolPathsFile, 'utf8');
  if (t.includes('run-contracts.mjs')) return;
  const block =
    `  /(^|\\/)run-contracts\\.mjs$/i,\n  /(^|\\/)mdatec-verify\\.mjs$/i,\n  /(^|\\/)mdatec-110-finish\\.mjs$/i,\n  /(^|\\/)mdatec-materialize-local-110\\.mjs$/i,\n  /(^|\\/)mdatec-11-install-central\\.mjs$/i,\n  /(^|\\/)mdatec-materialize\\.mjs$/i,\n  /(^|\\/)mdatec-sync-central-manifest\\.mjs$/i,\n`;
  const anchor = '/(^|\\/)diff-lock\\.mjs$/i,';
  const idx = t.indexOf(anchor);
  if (idx < 0) throw new Error('patchToolPaths: anchor diff-lock não encontrado');
  const lineEnd = t.indexOf('\n', idx);
  const insertAt = lineEnd < 0 ? t.length : lineEnd + 1;
  t = `${t.slice(0, insertAt)}${block}${t.slice(insertAt)}`;
  fs.writeFileSync(toolPathsFile, t);
}

function buildManifest() {
  const base = JSON.parse(
    fs.readFileSync(path.join(CENTRAL, 'packages', 'core', 'materialize-manifest.json'), 'utf8')
  );
  base.metodologiaVersion = '1.1.0';
  const extras = [
    { src: 'packages/core/hooks/lib/contracts-eval.mjs', dest: '.cursor/hooks/lib/contracts-eval.mjs' },
    { src: 'packages/core/hooks/lib/verify-stamp.mjs', dest: '.cursor/hooks/lib/verify-stamp.mjs' },
    { src: 'packages/core/hooks/lib/session-homologacao.mjs', dest: '.cursor/hooks/lib/session-homologacao.mjs' },
    { src: 'packages/validators/contracts/ui-sge.json', dest: 'scripts/mdatec-validators/contracts/ui-sge.json' },
    { src: 'packages/validators/lib/engine.mjs', dest: 'scripts/mdatec-validators/lib/engine.mjs' },
    { src: 'packages/validators/run-contracts.mjs', dest: 'scripts/mdatec-validators/run-contracts.mjs' },
    { src: 'packages/validators/selftest-fixtures.mjs', dest: 'scripts/mdatec-validators/selftest-fixtures.mjs' },
    { src: 'packages/templates/projeto/scripts/mdatec-verify.mjs', dest: 'scripts/mdatec-verify.mjs' },
  ];
  function walkFixtures(relDir) {
    const abs = path.join(CENTRAL, relDir);
    if (!fs.existsSync(abs)) return;
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const rel = path.join(relDir, ent.name).replace(/\\/g, '/');
      if (ent.isDirectory()) walkFixtures(rel);
      else {
        extras.push({
          src: rel,
          dest: rel.replace(/^packages\/validators\//, 'scripts/mdatec-validators/'),
        });
      }
    }
  }
  walkFixtures('packages/validators/fixtures');
  const seen = new Set(base.managedPaths.map((e) => e.dest));
  for (const e of extras) {
    if (!seen.has(e.dest)) base.managedPaths.push(e);
  }
  base.managedPaths = base.managedPaths.filter(
    (e, i, arr) => arr.findIndex((x) => x.dest === e.dest) === i
  );
  return base;
}

function patchSelftest(selftestPath) {
  let s = fs.readFileSync(selftestPath, 'utf8');
  if (s.includes('contrato BYP bloqueia Write')) return;
  const extra = `
test('contrato BYP bloqueia Write', () => {
  const feat = path.join(REPO_ROOT, 'frontend/src/app/features/_mdatec-selftest-byp/x-list.component.ts');
  fs.mkdirSync(path.dirname(feat), { recursive: true });
  fs.writeFileSync(feat, 'const x = "MDATEC_HOOKS_DISABLE";\\n');
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: feat, contents: 'const x = "MDATEC_HOOKS_DISABLE";\\n' },
      conversation_id: 'c-byp',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
  fs.rmSync(path.dirname(feat), { recursive: true, force: true });
});
`;
  s = s.replace('console.log(`\\nResultado:', `${extra}\nconsole.log(\`\\nResultado:`);
  fs.writeFileSync(selftestPath, s);
}

function patchOrquestrador(file) {
  let t = fs.readFileSync(file, 'utf8');
  if (t.includes('## Fiscalização local (1.1)')) {
  while (t.includes('## Fiscalização local (1.1)\n\n- Contratos UI')) {
    const dup = t.indexOf('## Fiscalização local (1.1)', t.indexOf('## Fiscalização local (1.1)') + 1);
    if (dup < 0) break;
    const end = t.indexOf('## Entrega', dup);
    if (end > dup) t = t.slice(0, dup) + t.slice(end);
    else break;
  }
  fs.writeFileSync(file, t);
    if (t.includes('sem comandos extra do utilizador')) return;
  }
  if (t.includes('VALIDADO_TECNICAMENTE')) return;
  const insert = `
## Fiscalização local (1.1)

- Contratos UI: \`node scripts/mdatec-verify.mjs\` (selftest + scan features). Carimbo: \`.cursor/mdatec/verify-stamp.json\` — invalida após edição em ficheiros carimbados.
- Após reprovação visual: orquestrador para patches especulativos; fiscalização técnica via contratos UI (sem comandos extra do utilizador).
- Exceção pontual de regra: \`APP-EXCECAO-CONTRATO\` (linha única, opcional).

`;
  t = t.replace('## Entrega', `${insert}## Entrega`);
  fs.writeFileSync(file, t);
}

function patchIndice(file) {
  let t = fs.readFileSync(file, 'utf8');
  if (t.includes('mdatec-verify.mjs')) return;
  const block = `
## Validadores locais (1.1)

| Comando | Uso |
|---------|-----|
| \`node scripts/mdatec-verify.mjs\` | Selftest hooks + contratos + scan \`features/\` |
| \`node scripts/mdatec-validators/run-contracts.mjs --selftest\` | Fixtures +/- apenas |

Estados de entrega: IMPLEMENTADO → VALIDADO_TECNICAMENTE → homologação V/R/F (utilizador).

`;
  t = t.replace('## Skills por gatilho', `${block}## Skills por gatilho`);
  fs.writeFileSync(file, t);
}

function patchListagensSkill(file) {
  let t = fs.readFileSync(file, 'utf8');
  t = t.replace(
    '| `conteudo-amplo` | Coluna longa dominante | `lst-page--lista-conteudo-amplo` + `lstSgeGradeColunas` |',
    '| `conteudo-amplo` | Coluna longa dominante | `lst-page--lista-conteudo-amplo` + `<colgroup>`/classes `%` feature |'
  );
  t = t.replace(
    '**Anti-padrões',
    '## Contrato automatizado (1.1)\n\n- `LST-01`: não combinar `table-layout: fixed` + `lst-col--conteudo` sem `<colgroup>` ou classes `lst-col--<feature>-*`.\n- Grade estrutural sempre no DOM; truncamento `lst-celula-truncada`.\n- Validar: `node scripts/mdatec-validators/run-contracts.mjs --file <lista-ts>`.\n\n**Anti-padrões'
  );
  fs.writeFileSync(file, t);
}

function patchPrevencaoSkill(file) {
  let t = fs.readFileSync(file, 'utf8');
  if (t.includes('run-contracts')) return;
  t = t.replace(
    '4. Encerramento com governança: `node .cursor/hooks/mdatec-selftest.mjs`',
    '4. Encerramento: `node scripts/mdatec-verify.mjs` (hooks + contratos UI)\n5. Encerramento governança: `node .cursor/hooks/mdatec-selftest.mjs`'
  );
  fs.writeFileSync(file, t);
}

function main() {
  if (!fs.existsSync(CENTRAL)) {
    console.error('Central não encontrado:', CENTRAL);
    process.exit(1);
  }

  const validatorsDest = path.join(CENTRAL, 'packages', 'validators');
  copyDir(path.join(PAYLOAD, 'validators', 'contracts'), path.join(validatorsDest, 'contracts'));
  copyDir(path.join(PAYLOAD, 'validators', 'lib'), path.join(validatorsDest, 'lib'));
  copyDir(path.join(PAYLOAD, 'validators', 'fixtures'), path.join(validatorsDest, 'fixtures'));
  copyFile(path.join(PAYLOAD, 'validators', 'run-contracts.mjs'), path.join(validatorsDest, 'run-contracts.mjs'));
  copyFile(path.join(PAYLOAD, 'validators', 'selftest-fixtures.mjs'), path.join(validatorsDest, 'selftest-fixtures.mjs'));

  const hooksLib = path.join(CENTRAL, 'packages', 'core', 'hooks', 'lib');
  for (const f of ['contracts-eval.mjs', 'verify-stamp.mjs', 'session-homologacao.mjs']) {
    copyFile(path.join(PAYLOAD, 'hooks-lib', f), path.join(hooksLib, f));
  }

  const patches = path.join(PAYLOAD, 'central-patches');
  copyFile(path.join(patches, 'grants-store.mjs'), path.join(hooksLib, 'grants-store.mjs'));
  copyFile(path.join(patches, 'prompt-auth.mjs'), path.join(hooksLib, 'prompt-auth.mjs'));
  copyFile(path.join(patches, 'hooks-config.template.json'), path.join(CENTRAL, 'packages', 'core', 'mdatec', 'hooks-config.template.json'));

  const templatesScripts = path.join(CENTRAL, 'packages', 'templates', 'projeto', 'scripts');
  fs.mkdirSync(templatesScripts, { recursive: true });
  copyFile(path.join(patches, 'mdatec-verify.mjs'), path.join(templatesScripts, 'mdatec-verify.mjs'));

  patchPolicy(path.join(CENTRAL, 'packages', 'core', 'hooks', 'mdatec-policy.mjs'));
  try {
    patchToolPaths(path.join(hooksLib, 'tool-paths.mjs'));
  } catch (e) {
    console.warn('patchToolPaths:', e.message);
  }
  patchSelftest(path.join(CENTRAL, 'packages', 'core', 'hooks', 'mdatec-selftest.mjs'));

  patchOrquestrador(path.join(CENTRAL, 'packages', 'templates', 'projeto', 'rules', 'mdatec-orquestrador-appcondominium.mdc'));
  patchIndice(path.join(CENTRAL, 'packages', 'templates', 'projeto', 'docs', 'INDICE-mdatec.md'));
  patchListagensSkill(path.join(CENTRAL, 'packages', 'core', 'skills', 'listagens-sge-viewport', 'SKILL.md'));
  patchPrevencaoSkill(path.join(CENTRAL, 'packages', 'core', 'skills', 'prevencao-regressoes', 'SKILL.md'));

  const manifest = buildManifest();
  fs.writeFileSync(
    path.join(CENTRAL, 'packages', 'core', 'materialize-manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n'
  );

  fs.writeFileSync(
    path.join(CENTRAL, 'packages', 'core', 'version.json'),
    JSON.stringify(
      {
        version: '1.1.0',
        releasedAt: new Date().toISOString().slice(0, 10),
        notes:
          'Contratos UI locais, carimbo verify, reprovação homologação, validadores materializados; sem gates CI/GitHub.',
      },
      null,
      2
    ) + '\n'
  );

  const changelogPath = path.join(CENTRAL, 'CHANGELOG.md');
  const note = `\n## 1.1.0 (${new Date().toISOString().slice(0, 10)})\n\n- Validadores \`ui-sge.json\` + hooks \`contractsPreToolUse\`.\n- Estados de entrega e \`mdatec-verify.mjs\`.\n- Bloqueio patch pós-reprovação; EXCECAO-CONTRATO / LIBERAR-CORRECAO.\n- Fiscalização local apenas (sem CI obrigatório).\n`;
  if (fs.existsSync(changelogPath)) fs.appendFileSync(changelogPath, note);
  else fs.writeFileSync(changelogPath, note);

  console.log('MDATEC 1.1.0 instalado no central:', CENTRAL);
}

main();