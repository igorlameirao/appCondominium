const CHAIN_SPLIT = /&&|;|\|/;

const WRAPPER = [
  /^(?:cmd(?:\.exe)?\s+\/c\s+)(.+)$/i,
  /^(?:powershell(?:\.exe)?\s+(?:-noprofile\s+)?-(?:command|encodedcommand)\s+)(.+)$/i,
  /^(?:pwsh(?:\.exe)?\s+(?:-noprofile\s+)?-(?:command|encodedcommand)\s+)(.+)$/i,
  /^(?:bash|sh|zsh)\s+-c\s+(.+)$/i,
];

const GIT_C = /\bgit(?:\.exe)?\s+-C\s+["']?([^\s"']+)/i;
const GH_LINE = /\bgh\s+(.+)$/i;

export function splitCommandChain(command) {
  const trimmed = (command ?? '').trim();
  if (!trimmed) return [];
  return trimmed.split(CHAIN_SPLIT).map((s) => s.trim()).filter(Boolean);
}

function unwrapWrappers(segment) {
  const variants = [segment];
  let current = segment;
  for (let depth = 0; depth < 3; depth++) {
    let matched = false;
    for (const re of WRAPPER) {
      const m = current.match(re);
      if (!m) continue;
      current = m[1].replace(/^["']|["']$/g, '').trim();
      variants.push(current);
      matched = true;
      break;
    }
    if (!matched) break;
  }
  return variants;
}

function gitInvocationFromText(text) {
  const quoted = text.match(/["']([^"']*[/\\]git(?:\.exe)?)["']\s+(.+)$/i);
  if (quoted) return { cmd: `git ${quoted[2].trim()}` };
  const plain = text.match(/(?:^|[\s;"'])([^\s"']*[/\\]git(?:\.exe)?)\s+(.+)$/i);
  if (plain) return { cmd: `git ${plain[2].trim()}` };
  const simple = text.match(/\bgit\s+(.+)$/i);
  if (simple) return { cmd: `git ${simple[1].trim()}` };
  return null;
}

export function extractGitGhCommands(segment) {
  const commands = [];
  for (const part of unwrapWrappers(segment)) {
    const git = gitInvocationFromText(part);
    if (git) commands.push({ kind: 'git', cmd: git.cmd, segment: part });
    const gh = part.match(GH_LINE);
    if (gh) commands.push({ kind: 'gh', cmd: `gh ${gh[1].trim()}`, segment: part });
  }
  return commands;
}

export function repoKeyForSegment(segment, defaultRepoKey, workspaceRoots, resolveFromPath) {
  const dir = segment.match(GIT_C);
  return dir ? resolveFromPath(dir[1], workspaceRoots) : defaultRepoKey;
}

export function repoKeysForCommand(command, defaultRepoKey, workspaceRoots, resolveFromPath) {
  const keys = new Set();
  let sawGit = false;
  for (const seg of splitCommandChain(command)) {
    const invocations = extractGitGhCommands(seg);
    if (!invocations.length) continue;
    sawGit = true;
    keys.add(repoKeyForSegment(seg, defaultRepoKey, workspaceRoots, resolveFromPath));
  }
  if (!sawGit) keys.add(defaultRepoKey);
  return [...keys];
}
