export function inicioVigenciaEfetivo(dataInicio: string | null, modoImediato: boolean): Date | null {
  if (modoImediato) return new Date();
  if (!dataInicio?.trim()) return null;
  const d = new Date(dataInicio);
  return Number.isFinite(d.getTime()) ? d : null;
}

export function rotuloDuracaoVigencia(inicio: Date | null, fimIso: string | null, semTermino: boolean): string {
  if (semTermino) return 'Vigência indeterminada';
  if (!inicio || !fimIso?.trim()) return '—';
  const fim = new Date(fimIso);
  if (!Number.isFinite(fim.getTime())) return '—';
  const ms = fim.getTime() - inicio.getTime();
  if (ms <= 0) return 'Período inválido';
  const dias = Math.floor(ms / 86_400_000);
  const resto = ms % 86_400_000;
  if (dias < 1) {
    if (resto > 0) return 'Vigência inferior a 1 dia';
    return 'Período inválido';
  }
  return `Vigência de ${dias} dia${dias === 1 ? '' : 's'}`;
}

export function combinarDataHoraLocal(dataYmd: string, horaHm: string): string | null {
  const d = (dataYmd ?? '').trim();
  const h = (horaHm ?? '').trim() || '23:59';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  if (!/^\d{2}:\d{2}/.test(h)) return null;
  const [hh, mm] = h.split(':');
  const dt = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), Number(hh), Number(mm), 0, 0);
  if (!Number.isFinite(dt.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d}T${pad(dt.getHours())}:${pad(dt.getMinutes())}:00`;
}

/** Data/hora local do formulário → instante UTC (ISO com Z) esperado pela API. */
export function combinarDataHoraParaApi(dataYmd: string, horaHm: string): string | null {
  const local = combinarDataHoraLocal(dataYmd, horaHm);
  if (!local) return null;
  const dt = new Date(local);
  if (!Number.isFinite(dt.getTime())) return null;
  return dt.toISOString();
}

export function normalizarInstanteUtcIso(valor: string | null | undefined): string | null {
  const v = (valor ?? '').trim();
  if (!v) return null;
  const d = new Date(v);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toISOString();
}

export function extrairDataHoraLocal(iso: string | null): { data: string; hora: string } {
  if (!iso?.trim()) return { data: '', hora: '' };
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return { data: '', hora: '' };
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    data: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}