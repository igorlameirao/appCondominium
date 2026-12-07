const DESTRUCTIVE =
  /(?:^|\s)git\s+(?:push(?:\s+[^\s|;&]+)*\s+(?:--force\b|-f\b|--force-with-lease\b)|push\s+(?:--force\b|-f\b|--force-with-lease\b)|reset\s+--hard|clean(?:\s+[^\s|;&]+)*\s+-[a-zA-Z]*f|checkout\s+\.|branch\s+-D|stash\s+(?:drop|clear)|filter-branch|reflog\s+expire\b[^\n]*--expire=now)/i;
const NO_VERIFY = /--no-verify\b|--no-gpg-sign\b/i;
const READ_ONLY =
  /^git\s+(?:status|diff|log|show|rev-parse|describe|blame|ls-files|check-ignore|shortlog|help)\b/i;
const MUTATING =
  /^git\s+(?:add|commit|push|pull|merge|rebase|stash|cherry-pick|tag|checkout|switch|restore|reset|branch|fetch|clone|init|remote|submodule|mv|rm|am|config)(?:\s|$)/i;

export function classifyGitCommand(command) {
  const trimmed = (command ?? '').trim();
  if (!/^git(?:\.exe)?\b/i.test(trimmed)) return { kind: 'not-git' };
  if (DESTRUCTIVE.test(command)) return { kind: 'destructive' };
  if (NO_VERIFY.test(command)) return { kind: 'no-verify' };
  if (READ_ONLY.test(trimmed)) return { kind: 'read-only' };
  if (MUTATING.test(trimmed)) return { kind: 'mutating' };
  return { kind: 'mutating' };
}