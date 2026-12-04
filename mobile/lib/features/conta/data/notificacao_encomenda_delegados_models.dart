class NotificacaoEncomendaDelegadoItem {
  NotificacaoEncomendaDelegadoItem({
    required this.idPessoa,
    required this.nome,
    required this.unidadeExibicao,
    required this.ativoNaUnidade,
  });

  final int idPessoa;
  final String nome;
  final String unidadeExibicao;
  final bool ativoNaUnidade;

  factory NotificacaoEncomendaDelegadoItem.fromJson(Map<String, dynamic> json) {
    return NotificacaoEncomendaDelegadoItem(
      idPessoa: (json['idPessoa'] as num).toInt(),
      nome: json['nome'] as String? ?? '',
      unidadeExibicao: json['unidadeExibicao'] as String? ?? '',
      ativoNaUnidade: json['ativoNaUnidade'] as bool? ?? true,
    );
  }
}

class NotificacaoEncomendaDelegadoCandidato {
  NotificacaoEncomendaDelegadoCandidato({
    required this.idPessoa,
    required this.nome,
    required this.unidadeExibicao,
  });

  final int idPessoa;
  final String nome;
  final String unidadeExibicao;

  factory NotificacaoEncomendaDelegadoCandidato.fromJson(Map<String, dynamic> json) {
    return NotificacaoEncomendaDelegadoCandidato(
      idPessoa: (json['idPessoa'] as num).toInt(),
      nome: json['nome'] as String? ?? '',
      unidadeExibicao: json['unidadeExibicao'] as String? ?? '',
    );
  }
}