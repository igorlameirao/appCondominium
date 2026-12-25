/// Caminhos documentados na WebApi (`AppCondominium.API`).
/// Não invocar endpoints nesta etapa — uso futuro pelos repositórios.
abstract final class ApiPaths {
  static const authVinculos = '/api/auth/vinculos';
  static const authLogin = '/api/auth/login';
  static const authTrocarCondominio = '/api/auth/trocar-condominio';
  static const authTrocarPerfil = '/api/auth/trocar-perfil';
  static const authVinculosAtivos = '/api/auth/vinculos-ativos';
  static const authMinhasUnidades = '/api/auth/minhas-unidades';
  static const authCondominios = '/api/auth/condominios';
  static const condominio = '/api/condominio';
  static const permissao = '/api/permissao';
  static const lookup = '/api/lookup';
  static const convitesValidar = '/api/convites/validar';
  static const convitesAceitar = '/api/convites/aceitar';
  static const recuperacaoSenhaSolicitar =
      '/api/auth/recuperacao-senha/solicitar';
  static const recuperacaoSenhaValidar = '/api/auth/recuperacao-senha/validar';
  static const recuperacaoSenhaRedefinir =
      '/api/auth/recuperacao-senha/redefinir';
  static const contaPerfil = '/api/conta/perfil';
  static const contaFoto = '/api/conta/foto';
  static const contaSenha = '/api/conta/senha';
  static const contaPreferenciasNotificacao = '/api/conta/preferencias-notificacao';
  static const contaNotificacaoEncomendaDelegados =
      '/api/conta/notificacao-encomenda/delegados';
  static const contaNotificacaoEncomendaDelegadosCandidatos =
      '/api/conta/notificacao-encomenda/delegados/candidatos';
  static const contaDispositivoPush = '/api/conta/dispositivo-push';

  static const moradorEncomendas = '/api/morador/encomendas';
  static const moradorEncomendasContagens = '/api/morador/encomendas/contagens';
  static const moradorEncomendasAutorizacoes =
      '/api/morador/encomendas/autorizacoes';
  static const moradorEncomendasAutorizacoesPontuais =
      '/api/morador/encomendas/autorizacoes/pontuais';
  static const moradorEncomendasAutorizacoesPessoas =
      '/api/morador/encomendas/autorizacoes/pessoas';

  static String moradorEncomendaDetalhe(int idGuardaEncomenda) =>
      '/api/morador/encomendas/$idGuardaEncomenda';

  static String moradorEncomendaAutorizacaoRevogar(int idAutorizacao) =>
      '/api/morador/encomendas/autorizacoes/$idAutorizacao/revogar';

  static const moradorEncomendasPassaportesAtivos =
      '/api/morador/encomendas/passaportes/ativos';
  static const moradorEncomendasPassaportes =
      '/api/morador/encomendas/passaportes';

  static String moradorEncomendaPassaporteReemitir(int idPassaporte) =>
      '/api/morador/encomendas/passaportes/$idPassaporte/reemitir';

  static String moradorEncomendaPassaporteCancelar(int idPassaporte) =>
      '/api/morador/encomendas/passaportes/$idPassaporte/cancelar';

  static const portariaEncomendas = '/api/encomenda';
  static const portariaEncomendasPendentes = '/api/encomenda/pendentes';
  static const portariaEncomendasContagens = '/api/encomenda/contagens';
  static const portariaEncomendasListagem = '/api/encomenda/listagem';
  static const portariaEncomendasReceber = '/api/encomenda/receber';
  static const portariaEncomendasRetirarLote = '/api/encomenda/retirar-manual-lote';
  static const portariaPassaportesValidar = '/api/encomenda/passaportes/validar';
  static const portariaPassaportesConfirmar =
      '/api/encomenda/passaportes/confirmar-retirada';

  static String portariaEncomendaDetalhe(int idGuardaEncomenda) =>
      '/api/encomenda/$idGuardaEncomenda';

  static String portariaEncomendaEventos(int idGuardaEncomenda) =>
      '/api/encomenda/$idGuardaEncomenda/eventos';

  static String portariaEncomendaFoto(int idGuardaEncomenda) =>
      '/api/encomenda/$idGuardaEncomenda/foto';

  static String portariaEncomendaRetirarManual(int idGuardaEncomenda) =>
      '/api/encomenda/$idGuardaEncomenda/retirar-manual';

  static String portariaMoradoresPorUnidade(int idUnidade) =>
      '/api/encomenda/moradores-por-unidade/$idUnidade';

