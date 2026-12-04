import { GuardaEncomendaReceberSessaoService } from './guardaencomenda-receber-sessao.service';

describe('GuardaEncomendaReceberSessaoService', () => {
  let service: GuardaEncomendaReceberSessaoService;

  beforeEach(() => {
    service = new GuardaEncomendaReceberSessaoService();
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('persiste e lê confirmação', () => {
    service.persistirConfirmacao({
      ultimaId: 42,
      ultimaCodigo: 'ENC-001',
      contagemSequencia: 2,
      contexto: { idUnidade: 1, transportadora: 'Correios' },
    });
    const lido = service.lerConfirmacao();
    expect(lido?.ultimaId).toBe(42);
    expect(lido?.contagemSequencia).toBe(2);
    expect(lido?.contexto.transportadora).toBe('Correios');
  });

  it('indica retorno ao receber quando detalhe veio da confirmação', () => {
    service.registrarDetalheDesdeReceber(99);
    expect(service.detalheDeveVoltarParaReceber(99)).toBeTrue();
    expect(service.consumirRetornoDetalheParaReceber(99)).toBeTrue();
    expect(service.detalheDeveVoltarParaReceber(99)).toBeFalse();
  });

  it('limparConfirmação remove snapshot e origem', () => {
    service.persistirConfirmacao({
      ultimaId: 1,
      ultimaCodigo: 'ENC',
      contagemSequencia: 1,
      contexto: { transportadora: '' },
    });
    service.registrarDetalheDesdeReceber(1);
    service.limparConfirmacao();
    expect(service.lerConfirmacao()).toBeNull();
    expect(service.detalheDeveVoltarParaReceber(1)).toBeFalse();
  });
});