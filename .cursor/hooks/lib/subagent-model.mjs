/** Modelo padrão SCO: Composer 2.5 Standard (sem Fast). */
export const COMPOSER_25_STANDARD = new Set([
  'composer-2.5',
  'composer-2.5[]',
  'composer-2.5[fast=false]',
]);

const FORBIDDEN_WITHOUT_GRANT =
  /^(composer-2\.5-fast|composer-2\.5\[fast=true\]|composer-2(?:\.|$)|claude-|gpt-|gemini-|grok-|opus|fable)/i;

export function parseTaskToolInput(toolInput) {
  const input =
    typeof toolInput === 'string'
      ? (() => {
          try {
            return JSON.parse(toolInput);
          } catch {
            return {};
          }
        })()
      : toolInput ?? {};
  const args = input.arguments ?? input;
  return {
    subagentType: (args.subagent_type ?? args.subagentType ?? '').toString().trim(),
    model: args.model != null && args.model !== '' ? String(args.model).trim() : null,
    description: args.description ?? null,
    runInBackground: Boolean(args.run_in_background ?? args.runInBackground),
  };
}

export function isComposer25StandardSlug(modelSlug) {
  if (!modelSlug) return true;
  const n = modelSlug.toLowerCase().replace(/\s+/g, '');
  return COMPOSER_25_STANDARD.has(n);
}

export function modelRequiresUserGrant(modelSlug) {
  if (!modelSlug) return false;
  const n = modelSlug.toLowerCase().replace(/\s+/g, '');
  if (isComposer25StandardSlug(n)) return false;
  if (FORBIDDEN_WITHOUT_GRANT.test(n)) return true;
  return true;
}

export function subagentModelAllowedByGrant(grants, { model, subagentType }, now = new Date()) {
  if (!model) return false;
  const m = model.toLowerCase();
  for (const g of grants) {
    const exp = new Date(g.expiraEm);
    if (Number.isNaN(exp.getTime()) || exp <= now) continue;
    if (g.modelo?.toLowerCase() !== m) continue;
    if (!g.subagentTypes?.length) return true;
    if (g.subagentTypes.includes('*')) return true;
    if (subagentType && g.subagentTypes.some((t) => t === subagentType || t === '*')) return true;
  }
  return false;
}