import {
  botoesFiltroDesabilitados,
  finalizarConsultaListaErro,
  finalizarConsultaListaSucesso,
  iniciarConsultaLista,
  gradeListaEmAtualizacao,
  indicadorListaModoSobreposicao,
  indicadorListaModoVazio,
  podeDispararConsulta,
  rotuloAreaLista,
  rotuloBotaoFiltrar,
  rotuloBotaoLimpar,
  type EstadoConsultaLista,
} from './lista-sge-carregamento.util';

describe('lista-sge-carregamento.util', () => {
  function estado(): EstadoConsultaLista {
    return { loading: false, erroCarregamento: null };
  }

  it('rotuloAreaLista distingue primeira carga de atualização', () => {
    const e = estado();
    expect(rotuloAreaLista(e)).toBe('Carregando registros...');
    e.possuiResultadosAnteriores = true;
    expect(rotuloAreaLista(e)).toBe('Atualizando resultados...');
  });

  it('inicia e finaliza consulta com motivo', () => {
    const e = estado();
    iniciarConsultaLista(e, 'filtrar');
    expect(e.loading).toBeTrue();
    expect(e.motivoConsulta).toBe('filtrar');
    finalizarConsultaListaSucesso(e);
    expect(e.loading).toBeFalse();
    expect(e.motivoConsulta).toBeNull();
    expect(e.possuiResultadosAnteriores).toBeTrue();
  });

  it('erro encerra loading e limpa motivo', () => {
    const e = estado();
    iniciarConsultaLista(e, 'paginar');
    finalizarConsultaListaErro(e, { status: 500 });
    expect(e.loading).toBeFalse();
    expect(e.motivoConsulta).toBeNull();
    expect(e.erroCarregamento).toBeTruthy();
  });

  it('podeDispararConsulta bloqueia consultas concorrentes exceto redimensionar', () => {
    const e = estado();
    iniciarConsultaLista(e, 'filtrar');
    expect(podeDispararConsulta(e, 'filtrar')).toBeFalse();
    expect(podeDispararConsulta(e, 'limpar')).toBeFalse();
    expect(podeDispararConsulta(e, 'paginar')).toBeFalse();
    expect(podeDispararConsulta(e, 'inicial')).toBeFalse();
    expect(podeDispararConsulta(e, 'redimensionar')).toBeTrue();
  });

  it('gradeListaEmAtualizacao só com resultados anteriores', () => {
    const e = estado();
    iniciarConsultaLista(e, 'inicial');
    expect(gradeListaEmAtualizacao(e)).toBeFalse();
    e.possuiResultadosAnteriores = true;
    expect(gradeListaEmAtualizacao(e)).toBeTrue();
    finalizarConsultaListaSucesso(e);
    expect(gradeListaEmAtualizacao(e)).toBeFalse();
  });

  it('modos do indicador alinham carga inicial vs atualização', () => {
    const e = estado();
    iniciarConsultaLista(e, 'inicial');
    expect(indicadorListaModoVazio(e)).toBeTrue();
    expect(indicadorListaModoSobreposicao(e)).toBeFalse();
    e.possuiResultadosAnteriores = true;
    iniciarConsultaLista(e, 'filtrar');
    expect(indicadorListaModoVazio(e)).toBeFalse();
    expect(indicadorListaModoSobreposicao(e)).toBeTrue();
  });

  it('rótulos contextuais nos botões', () => {
    const e = estado();
    iniciarConsultaLista(e, 'filtrar');
    expect(rotuloBotaoFiltrar(e)).toBe('Filtrando...');
    expect(rotuloBotaoLimpar(e)).toBe('Limpar');
    e.motivoConsulta = 'limpar';
    expect(rotuloBotaoLimpar(e)).toBe('Limpando...');
  });

  it('botoesFiltroDesabilitados durante loading', () => {
    const e = estado();
    expect(botoesFiltroDesabilitados(e)).toBeFalse();
    iniciarConsultaLista(e, 'inicial');
    expect(botoesFiltroDesabilitados(e)).toBeTrue();
  });
});