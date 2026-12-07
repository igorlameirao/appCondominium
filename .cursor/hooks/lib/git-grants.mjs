import { classifyGitCommand } from './git.mjs';
import { listValidGitFluxos } from './grants-store.mjs';
import {
  splitCommandChain,
  extractGitGhCommands,
  repoKeyForSegment,
  repoKeysForCommand,
} from './git-shell.mjs';
import { resolveRepoKeyFromPath } from './repo-identity.mjs';

function hasNoVerify(cmd) {
  return /--no-verify|--no-gpg-sign\b/i.test(cmd);
}

function isGitCommitFlowCommand(cmd) {
  if (hasNoVerify(cmd)) return false;
  const t = cmd.trim();
  const gitCls = classifyGitCommand(cmd);
  if (gitCls.kind === 'destructive' || gitCls.kind === 'no-verify') return false;
  if (gitCls.kind === 'read-only') return true;
  if (/^git\s+add\b/i.test(t)) return true;
  if (/^git\s+commit\b/i.test(t)) return true;
  return false;
}

function isGitPrFlowCommand(cmd) {
  if (hasNoVerify(cmd)) return false;
  const t = cmd.trim();
  const gitCls = classifyGitCommand(cmd);
  if (gitCls.kind === 'destructive' || gitCls.kind === 'no-verify') return false;
  if (gitCls.kind === 'read-only') return true;
  if (/^git\s+push\b/i.test(t) && gitCls.kind !== 'destructive') return true;
  if (/^git\s+branch\b/i.test(t)) return true;
  if (/^gh\s+(pr\s+create|pr\s+view|repo\s+view|status)\b/i.test(t)) return true;
  return false;
}

function fluxosAtivos(conversationId, repoKey) {
  const hasCommit = listValidGitFluxos(conversationId, 'git-commit', repoKey).length > 0;
  const hasPr = listValidGitFluxos(conversationId, 'git-pr', repoKey).length > 0;
  return { hasCommit, hasPr };
}

export function shellAllowedByGitGrant(conversationId, command, repoKey, workspaceRoots = []) {
  const contextKeys = repoKeysForCommand(command, repoKey, workspaceRoots, resolveRepoKeyFromPath);
  for (const ck of contextKeys) {
    const { hasCommit, hasPr } = fluxosAtivos(conversationId, ck);
    if (!hasCommit && !hasPr) return { ok: false, reason: 'repositorio-diferente' };
  }

  for (const seg of splitCommandChain(command)) {
    const invocations = extractGitGhCommands(seg);
    if (!invocations.length) continue;
    const segKey = repoKeyForSegment(seg, repoKey, workspaceRoots, resolveRepoKeyFromPath);
    const { hasCommit, hasPr } = fluxosAtivos(conversationId, segKey);
    for (const inv of invocations) {
      const t = inv.cmd.trim();
      const ok = (hasCommit && isGitCommitFlowCommand(t)) || (hasPr && isGitPrFlowCommand(t));
      if (!ok) return { ok: false, reason: 'fora-do-fluxo-autorizado' };
    }
  }
  return { ok: true };
}
