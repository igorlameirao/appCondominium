#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { loadHooksConfig, hooksPausedByHuman } from './lib/config.mjs';
import { normalizePath, pathHasReadOnlySegment } from './lib/paths.mjs';
import { classifyPathAgainstCatalog } from './lib/protected.mjs';
import { isAuthorizedForPath, authFileRelativePath } from './lib/auth.mjs';
import { classifyGitCommand } from './lib/git.mjs';
import { shellAllowedByGitGrant } from './lib/git-grants.mjs';
import { writeAudit, gitSummary, sha256Short } from './lib/audit.mjs';
import { extractPathsFromPreToolUse, isMutationTool, probeToolInputShape } from './lib/tool-paths.mjs';
import {
  parseAuthorizationPrompt,
  isExplicitAuthorizationPrompt,
  expiraEmFromMinutes,
} from './lib/prompt-auth.mjs';
import {
  addProtegidoGrant,
  addGitFluxoGrant,
  addSubagentModelGrant,
  listValidSubagentModelos,
  revokeGrants,
} from './lib/grants-store.mjs';
import { validateMetodologiaJson } from './lib/catalog-integrity.mjs';
import {
  isComposer25StandardSlug,
  modelRequiresUserGrant,
  parseTaskToolInput,
  subagentModelAllowedByGrant,
} from './lib/subagent-model.mjs';
import { findRepoRoot as repoRoot } from './lib/repo-root.mjs';
import { resolveRepoKey, resolveWorkspaceAmbiguity } from './lib/repo-identity.mjs';
import {
  loadProjectProfile,
  identifyActiveProject,
  normalizedPathWithinProject,
} from './lib/project-profile.mjs';
import { splitCommandChain, extractGitGhCommands } from './lib/git-shell.mjs';

const event = process.argv[2] ?? 'unknown';

async function readStdinJson() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const text = chunks.join('').trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { _parseError: true };
  }
}

function respondPermission(payload) {
  process.stdout.write(JSON.stringify(payload));
}

function conversationId(payload) {
  return payload.conversation_id ?? payload.session_id ?? null;
}

function policyPaused() {
  return hooksPausedByHuman();
}

function authPrefix() {
  return loadProjectProfile().commandPrefix || 'MDATEC';
}

function isBlockedAgentShellCommand(cmd) {
  if (/MDATEC_HOOKS_DISABLE|hooks\.pausa/i.test(cmd)) return true;
  if (/\.cursor[\\/]hooks[\\/]mdatec-policy\.mjs/i.test(cmd)) return true;
  if (/\.cursor[\\/]hooks[\\/]lib[\\/]/i.test(cmd)) return true;
  if (/mdatec-hooks-bundle/i.test(cmd)) return true;
  return false;
}

function evaluateProtectedPaths(paths, conversationIdValue, cfg, repoKey) {
  const blocked = [];
  const authFile = authFileRelativePath();
  const agentBlocked = cfg.ficheirosAgenteNaoPodeEscrever ?? ['.cursor/mdatec/autorizacoes.local.json'];
  for (const p of paths) {
    if (agentBlocked.some((f) => p === f.replace(/\\/g, '/').toLowerCase())) {
      blocked.push({ path: p, reason: 'autorizacoes-agente-bloqueado' });
      continue;
    }
    if (p === authFile || p.endsWith('hooks.pausa')) {
      blocked.push({ path: p, reason: 'governanca-agente-bloqueado' });
      continue;
    }
    if (pathHasReadOnlySegment(p, cfg.segmentosSomenteLeitura ?? [])) {
      if (!isAuthorizedForPath(conversationIdValue, p, repoKey).ok)
        blocked.push({ path: p, reason: 'segmento-somente-leitura' });
      continue;
    }
    const cls = classifyPathAgainstCatalog(p);
    if (!cls.protegido) continue;
    if (!isAuthorizedForPath(conversationIdValue, p, repoKey).ok) {
      blocked.push({ path: p, reason: 'protegido-sem-autorizacao', grupoId: cls.grupoId });
    }
  }
  return blocked;
}

