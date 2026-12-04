import 'encomenda_models.dart';

class PortariaEncomendaContagens {
  const PortariaEncomendaContagens({required this.pendentes});

  final int pendentes;

  factory PortariaEncomendaContagens.fromJson(Map<String, dynamic> json) {
    return PortariaEncomendaContagens(
      pendentes: (json['pendentes'] as num?)?.toInt() ?? 0,
    );
  }
}

class MoradorUnidadeLookup {
  const MoradorUnidadeLookup({
    required this.idVinculo,
    required this.idPessoa,
    this.nome,
  });

  final int idVinculo;
  final int idPessoa;
  final String? nome;

  factory MoradorUnidadeLookup.fromJson(Map<String, dynamic> json) {
    return MoradorUnidadeLookup(
      idVinculo: (json['idVinculo'] as num).toInt(),
      idPessoa: (json['idPessoa'] as num).toInt(),
      nome: json['nome'] as String?,
    );
  }
}

class EncomendaEvento {
  const EncomendaEvento({
    required this.idEncomendaEvento,
    this.tipoEvento,
    this.dataHoraEvento,
    this.nomeResponsavel,
    this.detalhe,
  });

  final int idEncomendaEvento;
  final String? tipoEvento;
  final DateTime? dataHoraEvento;
  final String? nomeResponsavel;
  final String? detalhe;

  factory EncomendaEvento.fromJson(Map<String, dynamic> json) {
    DateTime? parseDate(dynamic v) =>
        v == null ? null : DateTime.tryParse(v.toString());
    return EncomendaEvento(
      idEncomendaEvento: (json['idEncomendaEvento'] as num).toInt(),
      tipoEvento: json['tipoEvento'] as String?,
      dataHoraEvento: parseDate(json['dataHoraEvento']),
      nomeResponsavel: json['nomeResponsavel'] as String?,
      detalhe: json['detalhe'] as String?,
    );
  }
}

class ReceberEncomendaRequest {
  ReceberEncomendaRequest({
    required this.idUnidade,
    required this.idVinculoDestinatario,
    required this.idLocal,
    this.transportadora,
    this.codigoRastreio,
  });

  final int idUnidade;
  final int idVinculoDestinatario;
  final int idLocal;
  final String? transportadora;
  final String? codigoRastreio;

  Map<String, dynamic> toJson() => {
        'idUnidade': idUnidade,
        'idVinculoDestinatario': idVinculoDestinatario,
        'idLocal': idLocal,
        if (transportadora != null && transportadora!.isNotEmpty)
          'transportadora': transportadora,
        if (codigoRastreio != null && codigoRastreio!.isNotEmpty)
          'codigoRastreio': codigoRastreio,
      };
}

class ReceberEncomendaResponse {
  const ReceberEncomendaResponse({
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
  });

  final int idGuardaEncomenda;
  final String? codigoEncomenda;

  factory ReceberEncomendaResponse.fromJson(Map<String, dynamic> json) {
    return ReceberEncomendaResponse(
      idGuardaEncomenda: (json['idGuardaEncomenda'] as num).toInt(),
      codigoEncomenda: json['codigoEncomenda'] as String?,
    );
  }
}

class RetirarEncomendaManualLoteRequest {
  RetirarEncomendaManualLoteRequest({
    required this.idsGuardaEncomenda,
    required this.tipoRetirante,
    required this.nomeRetirante,
    required this.documentoRetirante,
    this.nomeAutorizadoReferencia,
    this.idAutorizacaoRetirada,
  });

  final List<int> idsGuardaEncomenda;
  final int tipoRetirante;
  final String nomeRetirante;
  final String documentoRetirante;
  final String? nomeAutorizadoReferencia;
  final int? idAutorizacaoRetirada;

  Map<String, dynamic> toJson() => {
        'idsGuardaEncomenda': idsGuardaEncomenda,
        'tipoRetirante': tipoRetirante,
        'nomeRetirante': nomeRetirante,
        'documentoRetirante': documentoRetirante,
        if (nomeAutorizadoReferencia != null)
          'nomeAutorizadoReferencia': nomeAutorizadoReferencia,
        if (idAutorizacaoRetirada != null)
          'idAutorizacaoRetirada': idAutorizacaoRetirada,
      };
}

class RetirarEncomendaManualLoteResponse {
  const RetirarEncomendaManualLoteResponse({required this.idsRetiradas});

  final List<int> idsRetiradas;

  factory RetirarEncomendaManualLoteResponse.fromJson(Map<String, dynamic> json) {
    final raw = json['idsGuardaEncomendaRetiradas'] as List<dynamic>? ?? const [];
    return RetirarEncomendaManualLoteResponse(
      idsRetiradas: raw.map((e) => (e as num).toInt()).toList(),
    );
  }
}

