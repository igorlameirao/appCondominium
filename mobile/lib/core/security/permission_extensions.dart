import '../../features/auth/application/auth_session.dart';

/// Claims no JWT/sessão: `RECURSO:Acao` (alinhado ao Angular `PermissionService`).
extension AuthSessionPermissions on AuthSession {
  bool can(String permissionKey, String acao) {
    if (acessoTotal) return true;
    return permissoes.contains('$permissionKey:$acao');
  }

  bool get podeVerGuardaEncomenda => can('GUARDAENCOMENDA', 'Visualizar');

  bool get podeIncluirGuardaEncomenda => can('GUARDAENCOMENDA', 'Incluir');

  bool get podeAlterarGuardaEncomenda => can('GUARDAENCOMENDA', 'Alterar');

  bool get podeVerChamado => can('CHAMADO', 'Visualizar');

  bool get podeIncluirChamado => can('CHAMADO', 'Incluir');

  bool get podeAlterarChamado => can('CHAMADO', 'Alterar');

  bool get podeVerVeiculoAcesso => can('VEICULOACESSO', 'Visualizar');

  bool get podeIncluirVeiculoAcesso => can('VEICULOACESSO', 'Incluir');

  bool get podeAlterarVeiculoAcesso => can('VEICULOACESSO', 'Alterar');

  bool get podeCancelarEntradaVeiculo =>
      can('VEICULOCANCELAMENTOENTRADA', 'Excluir');

  bool get podeSaidaAvulsaVeiculo => can('VEICULOSAIDAAVULSA', 'Incluir');

  bool get podeLiberacaoExcepcionalVeiculo =>
      can('VEICULOLIBERACAOEXCEPCIONAL', 'Incluir');

  bool get podeCancelarSaidaVeiculo =>
      can('VEICULOCANCELAMENTOSAIDA', 'Excluir');
}