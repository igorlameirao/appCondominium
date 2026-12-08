#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { normalizePath, pathHasReadOnlySegment } from './lib/paths.mjs';
import { classifyPathAgainstCatalog } from './lib/protected.mjs';
import { classifyGitCommand } from './lib/git.mjs';
import { isAuthorizedForPath } from './lib/auth.mjs';
import { extractPathsFromPreToolUse } from './lib/tool-paths.mjs';
import { isExplicitAuthorizationPrompt, parseAuthorizationPrompt } from './lib/prompt-auth.mjs';
import { addProtegidoGrant, addGitFluxoGrant, revokeGrants } from './lib/grants-store.mjs';
import { shellAllowedByGitGrant } from './lib/git-grants.mjs';
import { resolveRepoKey } from './lib/repo-identity.mjs';
import { identifyActiveProject, resetProjectProfileCache } from './lib/project-profile.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
process.chdir(REPO_ROOT);

const REPO_KEY = process.env.MDATEC_REPO_KEY ?? resolveRepoKey([REPO_ROOT]);
const ALT_REPO_KEY = 'remote:homolog/outro-repositorio';

let passed = 0,
  failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  OK ${name}`);
  } catch (e) {
    failed++;
    console.error(`  FAIL ${name}: ${e.message}`);
  }
}

function runPolicy(event, payload, env = {}) {
  const script = path.join(__dirname, 'mdatec-policy.mjs');
  return JSON.parse(
    spawnSync(process.execPath, [script, event], {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      env: { ...process.env, ...env, MDATEC_REPO_KEY: REPO_KEY },
      cwd: REPO_ROOT,
    }).stdout || '{}'
  );
}

const grantsTmp = path.join(os.tmpdir(), `mdatec-grants-${Date.now()}.json`);
process.env.MDATEC_GRANTS_FILE = grantsTmp;
process.env.MDATEC_REPO_KEY = REPO_KEY;
fs.writeFileSync(grantsTmp, JSON.stringify({ schemaVersion: 2, protegidos: [], fluxosGit: [] }));

test('cadastro protegido', () => {
  assert.equal(classifyPathAgainstCatalog(normalizePath('frontend/src/styles/cadastro.css', [REPO_ROOT])).protegido, true);
});
test('governanca rules', () => {
  assert.equal(classifyPathAgainstCatalog(normalizePath('.cursor/rules/mdatec-orquestrador-appcondominium.mdc', [REPO_ROOT])).grupoId, 'governanca-metodologia');
});
test('force-with-lease', () => assert.equal(classifyGitCommand('git push --force-with-lease').kind, 'destructive'));
test('no-verify', () => assert.equal(classifyGitCommand('git commit --no-verify').kind, 'no-verify'));
test('sem path falso no Write contents', () => {
  assert.equal(extractPathsFromPreToolUse('Write', { path: 'frontend/package.json', contents: 'sem/barra/em/path' }, [REPO_ROOT]).length, 1);
});
test('deny protegido sem grant', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: path.join(REPO_ROOT, 'frontend/src/styles/cadastro.css') },
      conversation_id: 'c-a',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('allow protegido com grant mesma sessao', () => {
  addProtegidoGrant({
    conversationId: 'c-a',
    repoKey: REPO_KEY,
    paths: ['frontend/src/styles/cadastro.css'],
    finalidade: 'teste',
    expiraEm: new Date(Date.now() + 60000).toISOString(),
  });
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: path.join(REPO_ROOT, 'frontend/src/styles/cadastro.css') },
      conversation_id: 'c-a',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('isolamento entre sessoes', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: path.join(REPO_ROOT, 'frontend/src/styles/cadastro.css') },
      conversation_id: 'c-outra',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('grant invalido noutro repositorio', () => {
  addProtegidoGrant({
    conversationId: 'c-repo',
    repoKey: ALT_REPO_KEY,
    paths: ['frontend/src/styles/cadastro.css'],
    finalidade: 'teste',
    expiraEm: new Date(Date.now() + 60000).toISOString(),
  });
  assert.equal(isAuthorizedForPath('c-repo', 'frontend/src/styles/cadastro.css', REPO_KEY).ok, false);
});
test('beforeSubmitPrompt autorizar', () => {
  const out = runPolicy('beforeSubmitPrompt', {
    prompt: 'APP-AUTORIZAR: frontend/src/styles/cadastro.css | homolog teste | 1h',
    conversation_id: 'c-b',
    workspace_roots: [REPO_ROOT],
  });
  assert.equal(out.continue, true);
  assert.ok(isAuthorizedForPath('c-b', 'frontend/src/styles/cadastro.css', REPO_KEY).ok);
});
test('rejeita exemplo com negacao', () => {
  assert.equal(isExplicitAuthorizationPrompt('Não use SCO-AUTORIZAR: foo | x | 1h'), false);
});
test('rejeita multi-linha', () => {
  assert.equal(isExplicitAuthorizationPrompt('APP-AUTORIZAR: a | b | 1h\noutra'), false);
});
test('rejeita citacao em markdown', () => {
  assert.equal(isExplicitAuthorizationPrompt('\`\`\`\nSCO-AUTORIZAR: a | b | 1h\n\`\`\`'), false);
});
test('revogar', () => {
  revokeGrants({ conversationId: 'c-b', target: 'protegidos' });
  assert.equal(isAuthorizedForPath('c-b', 'frontend/src/styles/cadastro.css', REPO_KEY).ok, false);
});
test('git commit sem fluxo nega', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'git commit -m msg' },
      conversation_id: 'c-g',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('git commit indirecto sem fluxo nega', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'cd . && git commit -m msg' },
      conversation_id: 'c-g',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('git commit com SCO-GIT-COMMIT', () => {
  runPolicy('beforeSubmitPrompt', {
    prompt: 'APP-GIT-COMMIT: pedido usuario commit homolog | 45m',
    conversation_id: 'c-g',
    workspace_roots: [REPO_ROOT],
  });
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'git add . && git commit -m msg' },
      conversation_id: 'c-g',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('commit grant bloqueia push', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'git push -u origin HEAD' },
      conversation_id: 'c-g',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('git pr fluxo gh', () => {
  addGitFluxoGrant({
    conversationId: 'c-p',
    repoKey: REPO_KEY,
    tipo: 'git-pr',
    finalidade: 'pr homolog',
    expiraEm: new Date(Date.now() + 60000).toISOString(),
  });
  assert.ok(shellAllowedByGitGrant('c-p', 'gh pr create --title t --body b', REPO_KEY, [REPO_ROOT]).ok);
});
test('pr grant bloqueia commit', () => {
  assert.equal(shellAllowedByGitGrant('c-p', 'git commit -m x', REPO_KEY, [REPO_ROOT]).ok, false);
});
test('grant git outro repo', () => {
  addGitFluxoGrant({
    conversationId: 'c-x',
    repoKey: ALT_REPO_KEY,
    tipo: 'git-commit',
    finalidade: 'x',
    expiraEm: new Date(Date.now() + 60000).toISOString(),
  });
  assert.equal(shellAllowedByGitGrant('c-x', 'git commit -m m', REPO_KEY, [REPO_ROOT]).ok, false);
});
test('cmd /c git commit sem grant', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'cmd /c git commit -m m' },
      conversation_id: 'c-sem-grant',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('build npm sem git permitido', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'npm run build' },
      conversation_id: 'c-g',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('shell deny force', () => {
  assert.equal(runPolicy('beforeShellExecution', { command: 'git push -f o', conversation_id: 'x', workspace_roots: [REPO_ROOT] }).permission, 'deny');
});
test('deny MDATEC_HOOKS_DISABLE no shell', () => {
  assert.equal(
    runPolicy('preToolUse', { tool_name: 'Shell', tool_input: { command: '$env:MDATEC_HOOKS_DISABLE=1' }, conversation_id: 'x', workspace_roots: [REPO_ROOT] }).permission,
    'deny'
  );
});
test('allow selftest shell', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'node .cursor/hooks/mdatec-selftest.mjs' },
      conversation_id: 'x',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('parse autorizar valido', () => {
  const p = parseAuthorizationPrompt('APP-AUTORIZAR: a.css, b.css | motivo | 2h');
  assert.equal(p.kind, 'protegidos');
  assert.equal(p.paths.length, 2);
});
test('expirada', () => {
  addProtegidoGrant({
    conversationId: 'c-exp',
    repoKey: REPO_KEY,
    paths: ['frontend/src/styles/cadastro.css'],
    finalidade: 't',
    expiraEm: '2020-01-01T00:00:00Z',
  });
  assert.equal(isAuthorizedForPath('c-exp', 'frontend/src/styles/cadastro.css', REPO_KEY).ok, false);
});
test('classify git diff read-only', () => {
  assert.equal(classifyGitCommand('git diff b6ae97a --stat -- frontend').kind, 'read-only');
});
test('git diff read-only sem grant', () => {
  const r = runPolicy('preToolUse', {
    tool_name: 'Shell',
    tool_input: { command: 'git diff b6ae97a --stat -- frontend' },
    conversation_id: 'c-read-git',
    workspace_roots: [REPO_ROOT],
  });
  assert.equal(r.permission, 'allow', r.user_message ?? r.agent_message ?? JSON.stringify(r));
});
test('Task deny modelo fable sem SCO-SUBAGENT', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Task',
      tool_input: {
        subagent_type: 'APP-qualidade',
        model: 'claude-fable-5-2-high',
        prompt: 'x',
      },
      conversation_id: 'c-task-deny',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('Task allow sem model', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Task',
      tool_input: { subagent_type: 'APP-qualidade', prompt: 'x' },
      conversation_id: 'c-task-ok',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('parse SCO-SUBAGENT', () => {
  const p = parseAuthorizationPrompt('APP-SUBAGENT: claude-opus-5-5-medium | mdatec-qualidade,* | motivo | 30m');
  assert.equal(p.kind, 'subagent-model');
  assert.equal(p.modelo, 'claude-opus-5-5-medium');
});
test('identify canonical com workspace root pai sem marcadores', () => {
  resetProjectProfileCache();
  const parent = path.dirname(REPO_ROOT);
  const id = identifyActiveProject([parent]);
  assert.equal(id.ok, true, JSON.stringify(id));
  assert.equal(id.reason, 'canonical-root');
});
test('identify falha se workspace aponta outro projeto com marcador', () => {
  resetProjectProfileCache();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mdatec-foreign-'));
  fs.mkdirSync(path.join(tmp, '.mdatec'), { recursive: true });
  fs.writeFileSync(
    path.join(tmp, '.mdatec', 'project.json'),
    JSON.stringify({ schemaVersion: 1, systemId: 'foreign', repoRootMarkers: [] })
  );
  fs.mkdirSync(path.join(tmp, 'docs', 'mdatec-metodologia'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'docs', 'mdatec-metodologia', 'arquivos-protegidos.json'), '{"grupos":[]}');
  const id = identifyActiveProject([tmp]);
  assert.equal(id.ok, false);
  assert.equal(id.reason, 'workspace-root-outside-project');
  fs.rmSync(tmp, { recursive: true, force: true });
});
test('deny mutacao path fora do repo ativo', () => {
  const outside = path.join(path.dirname(REPO_ROOT), 'outside-mdatec-test.txt');
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: outside, contents: 'x' },
      conversation_id: 'c-scope',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('allow com workspace root inconsistente mas canonical valido', () => {
  const parent = path.dirname(REPO_ROOT);
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: path.join(REPO_ROOT, 'frontend/package.json'), contents: '{}' },
      conversation_id: 'c-parent-root',
      workspace_roots: [parent],
    }).permission,
    'allow'
  );
});
// Append these tests to mdatec-selftest.mjs (manually merged via deploy script)
test('shell deny node deploy sem grant governanca', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'node scripts/mdatec-deploy-105.mjs' },
      conversation_id: 'c-shell-node',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('shell allow node selftest readonly', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'node .cursor/hooks/mdatec-selftest.mjs' },
      conversation_id: 'c-shell-ro',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('shell deny copy-item para protegido sem grant', () => {
  const dest = path.join(REPO_ROOT, '.cursor/agents/mdatec-angular.md');
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: {
        command: `Copy-Item -Force "${path.join(REPO_ROOT, 'scripts/x.txt')}" -Destination "${dest}"`,
      },
      conversation_id: 'c-shell-copy',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
});
test('shell allow validate-catalog readonly node', () => {
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Shell',
      tool_input: { command: 'node scripts/mdatec-validate-catalog.mjs .' },
      conversation_id: 'c-shell-val',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'allow'
  );
});
test('grant legado sem repoKey invalido', () => {
  const store = JSON.parse(fs.readFileSync(grantsTmp, 'utf8'));
  store.protegidos.push({
    id: 'legacy1',
    conversationId: 'c-leg',
    paths: ['frontend/src/styles/cadastro.css'],
    finalidade: 't',
    expiraEm: new Date(Date.now() + 60000).toISOString(),
    criadoPor: 'usuario-manual',
  });
  fs.writeFileSync(grantsTmp, JSON.stringify(store));
  assert.equal(isAuthorizedForPath('c-leg', 'frontend/src/styles/cadastro.css', REPO_KEY).ok, false);
});

try {
  fs.unlinkSync(grantsTmp);
} catch {}

test('contrato BYP bloqueia Write', () => {
  const feat = path.join(REPO_ROOT, 'frontend/src/app/features/_mdatec-selftest-byp/x-list.component.ts');
  fs.mkdirSync(path.dirname(feat), { recursive: true });
  fs.writeFileSync(feat, 'const x = "MDATEC_HOOKS_DISABLE";\n');
  assert.equal(
    runPolicy('preToolUse', {
      tool_name: 'Write',
      tool_input: { path: feat, contents: 'const x = "MDATEC_HOOKS_DISABLE";\n' },
      conversation_id: 'c-byp',
      workspace_roots: [REPO_ROOT],
    }).permission,
    'deny'
  );
  fs.rmSync(path.dirname(feat), { recursive: true, force: true });
});

console.log(`\nResultado: ${passed} OK, ${failed} FAIL`);
process.exit(failed ? 1 : 0);
