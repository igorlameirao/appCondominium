import { requisicaoCredenciaisPublicas, rotaHttpAutenticada } from './auth-http.util';

describe('auth-http.util', () => {
  it('identifica login e vinculos como públicas', () => {
    expect(requisicaoCredenciaisPublicas('http://localhost:5000/api/auth/login')).toBe(true);
    expect(requisicaoCredenciaisPublicas('/api/auth/vinculos')).toBe(true);
  });

  it('vinculos-ativos continua autenticada', () => {
    expect(rotaHttpAutenticada('/api/auth/vinculos-ativos')).toBe(true);
    expect(rotaHttpAutenticada('/api/auth/vinculos')).toBe(false);
  });
});