function denyGitMutante(conv, gitCls, cmd, surface) {
  writeAudit({ event, decision: 'deny', reason: 'git-sem-fluxo', gitKind: gitCls.kind, git: gitSummary(cmd) });
  return respondPermission({
    permission: 'deny',
    user_message: `Git bloqueado (${surface}). Envie primeiro uma linha única: ${authPrefix()}-GIT-COMMIT ou ${authPrefix()}-GIT-PR (ver README hooks).`,
    agent_message:
      `Fluxo git requer comando ${authPrefix()} explícito do utilizador (beforeSubmitPrompt). Destrutivo e --no-verify permanecem bloqueados.`,
  });
}

function checkGitCmd(conv, cmd, cfg, workspaceRoots = []) {
  const repoKey = resolveRepoKey(workspaceRoots);
  const gitCls = classifyGitCommand(cmd);
  if (gitCls.kind === 'destructive' || gitCls.kind === 'no-verify') {
    return {
      deny: true,
      user_message: `Git bloqueado: ${gitCls.kind}.`,
      agent_message: 'Operação git destrutiva ou --no-verify não permitida.',
    };
  }

  const invocations = [];
  for (const seg of splitCommandChain(cmd)) invocations.push(...extractGitGhCommands(seg));

  if (!invocations.length) {
    if (gitCls.kind === 'read-only' || gitCls.kind === 'not-git') return { deny: false };
    if (gitCls.kind === 'mutating' || /^gh\s+/i.test(cmd.trim())) {
      const grant = shellAllowedByGitGrant(conv, cmd, repoKey, workspaceRoots);
      if (!grant.ok) return { deny: true, mutante: true };
    }
    return { deny: false };
  }

  for (const inv of invocations) {
    const c = classifyGitCommand(inv.cmd);
    if (c.kind === 'destructive' || c.kind === 'no-verify') {
      return {
        deny: true,
        user_message: `Git bloqueado: ${c.kind}.`,
        agent_message: 'Operação git destrutiva ou --no-verify não permitida.',
      };
    }
  }

  const needsGrant = invocations.some((inv) => {
    const c = classifyGitCommand(inv.cmd);
    return c.kind === 'mutating' || inv.kind === 'gh';
  });

  if (!needsGrant) return { deny: false };

  if (needsGrant) {
    const grant = shellAllowedByGitGrant(conv, cmd, repoKey, workspaceRoots);
    if (!grant.ok) return { deny: true, mutante: true };
  }

  return { deny: false };
}

function denyTaskModel(conv, task, reason, userMessage) {
  writeAudit({
    event,
    decision: 'deny-task-model',
    conversationId: conv,
    subagentType: task.subagentType,
    model: task.model,
    reason,
  });
  return respondPermission({
    permission: 'deny',
    user_message: userMessage,
    agent_message:
      `Task bloqueada: usar Composer 2.5 Standard (omitir model ou frontmatter agents) ou linha ${authPrefix()}-SUBAGENT do utilizador.`,
  });
}

function evaluateTaskSubagent(payload, cfg, conv, repoKey) {
  if (cfg.enforcement?.subagentModeloPreToolUse === false) return { allow: true };
  const task = parseTaskToolInput(payload.tool_input);
  const grants = listValidSubagentModelos(conv, repoKey);
  const mdatecAgent = task.subagentType.startsWith('mdatec-');

  if (task.model && modelRequiresUserGrant(task.model)) {
    if (!subagentModelAllowedByGrant(grants, task)) {
      return {
        allow: false,
        reason: 'modelo-explicito-sem-grant',
        message: `Subagent ${task.subagentType || '?'}: modelo «${task.model}» exige ${authPrefix()}-SUBAGENT do utilizador.`,
      };
    }
  }

  if (mdatecAgent && task.model && !isComposer25StandardSlug(task.model) && !subagentModelAllowedByGrant(grants, task)) {
    return {
      allow: false,
      reason: 'mdatec-agent-modelo-nao-padrao',
      message: `Agents mdatec-* só Composer 2.5 Standard sem ${authPrefix()}-SUBAGENT (recebido: ${task.model}).`,
    };
  }

  writeAudit({
    event,
    decision: 'allow-task',
    conversationId: conv,
    subagentType: task.subagentType,
    model: task.model ?? '(inherit)',
    runInBackground: task.runInBackground,
  });
  return { allow: true };
}