class ValidarPassaporteRetiradaRequest {
  ValidarPassaporteRetiradaRequest({required this.credencial});

  final String credencial;

  Map<String, dynamic> toJson() => {'credencial': credencial};
}

class PassaporteEncomendaElegivel {
  const PassaporteEncomendaElegivel({
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
    this.idUnidade,
    this.transportadora,
    this.idAutorizacaoRetirada,
  });

  final int idGuardaEncomenda;
  final String? codigoEncomenda;
  final int? idUnidade;
  final String? transportadora;
  final int? idAutorizacaoRetirada;

  factory PassaporteEncomendaElegivel.fromJson(Map<String, dynamic> json) {
    return PassaporteEncomendaElegivel(
      idGuardaEncomenda: (json['idGuardaEncomenda'] as num).toInt(),
      codigoEncomenda: json['codigoEncomenda'] as String?,
      idUnidade: (json['idUnidade'] as num?)?.toInt(),
      transportadora: json['transportadora'] as String?,
      idAutorizacaoRetirada: (json['idAutorizacaoRetirada'] as num?)?.toInt(),
    );
  }

  GuardaEncomendaResumo toResumo() => GuardaEncomendaResumo(
        idGuardaEncomenda: idGuardaEncomenda,
        codigoEncomenda: codigoEncomenda,
        situacao: 0,
        idUnidade: idUnidade,
        transportadora: transportadora,
      );
}

class ValidarPassaporteRetiradaResponse {
  const ValidarPassaporteRetiradaResponse({
    required this.sessaoValidacao,
    required this.dataExpiracaoSessao,
    required this.tipoVinculo,
    this.nomeTerceiroExibicao,
    this.idUnidade,
    this.rotuloUnidade,
    this.encomendasElegiveis = const [],
  });

  final String sessaoValidacao;
  final DateTime dataExpiracaoSessao;
  final int tipoVinculo;
  final String? nomeTerceiroExibicao;
  final int? idUnidade;
  final String? rotuloUnidade;
  final List<PassaporteEncomendaElegivel> encomendasElegiveis;

  factory ValidarPassaporteRetiradaResponse.fromJson(Map<String, dynamic> json) {
    final encRaw = json['encomendasElegiveis'] as List<dynamic>? ?? const [];
    return ValidarPassaporteRetiradaResponse(
      sessaoValidacao: json['sessaoValidacao'] as String? ?? '',
      dataExpiracaoSessao: DateTime.parse(json['dataExpiracaoSessao'] as String),
      tipoVinculo: (json['tipoVinculo'] as num).toInt(),
      nomeTerceiroExibicao: json['nomeTerceiroExibicao'] as String?,
      idUnidade: (json['idUnidade'] as num?)?.toInt(),
      rotuloUnidade: json['rotuloUnidade'] as String?,
      encomendasElegiveis: encRaw
          .whereType<Map<String, dynamic>>()
          .map(PassaporteEncomendaElegivel.fromJson)
          .toList(),
    );
  }
}

class ConfirmarRetiradaPassaporteRequest {
  ConfirmarRetiradaPassaporteRequest({
    required this.sessaoValidacao,
    required this.idsGuardaEncomenda,
    required this.tipoRetirante,
    required this.nomeRetirante,
    this.documentoRetirante,
  });

  final String sessaoValidacao;
  final List<int> idsGuardaEncomenda;
  final int tipoRetirante;
  final String nomeRetirante;
  final String? documentoRetirante;

  Map<String, dynamic> toJson() => {
        'sessaoValidacao': sessaoValidacao,
        'idsGuardaEncomenda': idsGuardaEncomenda,
        'tipoRetirante': tipoRetirante,
        if (nomeRetirante.isNotEmpty) 'nomeRetirante': nomeRetirante,
        if (documentoRetirante != null && documentoRetirante!.isNotEmpty)
          'documentoRetirante': documentoRetirante,
      };
}

class ConfirmarRetiradaPassaporteResponse {
  const ConfirmarRetiradaPassaporteResponse({required this.idsRetiradas});

  final List<int> idsRetiradas;

  factory ConfirmarRetiradaPassaporteResponse.fromJson(
    Map<String, dynamic> json,
  ) {
    final raw = json['idsGuardaEncomendaRetiradas'] as List<dynamic>? ?? const [];
    return ConfirmarRetiradaPassaporteResponse(
      idsRetiradas: raw.map((e) => (e as num).toInt()).toList(),
    );
  }
}