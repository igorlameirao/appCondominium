/** Checagem local do JWT (sem validar assinatura). */
export type JwtAccessTokenLocalStatus = 'valid' | 'expired' | 'malformed';

export interface JwtAccessTokenPayload {
  idCondominio?: number;
  expiresAtMs?: number;
}

export function analyzeAccessToken(token: string | null | undefined): {
  status: JwtAccessTokenLocalStatus;
  payload: JwtAccessTokenPayload | null;
} {
  if (!token?.trim()) {
    return { status: 'malformed', payload: null };
  }
  const payload = payloadFromToken(token);
  if (!payload?.expiresAtMs) {
    return { status: 'malformed', payload };
  }
  if (Date.now() >= payload.expiresAtMs) {
    return { status: 'expired', payload };
  }
  return { status: 'valid', payload };
}

export function payloadFromToken(token: string): JwtAccessTokenPayload | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const json = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>;
    const condoRaw = json['idCondominio'];
    const idCondominio = condoRaw != null && condoRaw !== '' ? Number(condoRaw) : undefined;
    const expRaw = json['exp'];
    let expiresAtMs: number | undefined;
    if (typeof expRaw === 'number' && Number.isFinite(expRaw)) {
      expiresAtMs = expRaw * 1000;
    } else if (expRaw != null) {
      const parsed = Number(expRaw);
      if (Number.isFinite(parsed)) expiresAtMs = parsed * 1000;
    }
    return {
      idCondominio: idCondominio != null && Number.isFinite(idCondominio) && idCondominio > 0
        ? idCondominio
        : undefined,
      expiresAtMs,
    };
  } catch {
    return null;
  }
}