function metodologiaJsonOk(cfg) {
  if (cfg.enforcement?.catalogoJsonValido === false) return { ok: true };
  return validateMetodologiaJson();
}

async function handlePreToolUse(payload, cfg) {
  const toolName = payload.tool_name;
  const roots = payload.workspace_roots ?? [];
  const conv = conversationId(payload);
  const repoKey = resolveRepoKey(roots);
  const wsAmb = resolveWorkspaceAmbiguity(roots);
  if (!wsAmb.ok) {
    return respondPermission({
      permission: 'deny',
      user_message: 'Workspace multi-root ambíguo — abra apenas um sistema MDATEC por sessão.',
      agent_message: 'multi-root-ambiguous',
    });
  }
  const identify = identifyActiveProject(roots);
  const markerFail = !identify.ok;
  if (policyPaused()) {
    writeAudit({ event, decision: 'allow', reason: 'hooks-pausa' });
    return respondPermission({ permission: 'allow' });
  }

  const catalogCheck = metodologiaJsonOk(cfg);
  if (!catalogCheck.ok) {
    writeAudit({ event, decision: 'deny', reason: 'catalogo-json-invalido', errors: catalogCheck.errors });
    if (isMutationTool(toolName) || toolName === 'Task') {
      return respondPermission({
        permission: 'deny',
        user_message: 'Metodologia JSON inválido — corrija catálogo/arquivos-protegidos antes de mutações.',
        agent_message: `JSON inválido: ${catalogCheck.errors?.map((e) => e.file).join(', ')}`,
      });
    }
  }

  const paths = extractPathsFromPreToolUse(toolName, payload.tool_input, roots);
  writeAudit({ event, decision: 'evaluating', toolName, conversationId: conv, paths, toolShape: probeToolInputShape(toolName, payload.tool_input) });

  if (toolName === 'Task') {
    const verdict = evaluateTaskSubagent(payload, cfg, conv, repoKey);
    if (!verdict.allow) return denyTaskModel(conv, parseTaskToolInput(payload.tool_input), verdict.reason, verdict.message);
    return respondPermission({ permission: 'allow' });
  }

  if (!isMutationTool(toolName)) return respondPermission({ permission: 'allow' });

  if (markerFail) {
    return respondPermission({
      permission: 'deny',
      user_message: 'Sistema não identificado neste workspace — verifique .mdatec/project.json.',
      agent_message: identify.reason ?? 'project-identification-failed',
    });
  }

  const scopedOutside = paths.filter(
    (p) => p && !normalizedPathWithinProject(p, identify.root)
  );
  if (scopedOutside.length) {
    return respondPermission({
      permission: 'deny',
      user_message: `Mutação fora do projeto ativo (${identify.systemId}): ${scopedOutside[0]}.`,
      agent_message: 'path-outside-active-project',
    });
  }

  if (toolName === 'Shell') {
    const input = typeof payload.tool_input === 'string' ? JSON.parse(payload.tool_input) : payload.tool_input ?? {};
    const shellCmd = input.command ?? '';
    if (isBlockedAgentShellCommand(shellCmd)) {
      return respondPermission({
        permission: 'deny',
        user_message: 'Shell bloqueado (governança/recuperação).',
        agent_message: 'Não contorne hooks via Shell.',
      });
    }
    if (shellCmd && cfg.enforcement?.gitBloqueioDestrutivo !== false) {
      const chk = checkGitCmd(conv, shellCmd, cfg, roots);
      if (chk.deny) {
        if (chk.mutante || chk.gh) return denyGitMutante(conv, { kind: 'mutating' }, shellCmd, 'Agent');
        return respondPermission({ permission: 'deny', user_message: chk.user_message, agent_message: chk.agent_message });
      }
    }
  }

  const blocked = cfg.enforcement?.protegidosPreToolUse !== false ? evaluateProtectedPaths(paths, conv, cfg, repoKey) : [];
  if (blocked.length) {
    const first = blocked[0];
    return respondPermission({
      permission: 'deny',
      user_message: `Bloqueado (${first.reason}): ${first.path}. Utilizador: enviar linha única ${authPrefix()}-AUTORIZAR (README).`,
      agent_message:
        `Protegido sem concessão. Orquestrador: fornecer comando ${authPrefix()}-AUTORIZAR pronto; utilizador cola como única linha; depois grep + mdatec-qualidade.`,
    });
  }
  return respondPermission({ permission: 'allow' });
}

