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
}
