/// Situações alinhadas a `AppCondominium.Domain.Encomendas.SituacaoEncomendaCodigos` (Fase 5).
abstract final class SituacaoEncomendaCodigos {
  static const int pendente = 0;
  static const int retirado = 1;

  /// Domínio atual: apenas pendente e retirado; não há código de cancelamento.
  static bool ehPendente(int? situacao) => situacao == pendente;

  static bool ehRetirado(int? situacao) => situacao == retirado;

  static bool ehCancelada(int? situacao) => false;
}

class EncomendaAutorizacaoVigenteResumo {
  const EncomendaAutorizacaoVigenteResumo({
    required this.idReferencia,
    required this.tipo,
    required this.nomeAutorizado,
  });

  final int idReferencia;
  final int tipo;
  final String nomeAutorizado;

  factory EncomendaAutorizacaoVigenteResumo.fromJson(Map<String, dynamic> json) {
    return EncomendaAutorizacaoVigenteResumo(
      idReferencia: (json['idReferencia'] as num).toInt(),
      tipo: (json['tipo'] as num).toInt(),
      nomeAutorizado: json['nomeAutorizado'] as String? ?? '',
    );
  }
}

class GuardaEncomendaResumo {
  const GuardaEncomendaResumo({
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
    this.situacao,
    this.idUnidade,
    this.idVinculoDestinatario,
    this.dataHoraEntrada,
    this.dataHoraRetirada,
    this.transportadora,
    this.codigoRastreio,
    this.idLocal,
    this.rotuloLocalArmazenamento,
    this.possuiPassaporteDigitalAtivo = false,
    this.idPassaporteRetiradaAtivo,
    this.autorizacoesVigentes = const [],
  });

  final int idGuardaEncomenda;
  final String? codigoEncomenda;
  final int? situacao;
  final int? idUnidade;
  final int? idVinculoDestinatario;
  final DateTime? dataHoraEntrada;
  final DateTime? dataHoraRetirada;
  final String? transportadora;
  final String? codigoRastreio;
  final int? idLocal;
  final String? rotuloLocalArmazenamento;
  final bool possuiPassaporteDigitalAtivo;
  final int? idPassaporteRetiradaAtivo;
  final List<EncomendaAutorizacaoVigenteResumo> autorizacoesVigentes;

  factory GuardaEncomendaResumo.fromDetalhe(GuardaEncomendaDetalhe detalhe) {
    return GuardaEncomendaResumo(
      idGuardaEncomenda: detalhe.idGuardaEncomenda,
      codigoEncomenda: detalhe.codigoEncomenda,
      situacao: detalhe.situacao,
      idUnidade: detalhe.idUnidade,
      idVinculoDestinatario: detalhe.idVinculoDestinatario,
      dataHoraEntrada: detalhe.dataHoraEntrada,
      dataHoraRetirada: detalhe.dataHoraRetirada,
      transportadora: detalhe.transportadora,
      codigoRastreio: detalhe.codigoRastreio,
    );
  }

  factory GuardaEncomendaResumo.fromJson(Map<String, dynamic> json) {
    DateTime? parseDate(dynamic value) {
      if (value == null) return null;
      return DateTime.tryParse(value.toString());
    }

    final vigRaw = json['autorizacoesVigentes'] as List<dynamic>? ?? const [];
    return GuardaEncomendaResumo(
      idGuardaEncomenda: (json['idGuardaEncomenda'] as num).toInt(),
      codigoEncomenda: json['codigoEncomenda'] as String?,
      situacao: (json['situacao'] as num?)?.toInt(),
      idUnidade: (json['idUnidade'] as num?)?.toInt(),
      idVinculoDestinatario: (json['idVinculoDestinatario'] as num?)?.toInt(),
      dataHoraEntrada: parseDate(json['dataHoraEntrada']),
      dataHoraRetirada: parseDate(json['dataHoraRetirada']),
      transportadora: json['transportadora'] as String?,
      codigoRastreio: json['codigoRastreio'] as String?,
      idLocal: (json['idLocal'] as num?)?.toInt(),
      rotuloLocalArmazenamento: json['rotuloLocalArmazenamento'] as String?,
      possuiPassaporteDigitalAtivo:
          json['possuiPassaporteDigitalAtivo'] as bool? ?? false,
      idPassaporteRetiradaAtivo:
          (json['idPassaporteRetiradaAtivo'] as num?)?.toInt(),
      autorizacoesVigentes: vigRaw
          .whereType<Map<String, dynamic>>()
          .map(EncomendaAutorizacaoVigenteResumo.fromJson)
          .toList(),
    );
  }
}

class GuardaEncomendaDetalhe {
  const GuardaEncomendaDetalhe({
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
    this.situacao,
    this.idUnidade,
    this.idVinculoDestinatario,
    this.idAutorizacaoRetirada,
    this.dataHoraEntrada,
    this.dataHoraRetirada,
    this.transportadora,
    this.codigoRastreio,
    this.idLocal,
    this.rotuloLocalArmazenamento,
    this.chaveFotoEncomenda,
    this.tipoRetirante,
    this.nomeRetirante,
    this.documentoRetirante,
    this.metodoValidacao,
    this.possuiPassaporteDigitalAtivo = false,
    this.autorizacoesVigentes = const [],
  });

