/** Dia civil YYYY-MM-DD no fuso do condomínio (America/Sao_Paulo — padrão operacional BR). */
export function dataCivilHojeCondominio(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export function filtrosDataSaidaPadraoHistorico(): { saidaDe: string; saidaAte: string } {
  const hoje = dataCivilHojeCondominio();
  return { saidaDe: hoje, saidaAte: hoje };
}

/**
 * Interpreta data/hora veicular da API.
 * Sem offset (DATETIME portaria): componentes literais, sem deslocar fuso.
 * Com Z ou offset: instante UTC real (ex. auditoria).
 */
export function parseDataHoraOperacaoVeiculoApi(iso: string | null | undefined): Date | null {
  if (!iso?.trim()) return null;
  const raw = iso.trim();
  if (/Z$/i.test(raw) || /[+-]\d{2}:\d{2}$/.test(raw)) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?/.exec(raw);
  if (m) {
    const ms = m[7] ? Number(m[7].padEnd(3, '0').slice(0, 3)) : 0;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0), ms);
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Formata data/hora da API veicular para exibição (dd/MM/yyyy HH:mm).
 */
export function formatarDataHoraVeiculoApi(iso: string | null | undefined): string {
  const d = parseDataHoraOperacaoVeiculoApi(iso);
  if (!d) return '—';
  const data = d.toLocaleDateString('pt-BR');
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${data} ${hora}`;
}

/** Parte data (dd/MM/yyyy) para células do painel de acesso. */
export function formatarDataVeiculoApi(iso: string | null | undefined): string {
  const d = parseDataHoraOperacaoVeiculoApi(iso);
  if (!d) return '—';
  return d.toLocaleDateString('pt-BR');
}

/** Parte hora (HH:mm) para células do painel de acesso. */
export function formatarHoraVeiculoApi(iso: string | null | undefined): string {
  const d = parseDataHoraOperacaoVeiculoApi(iso);
  if (!d) return '—';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** Dia civil YYYY-MM-DD do instante exibido (filtros e consistência com a listagem). */
/** Valida período Saída de/até (YYYY-MM-DD). Retorna mensagem MDATEC ou null se válido. */
export function validarPeriodoSaidaHistorico(saidaDe: string, saidaAte: string): string | null {
  const parseDia = (valor: string): Date | null => {
    if (!valor?.trim()) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor.trim());
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  };

  if (saidaDe.trim() && !parseDia(saidaDe)) return 'Informe uma data inicial válida em Saída de.';
  if (saidaAte.trim() && !parseDia(saidaAte)) return 'Informe uma data final válida em Saída até.';
  const de = parseDia(saidaDe);
  const ate = parseDia(saidaAte);
  if (de && ate && de.getTime() > ate.getTime()) {
    return 'A data final não pode ser anterior à data inicial.';
  }
  return null;
}

export function diaCivilDataHoraVeiculoApi(iso: string | null | undefined): string | null {
  const d = parseDataHoraOperacaoVeiculoApi(iso);
  if (!d) return null;
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}