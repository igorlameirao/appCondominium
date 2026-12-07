import { parseApiUtcInstant } from './api-utc-date.pipe';

describe('parseApiUtcInstant (Chamados)', () => {
  it('normaliza ISO sem Z como UTC', () => {
    const d = parseApiUtcInstant('2025-12-06T23:03:00');
    expect(d).not.toBeNull();
    expect(d!.toISOString()).toBe('2025-12-06T23:03:00.000Z');
  });

  it('mantém instante com Z', () => {
    const d = parseApiUtcInstant('2025-12-06T23:03:00.000Z');
    expect(d!.getUTCHours()).toBe(23);
  });
});