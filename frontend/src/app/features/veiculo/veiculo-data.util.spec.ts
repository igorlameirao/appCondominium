import {
  diaCivilDataHoraVeiculoApi,
  formatarDataHoraVeiculoApi,
  filtrosDataSaidaPadraoHistorico,
  parseDataHoraOperacaoVeiculoApi,
  validarPeriodoSaidaHistorico,
} from './veiculo-data.util';

describe('veiculo-data.util', () => {
  it('formatarDataHoraVeiculoApi preserva horário local em ISO sem offset', () => {
    expect(formatarDataHoraVeiculoApi('2026-12-22T09:40:00.000')).toContain('09:40');
    expect(formatarDataHoraVeiculoApi('2026-12-22T09:40:00.000')).toContain('22/12/2026');
  });

  it('parseDataHoraOperacaoVeiculoApi usa componentes literais sem offset', () => {
    const d = parseDataHoraOperacaoVeiculoApi('2026-12-22T09:42:00.000');
    expect(d?.getFullYear()).toBe(2026);
    expect(d?.getMonth()).toBe(11);
    expect(d?.getDate()).toBe(22);
    expect(d?.getHours()).toBe(9);
    expect(d?.getMinutes()).toBe(42);
  });

  it('diaCivilDataHoraVeiculoApi usa dia civil no fuso do condomínio', () => {
    expect(diaCivilDataHoraVeiculoApi('2026-12-22T23:45:00.000')).toBe('2026-12-22');
  });

  it('validarPeriodoSaidaHistorico rejeita intervalo invertido', () => {
    expect(validarPeriodoSaidaHistorico('2026-12-23', '2026-12-22')).toContain('anterior');
  });

  it('filtrosDataSaidaPadraoHistorico usa o mesmo dia em de e ate', () => {
    const f = filtrosDataSaidaPadraoHistorico();
    expect(f.saidaDe).toBe(f.saidaAte);
    expect(f.saidaDe).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});