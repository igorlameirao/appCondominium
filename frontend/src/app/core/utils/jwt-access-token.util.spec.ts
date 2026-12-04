import { analyzeAccessToken } from './jwt-access-token.util';

describe('analyzeAccessToken', () => {
  function tokenComExp(segundos: number): string {
    const header = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({ exp: segundos, idCondominio: 1 }));
    return `${header}.${payload}.sig`;
  }

  it('marca token expirado pela claim exp', () => {
    const expirado = tokenComExp(Math.floor(Date.now() / 1000) - 60);
    expect(analyzeAccessToken(expirado).status).toBe('expired');
  });

  it('aceita token com exp futuro', () => {
    const valido = tokenComExp(Math.floor(Date.now() / 1000) + 3600);
    expect(analyzeAccessToken(valido).status).toBe('valid');
  });
});