async function handleBeforeShellExecution(payload, cfg) {
  const command = payload.command ?? '';
  const conv = conversationId(payload);
  if (policyPaused()) return respondPermission({ permission: 'allow' });
  if (isBlockedAgentShellCommand(command)) {
    return respondPermission({ permission: 'deny', user_message: 'Shell bloqueado.' });
  }

  const roots = payload.workspace_roots ?? [];
  const repoKey = resolveRepoKey(roots);
  const blocked = evaluateProtectedPaths(extractPathsFromPreToolUse('Shell', { command }, roots), conv, cfg, repoKey);
  if (blocked.length) {
    return respondPermission({ permission: 'deny', user_message: 'Escrita em path protegido.' });
  }

  if (!/\bgit\b/i.test(command) && !/^gh\s+/i.test(command.trim())) {
    return respondPermission({ permission: 'allow' });
  }

  const chk = checkGitCmd(conv, command, cfg, roots);
  if (chk.deny) {
    if (chk.mutante || chk.gh) return denyGitMutante(conv, { kind: 'mutating' }, command, 'terminal');
    return respondPermission({ permission: 'deny', user_message: chk.user_message });
  }
  return respondPermission({ permission: 'allow' });
}

async function handleBeforeSubmitPrompt(payload) {
  const prompt = payload.prompt ?? '';
  const repoKey = resolveRepoKey(payload.workspace_roots ?? []);
  if (!isExplicitAuthorizationPrompt(prompt)) {
    process.stdout.write(JSON.stringify({ continue: true }));
    return;
  }
  const conv = conversationId(payload);
  const parsed = parseAuthorizationPrompt(prompt);
  if (!conv || !parsed) {
    process.stdout.write(JSON.stringify({ continue: false, user_message: `Comando ${authPrefix()} inválido ou ambíguo.` }));
    return;
  }

  if (parsed.kind === 'revogar') {
    revokeGrants({ conversationId: conv, target: parsed.target, id: parsed.id });
    writeAudit({ event, decision: 'revogar', target: parsed.target, conversationId: conv });
    process.stdout.write(
      JSON.stringify({ continue: true, user_message: 'Concessões revogadas para esta sessão.' })
    );
    return;
  }

  const expiraEm = expiraEmFromMinutes(parsed.durationMinutes);

  if (parsed.kind === 'hooks-pausa') {
    const root = repoRoot();
    const pausa = path.join(root, '.cursor', 'mdatec', 'hooks.pausa');
    fs.mkdirSync(path.dirname(pausa), { recursive: true });
    fs.writeFileSync(
      pausa,
      JSON.stringify({ criadoPor: 'usuario-manual', finalidade: parsed.finalidade, expiraEm, conversationId: conv }, null, 2)
    );
    writeAudit({ event, decision: 'hooks-pausa', conversationId: conv });
    process.stdout.write(
      JSON.stringify({ continue: true, user_message: `Hooks em pausa até ${expiraEm}. Remover ficheiro ou ${authPrefix()}-REVOGAR: todas.` })
    );
    return;
  }

  if (parsed.kind === 'protegidos') {
    const entry = addProtegidoGrant({
      conversationId: conv,
      repoKey,
      paths: parsed.paths,
      finalidade: parsed.finalidade,
      expiraEm,
    });
    writeAudit({ event, decision: 'autorizar-protegidos', id: entry.id, conversationId: conv, repoKey });
    process.stdout.write(
      JSON.stringify({
        continue: true,
        user_message: `Autorização ${entry.id} (${repoKey}) até ${expiraEm}. ${authPrefix()}-REVOGAR: ${entry.id} para revogar.`,
      })
    );
    return;
  }

  if (parsed.kind === 'git-commit') {
    const entry = addGitFluxoGrant({ conversationId: conv, repoKey, tipo: 'git-commit', finalidade: parsed.finalidade, expiraEm });
    writeAudit({ event, decision: 'autorizar-git-commit', id: entry.id, conversationId: conv, repoKey });
    process.stdout.write(
      JSON.stringify({
        continue: true,
        user_message: `Fluxo commit @git-commit (${repoKey}) activo até ${expiraEm} (id ${entry.id}).`,
      })
    );
    return;
  }

  if (parsed.kind === 'git-pr') {
    const entry = addGitFluxoGrant({ conversationId: conv, repoKey, tipo: 'git-pr', finalidade: parsed.finalidade, expiraEm });
    writeAudit({ event, decision: 'autorizar-git-pr', id: entry.id, conversationId: conv, repoKey });
    process.stdout.write(
      JSON.stringify({
        continue: true,
        user_message: `Fluxo PR @git-pr (${repoKey}) activo até ${expiraEm} (id ${entry.id}).`,
      })
    );
    return;
  }

  if (parsed.kind === 'subagent-model') {
    const entry = addSubagentModelGrant({
      conversationId: conv,
      repoKey,
      modelo: parsed.modelo,
      subagentTypes: parsed.subagentTypes,
      finalidade: parsed.finalidade,
      expiraEm,
    });
    writeAudit({ event, decision: 'autorizar-subagent-model', id: entry.id, conversationId: conv, repoKey });
    process.stdout.write(
      JSON.stringify({
        continue: true,
        user_message: `Subagent modelo ${entry.id} (${parsed.modelo}) até ${expiraEm}. ${authPrefix()}-REVOGAR: subagent para revogar.`,
      })
    );
    return;
  }

  process.stdout.write(JSON.stringify({ continue: false, user_message: `Comando ${authPrefix()} não reconhecido.` }));
}

