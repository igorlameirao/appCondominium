import '../../auth/application/auth_session.dart';
import '../../auth/data/models/auth_dtos.dart';
import '../../auth/domain/login_destino.dart';

/// Perfil já corresponde ao contexto ativo (mesmo condomínio quando aplicável).
bool perfilContextoJaAtivo({
  required PerfilVinculo perfil,
  required AuthSession sessao,
  int? idCondominioDestino,
}) {
  if (idCondominioDestino != null &&
      idCondominioDestino != sessao.idCondominio) {
    return false;
  }
  final atual = sessao.perfil?.trim();
  if (atual == null || atual.isEmpty) return false;
  return perfil.nome.trim() == atual;
}

bool condominioJaAtivo(int idCondominio, int? idCondominioAtual) {
  return idCondominioAtual != null && idCondominio == idCondominioAtual;
}

bool unidadeJaAtiva(MinhaUnidadeDto unidade, int? idUnidadeAtual) {
  return idUnidadeAtual != null && unidade.idUnidade == idUnidadeAtual;
}