  final int idGuardaEncomenda;
  final String? codigoEncomenda;
  final int? situacao;
  final int? idUnidade;
  final int? idVinculoDestinatario;
  final int? idAutorizacaoRetirada;
  final DateTime? dataHoraEntrada;
  final DateTime? dataHoraRetirada;
  final String? transportadora;
  final String? codigoRastreio;
  final int? idLocal;
  final String? rotuloLocalArmazenamento;
  final String? chaveFotoEncomenda;
  final int? tipoRetirante;
  final String? nomeRetirante;
  final String? documentoRetirante;
  final int? metodoValidacao;
  final bool possuiPassaporteDigitalAtivo;
  final List<EncomendaAutorizacaoVigenteResumo> autorizacoesVigentes;

  bool get temFotografia => chaveFotoEncomenda?.trim().isNotEmpty == true;

  factory GuardaEncomendaDetalhe.fromJson(Map<String, dynamic> json) {
    DateTime? parseDate(dynamic value) {
      if (value == null) return null;
      return DateTime.tryParse(value.toString());
    }

    final vigRaw = json['autorizacoesVigentes'] as List<dynamic>? ?? const [];
    return GuardaEncomendaDetalhe(
      idGuardaEncomenda: (json['idGuardaEncomenda'] as num).toInt(),
      codigoEncomenda: json['codigoEncomenda'] as String?,
      situacao: (json['situacao'] as num?)?.toInt(),
      idUnidade: (json['idUnidade'] as num?)?.toInt(),
      idVinculoDestinatario: (json['idVinculoDestinatario'] as num?)?.toInt(),
      idAutorizacaoRetirada: (json['idAutorizacaoRetirada'] as num?)?.toInt(),
      dataHoraEntrada: parseDate(json['dataHoraEntrada']),
      dataHoraRetirada: parseDate(json['dataHoraRetirada']),
      transportadora: json['transportadora'] as String?,
      codigoRastreio: json['codigoRastreio'] as String?,
      idLocal: (json['idLocal'] as num?)?.toInt(),
      rotuloLocalArmazenamento: json['rotuloLocalArmazenamento'] as String?,
      chaveFotoEncomenda: json['chaveFotoEncomenda'] as String?,
      tipoRetirante: (json['tipoRetirante'] as num?)?.toInt(),
      nomeRetirante: json['nomeRetirante'] as String?,
      documentoRetirante: json['documentoRetirante'] as String?,
      metodoValidacao: (json['metodoValidacao'] as num?)?.toInt(),
      possuiPassaporteDigitalAtivo:
          json['possuiPassaporteDigitalAtivo'] as bool? ?? false,
      autorizacoesVigentes: vigRaw
          .whereType<Map<String, dynamic>>()
          .map(EncomendaAutorizacaoVigenteResumo.fromJson)
          .toList(),
    );
  }
}

class MoradorEncomendaContagens {
  const MoradorEncomendaContagens({
    required this.pendentes,
    required this.retiradas,
  });

  final int pendentes;
  final int retiradas;

  factory MoradorEncomendaContagens.fromJson(Map<String, dynamic> json) {
    return MoradorEncomendaContagens(
      pendentes: (json['pendentes'] as num?)?.toInt() ?? 0,
      retiradas: (json['retiradas'] as num?)?.toInt() ?? 0,
    );
  }

  EncomendaResumoContagens paraResumoCard() => EncomendaResumoContagens(
        pendentes: pendentes,
        retiradas: retiradas,
        canceladas: 0,
      );
}

/// Espelha contratos de listagem; usado nos providers de contagens.
class EncomendaResumoContagens {
  const EncomendaResumoContagens({
    required this.pendentes,
    required this.retiradas,
    required this.canceladas,
  });

  final int pendentes;
  final int retiradas;
  final int canceladas;
}

class MoradorEncomendaListaPaginada {
  const MoradorEncomendaListaPaginada({
    required this.itens,
    required this.totalCount,
    required this.page,
    required this.pageSize,
  });

  final List<GuardaEncomendaResumo> itens;
  final int totalCount;
  final int page;
  final int pageSize;

  static const MoradorEncomendaListaPaginada vazio = MoradorEncomendaListaPaginada(
    itens: [],
    totalCount: 0,
    page: 1,
    pageSize: 20,
  );

  int get totalPages =>
      pageSize > 0 ? (totalCount / pageSize).ceil() : 0;

  bool get hasPreviousPage => page > 1;

  bool get hasNextPage => page < totalPages;

  factory MoradorEncomendaListaPaginada.fromJson(Map<String, dynamic> json) {
    final raw = json['items'] as List<dynamic>? ?? const [];
    return MoradorEncomendaListaPaginada(
      itens: raw
          .whereType<Map<String, dynamic>>()
          .map(GuardaEncomendaResumo.fromJson)
          .toList(),
      totalCount: (json['totalCount'] as num?)?.toInt() ?? 0,
      page: (json['page'] as num?)?.toInt() ?? 1,
      pageSize: (json['pageSize'] as num?)?.toInt() ?? 20,
    );
  }
}