async function handleSessionStart() {
  writeAudit({ event });
  const pfx = authPrefix();
  const profile = loadProjectProfile();
  const msg =
    `Hooks MDATEC (${profile.systemId}): protegidos via arquivos-protegidos.json. Autorizar: ${pfx}-AUTORIZAR / ${pfx}-GIT-COMMIT / ${pfx}-GIT-PR / ${pfx}-SUBAGENT. Pausa: ${pfx}-HOOKS-PAUSA. Subagents mdatec-*: Composer 2.5 Standard por defeito.`;
  process.stdout.write(JSON.stringify({ additional_context: msg, env: { MDATEC_HOOKS_ACTIVE: '1', MDATEC_SYSTEM_ID: profile.systemId } }));
}

async function handleAuditOnly(payload, extra = {}) {
  writeAudit({ event, conversationId: conversationId(payload), ...extra });
  process.stdout.write('{}');
}

async function main() {
  const payload = await readStdinJson();
  const cfg = loadHooksConfig();
  try {
    switch (event) {
      case 'preToolUse':
        await handlePreToolUse(payload, cfg);
        break;
      case 'beforeShellExecution':
        await handleBeforeShellExecution(payload, cfg);
        break;
      case 'beforeSubmitPrompt':
        await handleBeforeSubmitPrompt(payload);
        break;
      case 'sessionStart':
        await handleSessionStart();
        break;
      case 'postToolUse':
      case 'postToolUseFailure':
      case 'afterShellExecution':
      case 'afterFileEdit':
      case 'afterTabFileEdit':
      case 'sessionEnd':
        await handleAuditOnly(payload);
        break;
      default:
        process.stdout.write('{}');
    }
  } catch (err) {
    writeAudit({ event, decision: 'hook-error', error: String(err?.message ?? err) });
    if (event === 'preToolUse' || event === 'beforeShellExecution') {
      const failClosed = loadHooksConfig().enforcement?.failClosedOnHookError !== false;
      const toolName = payload?.tool_name;
      if (failClosed && (toolName === 'Task' || isMutationTool(toolName))) {
        respondPermission({
          permission: 'deny',
          user_message: 'Hook MDATEC falhou — mutação/Task bloqueada (fail-closed). Ver auditoria.',
          agent_message: String(err?.message ?? err),
        });
      } else {
        respondPermission({ permission: 'allow' });
      }
    } else if (event === 'beforeSubmitPrompt') {
      process.stdout.write(JSON.stringify({ continue: true }));
    } else {
      process.stdout.write('{}');
    }
  }
}

main();