export interface FocarCampoFormularioOpcoes {
  /** Repete o foco via rAF até o alvo existir e não estar `disabled` (ex.: combo após API). */
  aguardarHabilitado?: boolean;
  maxTentativas?: number;
}

function resolverAlvoFoco(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  if (!el) return null;
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLButtonElement ||
    el instanceof HTMLAnchorElement
  ) {
    return el;
  }
  if (el.tabIndex >= 0) return el;
  const combo = el.closest('.combo')?.querySelector('.combo-input') as HTMLInputElement | null;
  return combo;
}

function alvoPodeReceberFoco(alvo: HTMLElement): boolean {
  if (alvo.hasAttribute('disabled')) return false;
  if (alvo.getAttribute('aria-disabled') === 'true') return false;
  if (alvo instanceof HTMLInputElement || alvo instanceof HTMLButtonElement || alvo instanceof HTMLSelectElement || alvo instanceof HTMLTextAreaElement) {
    return !alvo.disabled;
  }
  return true;
}

/** Foca input nativo ou o `.combo-input` de um combobox pelo `id` do controle. */
export function focarCampoFormulario(id: string, opcoes?: FocarCampoFormularioOpcoes): void {
  const max = opcoes?.maxTentativas ?? 120;

  const aplicar = (): boolean => {
    const alvo = resolverAlvoFoco(id);
    if (!alvo || !alvoPodeReceberFoco(alvo)) return false;
    alvo.focus({ preventScroll: true });
    if (document.activeElement !== alvo) return false;
    if (alvo instanceof HTMLInputElement && alvo.type === 'text' && !alvo.classList.contains('combo-input')) {
      alvo.select();
    }
    return true;
  };

  if (aplicar()) return;
  if (!opcoes?.aguardarHabilitado) return;

  let tentativas = 0;
  const poll = (): void => {
    if (aplicar() || ++tentativas >= max) return;
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}