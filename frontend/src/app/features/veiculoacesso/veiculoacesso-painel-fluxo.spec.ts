import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { VeiculoAcessoPainelComponent } from './veiculoacesso-painel.component';
import { VeiculoAcessoService } from './veiculoacesso.service';
import { PermissionService } from '../../core/services/permission.service';
import { UnidadeService } from '../unidade/unidade.service';
import { environment } from '../../../environments/environment';
import { VEICULO_ACESSO_CODIGOS } from '../veiculo/veiculo.constants';

describe('VeiculoAcessoPainelComponent — fluxo Enter / pré-check', () => {
  let httpMock: HttpTestingController;
  let component: VeiculoAcessoPainelComponent;
  let fixture: ComponentFixture<VeiculoAcessoPainelComponent>;
  const base = `${environment.apiUrl}/veiculoacesso`;

  const veiculoDef = {
    idVeiculo: 2,
    placa: 'DEF1234',
    idUnidade: 101,
    unidadeRotulo: '101',
    tipoNome: 'Carro',
    descricaoModelo: 'Teste',
    fabricanteNome: 'F',
    modeloNome: 'M',
    cor: 12,
    ativo: true,
    presente: false,
    idMovimentacaoAberta: null as number | null,
  };

  const unidade101 = {
    idUnidade: 101,
    numero: 101,
    descricaoExibicao: 'Unidade 101',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VeiculoAcessoPainelComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        VeiculoAcessoService,
        {
          provide: PermissionService,
          useValue: {
            can: (key: string, action: string) =>
              key === 'VEICULOSAIDAAVULSA' ? action === 'Incluir' : true,
          },
        },
        {
          provide: UnidadeService,
          useValue: {
            getPaged: () => of({ items: [unidade101], totalCount: 1, page: 1, pageSize: 500 }),
          },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VeiculoAcessoPainelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const painelReq = httpMock.expectOne(`${base}/painel-operacional`);
    painelReq.flush({ painel: { presentesTotal: 1, capacidadeGeral: 3, modoControleLimiteVagas: 1 }, presentes: [] });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function placaInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('#va-placa-input') as HTMLInputElement;
  }

  function comboUnidadeInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('#va-unidade-entrada') as HTMLInputElement;
  }

  function dispararEnter(alvo: HTMLElement): KeyboardEvent {
    const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    alvo.dispatchEvent(ev);
    fixture.detectChanges();
    return ev;
  }

  function preencherPlacaNoDom(placa: string): void {
    const input = placaInput();
    input.value = placa;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function flushPesquisaOk(): void {
    const pesquisaReq = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'DEF1234');
    pesquisaReq.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Veículo localizado.',
      veiculo: veiculoDef,
    });
    tick();
    fixture.detectChanges();
  }

  function simularPesquisaConcluida(): void {
    component.placaBusca = 'DEF1234';
    component.pesquisarPlaca();
    flushPesquisaOk();
  }

  it('primeiro Enter no input de placa dispara a pesquisa (evento DOM)', fakeAsync(() => {
    preencherPlacaNoDom('DEF1234');
    dispararEnter(placaInput());
    flushPesquisaOk();
    expect(component.resultadoPesquisa?.veiculo?.placa).toBe('DEF1234');
    httpMock.expectNone(`${base}/entrada/prechecagem`);
  }));

  it('após pesquisa veículo com unidade preenche Morador e unidade', fakeAsync(() => {
    simularPesquisaConcluida();
    expect(component.finalidadeEntrada).toBe(1);
    expect(component.idUnidadeEntrada).toBe(101);
  }));

  it('pesquisa rápida de veículo ausente troca Pesquisando pelo resultado contextual', fakeAsync(() => {
    simularPesquisaConcluida();
    expect(component.feedbackOperacional.titulo).toBe('Veículo localizado');
    expect(component.feedbackOperacional.detalhe).toContain('não presente');
    expect(component.feedbackOperacional.tom).not.toBe('processamento');
  }));

  it('pesquisa de veículo presente informa disponibilidade de saída', fakeAsync(() => {
    component.placaBusca = 'DEF1234';
    component.pesquisarPlaca();
    const pesquisaReq = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'DEF1234');
    pesquisaReq.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Veículo localizado.',
      veiculo: { ...veiculoDef, presente: true, idMovimentacaoAberta: 9 },
    });
    tick();
    fixture.detectChanges();
    expect(component.feedbackOperacional.titulo).toBe('Veículo localizado');
    expect(component.feedbackOperacional.detalhe).toContain('presente no condomínio');
  }));

  it('pesquisa de placa não cadastrada não permanece em processamento', fakeAsync(() => {
    component.placaBusca = 'ZZZ9Z99';
    component.pesquisarPlaca();
    const pesquisaReq = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'ZZZ9Z99');
    pesquisaReq.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Não cadastrado',
      exigeCadastro: true,
      veiculo: null,
    });
    tick();
    fixture.detectChanges();
    expect(component.feedbackOperacional.titulo).toBe('Veículo não cadastrado');
    expect(component.feedbackOperacional.tom).toBe('alerta');
    expect(component.modalCadastroVeiculoAberto).toBe(false);

    component.abrirModalCadastroVeiculo();
    fixture.detectChanges();
    expect(component.modalCadastroVeiculoAberto).toBe(true);
    expect(component.placaChavePrevalidadaModalCadastro).toBe('ZZZ9Z99');
    expect(component.focarSelecionarPlacaModalCadastro).toBe(true);
    const fabReq = httpMock.expectOne(r => r.url.includes('/fabricantes'));
    fabReq.flush([]);
    const tiposReq = httpMock.expectOne(r => r.url.includes('/tipos'));
    tiposReq.flush([]);
    tick();
    fixture.detectChanges();
  }));

  it('converte placa da pesquisa para maiúsculas durante a digitação', () => {
    component.placaBusca = 'abc1d23';
    component.onPlacaAlterada();
    expect(component.placaBusca).toBe('ABC1D23');
  });

  it('pesquisa de veículo inativo troca Pesquisando pelo alerta contextual', fakeAsync(() => {
    component.placaBusca = 'DEF1234';
    component.pesquisarPlaca();
    const pesquisaReq = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'DEF1234');
    pesquisaReq.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Veículo localizado.',
      veiculo: { ...veiculoDef, ativo: false },
    });
    tick();
    fixture.detectChanges();
    expect(component.feedbackOperacional.titulo).toBe('Veículo localizado');
    expect(component.feedbackOperacional.detalhe).toContain('inativo');
    expect(component.feedbackOperacional.tom).toBe('alerta');
  }));

  it('erro de comunicação na pesquisa encerra o estado Pesquisando', fakeAsync(() => {
    component.placaBusca = 'DEF1234';
    component.pesquisarPlaca();
    const pesquisaReq = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'DEF1234');
    pesquisaReq.flush({ message: 'Falha de rede' }, { status: 500, statusText: 'Erro' });
    tick();
    fixture.detectChanges();
    expect(component.feedbackOperacional.tom).toBe('erro');
    expect(component.feedbackOperacional.titulo).toBe('Não foi possível concluir a operação');
  }));

  it('resposta atrasada de pesquisa anterior não sobrescreve a consulta atual', fakeAsync(() => {
    component.placaBusca = 'AAA1A11';
    component.pesquisarPlaca();
    const primeira = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'AAA1A11');
    component.placaBusca = 'DEF1234';
    component.onPlacaAlterada();
    component.pesquisarPlaca();
    const segunda = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'DEF1234');
    primeira.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Veículo localizado.',
      veiculo: { ...veiculoDef, placa: 'AAA1A11', presente: true },
    });
    tick();
    segunda.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Veículo localizado.',
      veiculo: veiculoDef,
    });
    tick();
    fixture.detectChanges();
    expect(component.feedbackOperacional.detalhe).toContain('não presente');
    expect(component.resultadoPesquisa?.veiculo?.placa).toBe('DEF1234');
  }));

  it('sucesso permanece até o usuário alterar a placa', fakeAsync(() => {
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({ codigo: VEICULO_ACESSO_CODIGOS.ok, mensagem: 'Entrada permitida.' });
    tick();
    const entradaReq = httpMock.expectOne(`${base}/entrada`);
    entradaReq.flush({
      idVeiculoMovimentacao: 99,
      idVeiculo: 2,
      placa: 'DEF1234',
      dataHoraEntrada: new Date().toISOString(),
      finalidadeEntrada: 1,
    });
    const painelReq = httpMock.expectOne(`${base}/painel-operacional`);
    painelReq.flush({ painel: { presentesTotal: 2, capacidadeGeral: 3, modoControleLimiteVagas: 1 }, presentes: [] });
    tick();
    fixture.detectChanges();
    expect(component.feedbackOperacional.titulo).toBe('Entrada registrada com sucesso');
    expect(component.placaBusca).toBe('');

    component.placaBusca = 'K';
    component.onPlacaAlterada();
    expect(component.feedbackOperacional.titulo).toBe('Aguardando pesquisa');
    expect(component.resultadoPesquisa).toBeNull();
  }));

  it('não registra entrada sem finalidade selecionada', fakeAsync(() => {
    simularPesquisaConcluida();
    component.finalidadeEntrada = null;
    fixture.detectChanges();
    component.registrarEntrada();
    tick();
    httpMock.expectNone(`${base}/entrada/prechecagem`);
    expect(component.feedbackOperacional.tom).toBe('erro');
  }));

  it('alerta unidade sem alertaCapacidadeGeral na API: usa painel para secção de capacidade', fakeAsync(() => {
    component.painel = { presentesTotal: 2, capacidadeGeral: 1, modoControleLimiteVagas: 1 };
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({
      codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
      mensagem: 'Limite da unidade',
      alertaLimiteUnidade: {
        unidadeRotulo: '101',
        limiteVagas: 1,
        veiculosPresentesUnidade: 1,
        mensagemPersonalizada: false,
      },
    });
    tick();
    fixture.detectChanges();
    expect(component.limiteCapacidadeUi).not.toBeNull();
    expect(component.limiteCapacidadeUi?.capacidadeGeral).toBe(1);
    expect(component.limiteCapacidadeUi?.veiculosPresentesGeral).toBe(2);
  }));

  it('confirmação com alerta unidade e capacidade envia ambas as flags', fakeAsync(() => {
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({
      codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
      mensagem: 'Limites excedidos',
      alertaLimiteUnidade: {
        unidadeRotulo: '101',
        limiteVagas: 1,
        veiculosPresentesUnidade: 1,
        mensagemPersonalizada: false,
      },
      alertaCapacidadeGeral: {
        capacidadeGeral: 1,
        veiculosPresentesGeral: 2,
        mensagemPersonalizada: false,
      },
    });
    tick();
    fixture.detectChanges();
    component.confirmarEntradaPendente();
    const entradaReq = httpMock.expectOne(`${base}/entrada`);
    expect(entradaReq.request.body.confirmarAlertaUnidade).toBeTrue();
    expect(entradaReq.request.body.confirmarAlertaCapacidade).toBeTrue();
    entradaReq.flush({
      idVeiculoMovimentacao: 99,
      idVeiculo: 2,
      placa: 'DEF1234',
      dataHoraEntrada: new Date().toISOString(),
      finalidadeEntrada: 1,
    });
    const painelReq = httpMock.expectOne(`${base}/painel-operacional`);
    painelReq.flush({ painel: { presentesTotal: 3, capacidadeGeral: 1, modoControleLimiteVagas: 1 }, presentes: [] });
    tick();
  }));

  it('pré-check alerta_capacidade abre modal de confirmação', fakeAsync(() => {
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({
      codigo: VEICULO_ACESSO_CODIGOS.alertaCapacidade,
      mensagem: 'Capacidade geral atingida',
      exigeConfirmacao: true,
    });
    tick();
    fixture.detectChanges();
    expect(component.modal?.tipo).toBe('alerta-limite-capacidade');
    httpMock.expectNone(`${base}/entrada`);
  }));

  it('segundo Enter no input de placa dispara pré-check após pesquisa (evento DOM)', fakeAsync(() => {
    preencherPlacaNoDom('DEF1234');
    dispararEnter(placaInput());
    flushPesquisaOk();

    dispararEnter(placaInput());
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({ codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade, mensagem: 'Limite' });
    tick();
    fixture.detectChanges();
    expect(component.modal?.tipo).toBe('alerta-limite-unidade');
  }));

  it('após pesquisa o foco volta para a placa', fakeAsync(() => {
    preencherPlacaNoDom('DEF1234');
    dispararEnter(placaInput());
    flushPesquisaOk();
    tick();
    fixture.detectChanges();
    tick();
    expect(document.activeElement).toBe(placaInput());
  }));

  it('Enter na combo fechada dispara ação contextual via enterAvancar', fakeAsync(() => {
    simularPesquisaConcluida();
    const combo = comboUnidadeInput();
    expect(combo).withContext('combo de unidade renderizada').toBeTruthy();
    combo.focus();
    fixture.detectChanges();
    tick();
    combo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    tick();

    const hostCombo = fixture.nativeElement.querySelector('app-combobox-customizada .combo') as HTMLElement;
    expect(hostCombo.classList.contains('aberto')).toBeFalse();

    dispararEnter(combo);
    tick();
    fixture.detectChanges();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({ codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade, mensagem: 'Limite' });
    tick();
    fixture.detectChanges();
    expect(component.modal?.tipo).toBe('alerta-limite-unidade');
  }));

  it('Enter na combo aberta apenas seleciona o item, sem pré-check', fakeAsync(() => {
    simularPesquisaConcluida();
    const combo = comboUnidadeInput();
    combo.focus();
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    const hostCombo = fixture.nativeElement.querySelector('app-combobox-customizada .combo') as HTMLElement;
    expect(hostCombo.classList.contains('aberto')).withContext('painel da combo aberto após foco').toBeTrue();

    dispararEnter(combo);
    tick();
    fixture.detectChanges();
    httpMock.expectNone(`${base}/entrada/prechecagem`);
    expect(component.modal).toBeNull();
    expect(hostCombo.classList.contains('aberto')).toBeFalse();
  }));

  it('segundo Enter após pesquisa: pré-check alerta_unidade abre modal e libera bloqueio', fakeAsync(() => {
    simularPesquisaConcluida();
    expect((component as unknown as { bloqueioOperacaoPrincipal: boolean }).bloqueioOperacaoPrincipal).toBeFalse();

    component.registrarEntrada();
    expect((component as unknown as { bloqueioOperacaoPrincipal: boolean }).bloqueioOperacaoPrincipal).toBeTrue();

    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({
      codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
      mensagem: 'Limite da unidade',
      alertaLimiteUnidade: {
        unidadeRotulo: '101',
        limiteVagas: 1,
        veiculosPresentesUnidade: 1,
        mensagemPersonalizada: false,
      },
    });
    tick();

    expect(component.modal?.tipo).toBe('alerta-limite-unidade');
    expect((component as unknown as { bloqueioOperacaoPrincipal: boolean }).bloqueioOperacaoPrincipal).toBeFalse();
    httpMock.expectNone(`${base}/entrada`);
  }));

  it('pré-check ok não deve liberar flags antes de concluir POST entrada', fakeAsync(() => {
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({ codigo: VEICULO_ACESSO_CODIGOS.ok, mensagem: 'Entrada permitida.' });
    tick();

    const entradaReq = httpMock.expectOne(`${base}/entrada`);
    expect((component as unknown as { etapaProcessamento: string }).etapaProcessamento).toBe('entrada');
    expect((component as unknown as { bloqueioOperacaoPrincipal: boolean }).bloqueioOperacaoPrincipal).toBeTrue();

    entradaReq.flush({
      idVeiculoMovimentacao: 99,
      idVeiculo: 2,
      placa: 'DEF1234',
      dataHoraEntrada: new Date().toISOString(),
      finalidadeEntrada: 1,
    });
    const painelReq = httpMock.expectOne(`${base}/painel-operacional`);
    painelReq.flush({ painel: { presentesTotal: 2, capacidadeGeral: 3, modoControleLimiteVagas: 1 }, presentes: [] });
    tick();

    expect((component as unknown as { bloqueioOperacaoPrincipal: boolean }).bloqueioOperacaoPrincipal).toBeFalse();
    expect(component.feedbackOperacional.tom).toBe('sucesso');
    expect(component.feedbackOperacional.titulo).toBe('Entrada registrada com sucesso');
    expect(component.finalidadeEntrada).toBeNull();
  }));

  it('alerta_unidade sem exigeConfirmacao não dispara POST entrada (regressão API parcial)', fakeAsync(() => {
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({
      codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade,
      mensagem: 'Limite',
    });
    tick();
    expect(component.modal?.tipo).toBe('alerta-limite-unidade');
    httpMock.expectNone(`${base}/entrada`);
  }));

  it('Enter durante pesquisa encadeia entrada após concluir pesquisa', fakeAsync(() => {
    preencherPlacaNoDom('DEF1234');
    dispararEnter(placaInput());
    const pesquisaReq = httpMock.expectOne(r => r.url === `${base}/pesquisa` && r.params.get('placa') === 'DEF1234');
    dispararEnter(placaInput());
    pesquisaReq.flush({
      codigo: VEICULO_ACESSO_CODIGOS.ok,
      mensagem: 'Veículo localizado.',
      veiculo: veiculoDef,
    });
    tick();
    fixture.detectChanges();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({ codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade, mensagem: 'Limite' });
    tick();
    expect(component.modal?.tipo).toBe('alerta-limite-unidade');
  }));

  it('Registrar entrada desabilitado sem unidade quando finalidade exige', fakeAsync(() => {
    simularPesquisaConcluida();
    component.finalidadeEntrada = 3;
    component.idUnidadeEntrada = null;
    fixture.detectChanges();
    expect(component.podeOperarEntrada).toBeFalse();
    component.idUnidadeEntrada = 101;
    fixture.detectChanges();
    expect(component.podeOperarEntrada).toBeTrue();
  }));

  it('saída avulsa: abre modal e POST saida-avulsa com confirmação', fakeAsync(() => {
    simularPesquisaConcluida();
    component.finalidadeEntrada = 1;
    component.idUnidadeEntrada = 101;
    fixture.detectChanges();
    expect(component.podeOperarSaidaAvulsa).toBeTrue();
    component.registrarSaidaVeiculoPesquisa();
    tick();
    fixture.detectChanges();
    expect(component.modal?.tipo).toBe('confirmar-saida-avulsa');
    component.confirmarSaidaAvulsaPendente();
    const req = httpMock.expectOne(`${base}/saida-avulsa`);
    expect(req.request.body).toEqual(
      jasmine.objectContaining({
        idVeiculo: 2,
        finalidadeEntrada: 1,
        idUnidade: 101,
        confirmarSaidaAvulsa: true,
      }),
    );
    req.flush({
      idVeiculoMovimentacao: 77,
      idVeiculo: 2,
      placa: 'DEF1234',
      dataHoraSaida: new Date().toISOString(),
      finalidadeEntrada: 1,
      saidaAvulsa: true,
    });
    const painelReq = httpMock.expectOne(`${base}/painel-operacional`);
    painelReq.flush({ painel: { presentesTotal: 0, capacidadeGeral: 3, modoControleLimiteVagas: 1 }, presentes: [] });
    tick();
    expect(component.feedbackOperacional.titulo).toBe('Saída registrada com sucesso');
  }));

  it('modal aberto: Enter na placa não confirma nem duplica operação', fakeAsync(() => {
    simularPesquisaConcluida();
    component.registrarEntrada();
    const pre = httpMock.expectOne(`${base}/entrada/prechecagem`);
    pre.flush({ codigo: VEICULO_ACESSO_CODIGOS.alertaUnidade, mensagem: 'Limite' });
    tick();
    fixture.detectChanges();
    expect(component.modal?.tipo).toBe('alerta-limite-unidade');

    dispararEnter(placaInput());
    tick();
    httpMock.expectNone(`${base}/entrada`);
    httpMock.expectNone(`${base}/entrada/prechecagem`);
    expect(component.modal?.tipo).toBe('alerta-limite-unidade');
  }));
});
