import { normalizePath, collapseDotSegments } from './paths.mjs';

const WRITE_TOOLS = new Set(['Write', 'StrReplace', 'Delete', 'ApplyPatch', 'EditNotebook']);
const PATH_KEYS = ['path', 'file_path', 'filePath', 'target_file', 'targetFile'];

/** Scripts node invocáveis via Shell sem equivaler a mutação de governança (somente leitura / testes). */
const NODE_SHELL_READONLY = [
  /(^|\/)mdatec-selftest\.mjs$/i,
  /(^|\/)mdatec-validate-catalog\.mjs$/i,
  /(^|\/)mdatec-validate-governance\.mjs$/i,
  /(^|\/)validate-catalog-references\.mjs$/i,
  /(^|\/)validate-governance-json\.mjs$/i,
  /(^|\/)diff-lock\.mjs$/i,
  /(^|\/)run-contracts\.mjs$/i,
  /(^|\/)mdatec-verify\.mjs$/i,
  /(^|\/)mdatec-110-finish\.mjs$/i,
  /(^|\/)mdatec-materialize-local-110\.mjs$/i,
  /(^|\/)mdatec-11-install-central\.mjs$/i,
  /(^|\/)mdatec-materialize\.mjs$/i,
  /(^|\/)mdatec-sync-central-manifest\.mjs$/i,
  /(^|\/)run-contracts\.mjs$/i,
  /(^|\/)mdatec-verify\.mjs$/i,
  /(^|\/)mdatec-110-finish\.mjs$/i,
  /(^|\/)mdatec-materialize-local-110\.mjs$/i,
  /(^|\/)mdatec-11-install-central\.mjs$/i,
  /(^|\/)mdatec-materialize\.mjs$/i,
  /(^|\/)mdatec-sync-central-manifest\.mjs$/i,
  /(^|\/)mdatec-replay-check\.mjs$/i,
];

/** Path simbólico: qualquer script node mutável exige grant de governança (grupo agents). */
export const SHELL_GOVERNANCE_PROBE_PATH = '.cursor/agents/mdatec-angular.md';

export function isMutationTool(toolName) {
  if (!toolName) return false;
  if (WRITE_TOOLS.has(toolName)) return true;
  if (toolName.startsWith('MCP:')) return true;
  return toolName === 'Shell';
}

function parseToolInput(toolInput) {
  if (!toolInput) return {};
  if (typeof toolInput === 'string') {
    try {
      return JSON.parse(toolInput);
    } catch {
      return {};
    }
  }
  return toolInput;
}

const REDIRECT = /(?:^|\s)(?:\d?>>?)\s*([^\s|;&]+\.[a-zA-Z0-9]+)/;
const PS_NAMED_OUT = /-(?:Path|FilePath|LiteralPath|Destination)\s+([^\s|;&]+)/gi;
const COPY_ITEM_TAIL = /\b(?:Copy-Item|Move-Item|cpi|mi)\b[^|;&]*/gi;

function stripQuotes(s) {
  return s.replace(/^["']|["']$/g, '');
}

export function extractNodeScriptFromShell(command) {
  if (!command || typeof command !== 'string') return null;
  const m = command.match(/\bnode(?:\.exe)?\s+(?:"([^"]+\.mjs)"|'([^']+\.mjs)'|(\S+\.mjs))/i);
  if (!m) return null;
  return stripQuotes(m[1] || m[2] || m[3]);
}

export function isReadonlyNodeShellScript(normalizedScriptPath) {
  if (!normalizedScriptPath) return false;
  const p = normalizedScriptPath.replace(/\\/g, '/');
  return NODE_SHELL_READONLY.some((re) => re.test(p));
}

function extractPathsFromShellCommand(command, workspaceRoots) {
  const paths = new Set();
  if (!command) return paths;

  const redirect = command.match(REDIRECT);
  if (redirect?.[1]) paths.add(stripQuotes(redirect[1]));

  for (const segment of command.split(/[|;&]/)) {
    const trimmed = segment.trim();
    if (!/^(?:Set-Content|Add-Content|Out-File|tee-object|tee)\b/i.test(trimmed)) continue;
    let pm;
    PS_NAMED_OUT.lastIndex = 0;
    while ((pm = PS_NAMED_OUT.exec(trimmed)) !== null) paths.add(stripQuotes(pm[1]));
    const tail = trimmed.match(/\b(?:Set-Content|Add-Content|Out-File)\b\s+([^\s-][^\s|;&]*)/i);
    if (tail?.[1] && !tail[1].startsWith('-')) paths.add(stripQuotes(tail[1]));
  }

  let copySeg;
  COPY_ITEM_TAIL.lastIndex = 0;
  while ((copySeg = COPY_ITEM_TAIL.exec(command)) !== null) {
    PS_NAMED_OUT.lastIndex = 0;
    let pm;
    while ((pm = PS_NAMED_OUT.exec(copySeg[0])) !== null) paths.add(stripQuotes(pm[1]));
    const tokens = copySeg[0]
      .replace(/\b(?:Copy-Item|Move-Item|cpi|mi)\b/i, '')
      .split(/\s+/)
      .map((t) => stripQuotes(t))
      .filter((t) => t && !t.startsWith('-') && (t.includes('/') || t.includes('\\') || /\.[a-z0-9]+$/i.test(t)));
    for (const t of tokens) paths.add(t);
  }

  const nodeScript = extractNodeScriptFromShell(command);
  if (nodeScript) {
    const norm = collapseDotSegments(normalizePath(nodeScript, workspaceRoots));
    if (norm && !isReadonlyNodeShellScript(norm)) {
      paths.add(SHELL_GOVERNANCE_PROBE_PATH);
    }
  }

  return paths;
}

export function extractPathsFromPreToolUse(toolName, toolInput, workspaceRoots) {
  const input = parseToolInput(toolInput);
  const paths = new Set();
  if (WRITE_TOOLS.has(toolName)) {
    for (const key of PATH_KEYS) if (input[key]) paths.add(input[key]);
  }
  if (toolName === 'Delete' && input.path) paths.add(input.path);
  if (toolName === 'Shell' && input.command) {
    for (const p of extractPathsFromShellCommand(input.command, workspaceRoots)) paths.add(p);
  }
  if (toolName?.startsWith('MCP:')) {
    for (const key of PATH_KEYS) {
      if (input[key]) paths.add(input[key]);
      if (input.arguments?.[key]) paths.add(input.arguments[key]);
    }
  }
  const normalized = [];
  for (const raw of paths) {
    const c = collapseDotSegments(normalizePath(raw, workspaceRoots));
    if (c) normalized.push(c);
  }
  return [...new Set(normalized)];
}

export function probeToolInputShape(toolName, toolInput) {
  const input = parseToolInput(toolInput);
  return { toolName, keys: Object.keys(input), hasPathKey: PATH_KEYS.some((k) => input[k]) };
}