  static const unidadeListagem = '/api/unidade';
  static const localListagem = '/api/local';

  static const moradorVeiculos = '/api/morador/veiculos';
  static const moradorVeiculosVagas = '/api/morador/veiculos/vagas';
  static const moradorVeiculosMovimentacoes =
      '/api/morador/veiculos/movimentacoes';

  static const veiculoAcessoPainel = '/api/veiculoacesso/painel';
  static const veiculoAcessoPresentes = '/api/veiculoacesso/presentes';
  static const veiculoAcessoPresentesConsulta =
      '/api/veiculoacesso/presentes/consulta';
  static const veiculoAcessoPesquisa = '/api/veiculoacesso/pesquisa';
  static const veiculoAcessoEntradaPrecheck =
      '/api/veiculoacesso/entrada/prechecagem';
  static const veiculoAcessoEntrada = '/api/veiculoacesso/entrada';
  static const veiculoAcessoSaida = '/api/veiculoacesso/saida';
  static const veiculoAcessoSaidaAvulsa = '/api/veiculoacesso/saida-avulsa';

  static String veiculoAcessoCancelarEntrada(int idVeiculoMovimentacao) =>
      '/api/veiculoacesso/presentes/$idVeiculoMovimentacao';

  static const veiculoHistorico = '/api/veiculohistorico';

  static String veiculoHistoricoCancelarSaida(int idVeiculoMovimentacao) =>
      '/api/veiculohistorico/$idVeiculoMovimentacao';

  static const moradorChamados = '/api/morador/chamados';
  static const moradorChamadosMeus = '/api/morador/chamados/meus';
  static const moradorChamadosPublicos = '/api/morador/chamados/publicos';
  static const moradorChamadosAcompanhando =
      '/api/morador/chamados/acompanhando';
  static const moradorChamadosCategorias = '/api/morador/chamados/categorias';
  static const moradorChamadosOpcoesVisibilidade =
      '/api/morador/chamados/opcoes-visibilidade';

  static String moradorChamadoDetalhe(int idChamado) =>
      '/api/morador/chamados/$idChamado';

  static String moradorChamadoCancelar(int idChamado) =>
      '/api/morador/chamados/$idChamado/cancelar';

  static String moradorChamadoComplementos(int idChamado) =>
      '/api/morador/chamados/$idChamado/complementos';

  static String moradorChamadoSeguir(int idChamado) =>
      '/api/morador/chamados/$idChamado/seguir';

  static String moradorChamadoDeixarDeSeguir(int idChamado) =>
      '/api/morador/chamados/$idChamado/deixar-de-seguir';

  static String moradorChamadoSolicitarReabertura(int idChamado) =>
      '/api/morador/chamados/$idChamado/solicitar-reabertura';

  static const chamadoAbrirAdmin = '/api/chamado';
  static const chamadoOpcoesVisibilidadeAdmin = '/api/chamado/opcoes-visibilidade';
  static const chamadoSolicitantesElegiveis = '/api/chamado/solicitantes-elegiveis';
  static const categoriaChamadoListagem = '/api/categoriachamado';
  static const pessoaVinculoListagem = '/api/pessoavinculo';

  static const chamadoListagem = '/api/chamado/listagem';

  static String chamadoDetalhe(int idChamado) => '/api/chamado/$idChamado';

  static String chamadoConfirmarRecebimento(int idChamado) =>
      '/api/chamado/$idChamado/confirmar-recebimento';

  static String chamadoAtualizacoes(int idChamado) =>
      '/api/chamado/$idChamado/atualizacoes';

  static String chamadoVisibilidade(int idChamado) =>
      '/api/chamado/$idChamado/visibilidade';

  static String chamadoFinalizar(int idChamado) =>
      '/api/chamado/$idChamado/finalizar';

  static String chamadoCancelarAdmin(int idChamado) =>
      '/api/chamado/$idChamado/cancelar';

  static String chamadoReaberturaAprovar(int idSolicitacao) =>
      '/api/chamado/reabertura/$idSolicitacao/aprovar';

  static String chamadoReaberturaRejeitar(int idSolicitacao) =>
      '/api/chamado/reabertura/$idSolicitacao/rejeitar';

  static String chamadoAnexoConteudo(int idAnexo) =>
      '/api/chamado/anexos/$idAnexo/conteudo';

  static const appBannerAtivos = '/api/app-banner/ativos';

  static String appBannerImagem(int idBanner, String tipo) =>
      '/api/app-banner/$idBanner/$tipo';
}
