import { normalizePath, collapseDotSegments } from './paths.mjs';

const WRITE_TOOLS = new Set(['Write', 'StrReplace', 'Delete', 'ApplyPatch', 'EditNotebook']);
const PATH_KEYS = ['path', 'file_path', 'filePath', 'target_file', 'targetFile'];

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

const SHELL_WRITE =
  /(?:^|[|;&])\s*(?:Set-Content|Add-Content|Out-File|tee-object|tee)\b|(?:>>?|Out-File|Set-Content)\s+([^\s|;&]+)/i;
const REDIRECT = /(?:^|\s)(?:\d?>>?)\s*([^\s|;&]+\.[a-zA-Z0-9]+)/;

export function extractPathsFromPreToolUse(toolName, toolInput, workspaceRoots) {
  const input = parseToolInput(toolInput);
  const paths = new Set();
  if (WRITE_TOOLS.has(toolName)) {
    for (const key of PATH_KEYS) if (input[key]) paths.add(input[key]);
  }
  if (toolName === 'Delete' && input.path) paths.add(input.path);
  if (toolName === 'Shell' && input.command) {
    const cmd = input.command;
    const redirect = cmd.match(REDIRECT);
    if (redirect?.[1]) paths.add(redirect[1].replace(/^["']|["']$/g, ''));
    const m = cmd.match(SHELL_WRITE);
    if (m?.[1]) paths.add(m[1].replace(/^["']|["']$/g, ''));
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