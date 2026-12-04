import '../data/notificacao_encomenda_delegados_models.dart';

/// Rótulos do combobox dependente (alinhado ao Angular `COMBO_DEPENDENTE_ROTULOS`).
abstract final class ComboDependenteRotulos {
  static const listaNaoCarregada = 'Lista não carregada';
  static const carregando = 'Carregando…';
  static const selecione = 'Selecione…';
}

NotificacaoEncomendaDelegadoCandidato candidatoFromItem(
  NotificacaoEncomendaDelegadoItem item,
) {
  return NotificacaoEncomendaDelegadoCandidato(
    idPessoa: item.idPessoa,
    nome: item.nome,
    unidadeExibicao: item.unidadeExibicao,
  );
}

List<NotificacaoEncomendaDelegadoCandidato> candidatosDisponiveis(
  List<NotificacaoEncomendaDelegadoCandidato> moradoresUnidade,
  List<NotificacaoEncomendaDelegadoItem> selecionados,
) {
  final idsSelecionados = selecionados.map((s) => s.idPessoa).toSet();
  return moradoresUnidade
      .where((m) => !idsSelecionados.contains(m.idPessoa))
      .toList();
}

List<NotificacaoEncomendaDelegadoCandidato> garantirMoradorNaLista(
  List<NotificacaoEncomendaDelegadoCandidato> moradores,
  NotificacaoEncomendaDelegadoItem removido,
) {
  if (moradores.any((m) => m.idPessoa == removido.idPessoa)) {
    return moradores;
  }
  return [...moradores, candidatoFromItem(removido)];
}