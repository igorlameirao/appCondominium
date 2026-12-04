class UnidadeLookupItem {
  const UnidadeLookupItem({
    required this.idUnidade,
    this.descricaoExibicao,
    this.numero,
  });

  final int idUnidade;
  final String? descricaoExibicao;
  final int? numero;

  String get rotulo {
    if (descricaoExibicao != null && descricaoExibicao!.trim().isNotEmpty) {
      return descricaoExibicao!.trim();
    }
    if (numero != null) return 'Unidade $numero';
    return '#$idUnidade';
  }

  factory UnidadeLookupItem.fromJson(Map<String, dynamic> json) {
    return UnidadeLookupItem(
      idUnidade: (json['idUnidade'] as num).toInt(),
      descricaoExibicao: json['descricaoExibicao'] as String?,
      numero: (json['numero'] as num?)?.toInt(),
    );
  }
}

class LocalArmazenamentoItem {
  const LocalArmazenamentoItem({
    required this.idLocal,
    this.descricao,
    this.tipoLocal,
  });

  final int idLocal;
  final String? descricao;
  final int? tipoLocal;

  String get rotulo {
    final d = descricao?.trim();
    if (d != null && d.isNotEmpty) return d;
    return '#$idLocal';
  }

  factory LocalArmazenamentoItem.fromJson(Map<String, dynamic> json) {
    return LocalArmazenamentoItem(
      idLocal: (json['idLocal'] as num).toInt(),
      descricao: json['descricao'] as String?,
      tipoLocal: (json['tipoLocal'] as num?)?.toInt(),
    );
  }
}