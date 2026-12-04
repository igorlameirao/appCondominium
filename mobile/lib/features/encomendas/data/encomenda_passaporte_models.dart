class EmitirPassaporteRetiradaRequest {
  EmitirPassaporteRetiradaRequest({
    this.idsAutorizacao,
    this.idAutorizacao,
    this.validadeHoras = 24,
  });

  final List<int>? idsAutorizacao;
  final int? idAutorizacao;
  final int validadeHoras;

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (idsAutorizacao != null) 'idsAutorizacao': idsAutorizacao,
        if (idAutorizacao != null) 'idAutorizacao': idAutorizacao,
        'validadeHoras': validadeHoras,
      };
}

class PassaporteRetiradaEmitido {
  PassaporteRetiradaEmitido({
    required this.idPassaporteRetirada,
    required this.credencial,
    required this.dataEmissao,
    required this.dataValidade,
    required this.tipoVinculo,
    this.nomeTerceiroExibicao,
    required this.idVinculoConcedente,
    this.encomendas = const [],
  });

  factory PassaporteRetiradaEmitido.fromJson(Map<String, dynamic> json) {
    final encRaw = json['encomendas'] as List<dynamic>? ?? const [];
    return PassaporteRetiradaEmitido(
      idPassaporteRetirada: (json['idPassaporteRetirada'] as num).toInt(),
      credencial: json['credencial'] as String? ?? '',
      dataEmissao: DateTime.parse(json['dataEmissao'] as String),
      dataValidade: DateTime.parse(json['dataValidade'] as String),
      tipoVinculo: (json['tipoVinculo'] as num).toInt(),
      nomeTerceiroExibicao: json['nomeTerceiroExibicao'] as String?,
      idVinculoConcedente: (json['idVinculoConcedente'] as num).toInt(),
      encomendas: encRaw
          .whereType<Map<String, dynamic>>()
          .map((e) => PassaporteEncomendaResumo(
                idGuardaEncomenda: (e['idGuardaEncomenda'] as num).toInt(),
                codigoEncomenda: e['codigoEncomenda'] as String?,
              ))
          .toList(),
    );
  }

  final int idPassaporteRetirada;
  final String credencial;
  final DateTime dataEmissao;
  final DateTime dataValidade;
  final int tipoVinculo;
  final String? nomeTerceiroExibicao;
  final int idVinculoConcedente;
  final List<PassaporteEncomendaResumo> encomendas;
}

class PassaporteEncomendaResumo {
  const PassaporteEncomendaResumo({
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
  });

  final int idGuardaEncomenda;
  final String? codigoEncomenda;
}

class PassaporteRetiradaResumoMorador {
  PassaporteRetiradaResumoMorador({
    required this.idPassaporteRetirada,
    required this.tipoVinculo,
    required this.situacao,
    required this.dataEmissao,
    required this.dataValidade,
    this.nomeTerceiroExibicao,
    required this.quantidadeEncomendasElegiveis,
    this.idAutorizacaoRetirada,
  });

  factory PassaporteRetiradaResumoMorador.fromJson(Map<String, dynamic> json) =>
      PassaporteRetiradaResumoMorador(
        idPassaporteRetirada: (json['idPassaporteRetirada'] as num).toInt(),
        tipoVinculo: (json['tipoVinculo'] as num).toInt(),
        situacao: (json['situacao'] as num).toInt(),
        dataEmissao: DateTime.parse(json['dataEmissao'] as String),
        dataValidade: DateTime.parse(json['dataValidade'] as String),
        nomeTerceiroExibicao: json['nomeTerceiroExibicao'] as String?,
        quantidadeEncomendasElegiveis:
            (json['quantidadeEncomendasElegiveis'] as num?)?.toInt() ?? 0,
        idAutorizacaoRetirada:
            (json['idAutorizacaoRetirada'] as num?)?.toInt(),
      );

  final int idPassaporteRetirada;
  final int tipoVinculo;
  final int situacao;
  final DateTime dataEmissao;
  final DateTime dataValidade;
  final String? nomeTerceiroExibicao;
  final int quantidadeEncomendasElegiveis;
  final int? idAutorizacaoRetirada;

  bool get estaAtivo => situacao == 0;

  bool expiradoEm(DateTime agora) =>
      agora.isAfter(dataValidade) || situacao == 2;
}