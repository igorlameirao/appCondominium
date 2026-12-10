import {
  combinarDataHoraLocal,
  combinarDataHoraParaApi,
  normalizarInstanteUtcIso,
} from './app-banner-vigencia.util';

describe('app-banner-vigencia.util', () => {
  it('combinarDataHoraParaApi converte horário local para ISO UTC', () => {
    const local = combinarDataHoraLocal('2026-12-15', '23:59');
    expect(local).toBeTruthy();
    const api = combinarDataHoraParaApi('2026-12-15', '23:59');
    expect(api).toMatch(/Z$/);
    expect(new Date(api!).getTime()).toBe(new Date(local!).getTime());
  });

  it('normalizarInstanteUtcIso aceita string sem fuso e devolve UTC', () => {
    const semFuso = '2026-12-15T23:59:00';
    const norm = normalizarInstanteUtcIso(semFuso);
    expect(norm).toMatch(/Z$/);
    expect(norm).not.toBe(semFuso);
  });
});