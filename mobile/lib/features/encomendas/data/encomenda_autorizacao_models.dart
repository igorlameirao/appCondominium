import 'data_validade_autorizacao.dart';

abstract final class TipoAutorizacaoRetiradaCodigos {
  static const int pontual = 0;
  static const int permanente = 1;
}

abstract final class SituacaoAutorizacaoRetiradaCodigos {
  static const int ativa = 0;
  static const int revogada = 1;
  static const int usada = 2;
}

class EncomendaAutorizacaoRetirada {
  const EncomendaAutorizacaoRetirada({
    required this.idAutorizacaoRetirada,
    this.tipoAutorizacao,
    this.idGuardaEncomenda,
    this.idVinculoConcedente,
    this.idPessoaTerceiro,
    this.nomeTerceiro,
    this.situacao,
    this.dataCriacao,
    this.idPessoaCriador,
    this.dataValidade,
    this.dataRevogacao,
  });

  final int idAutorizacaoRetirada;
  final int? tipoAutorizacao;
  final int? idGuardaEncomenda;
  final int? idVinculoConcedente;
  final int? idPessoaTerceiro;
  final String? nomeTerceiro;
  final int? situacao;
  final DateTime? dataCriacao;
  final int? idPessoaCriador;
  final DateTime? dataValidade;
  final DateTime? dataRevogacao;

  bool get isPontual => tipoAutorizacao == TipoAutorizacaoRetiradaCodigos.pontual;

  bool get isPermanente =>
      tipoAutorizacao == TipoAutorizacaoRetiradaCodigos.permanente;

  /// Permanentes sem [idPessoaTerceiro] não são utilizáveis (regra definitiva).
  bool get permanenteOperacional =>
      !isPermanente || (idPessoaTerceiro != null && idPessoaTerceiro! > 0);

  bool estaVigenteAgora(DateTime agoraUtc) {
    if (situacao != SituacaoAutorizacaoRetiradaCodigos.ativa) return false;
    final val = dataValidade;
    if (val != null && !agoraUtc.isBefore(val.toUtc())) return false;
    return true;
  }

  bool foiEncerrada(DateTime agoraUtc) => !estaVigenteAgora(agoraUtc);

  factory EncomendaAutorizacaoRetirada.fromJson(Map<String, dynamic> json) {
    DateTime? parseDate(dynamic value) {
      if (value == null) return null;
      return DateTime.tryParse(value.toString());
    }

    return EncomendaAutorizacaoRetirada(
      idAutorizacaoRetirada: (json['idAutorizacaoRetirada'] as num).toInt(),
      tipoAutorizacao: (json['tipoAutorizacao'] as num?)?.toInt(),
      idGuardaEncomenda: (json['idGuardaEncomenda'] as num?)?.toInt(),
      idVinculoConcedente: (json['idVinculoConcedente'] as num?)?.toInt(),
      idPessoaTerceiro: (json['idPessoaTerceiro'] as num?)?.toInt(),
      nomeTerceiro: json['nomeTerceiro'] as String?,
      situacao: (json['situacao'] as num?)?.toInt(),
      dataCriacao: parseDate(json['dataCriacao']),
      idPessoaCriador: (json['idPessoaCriador'] as num?)?.toInt(),
      dataValidade: parseDate(json['dataValidade']),
      dataRevogacao: parseDate(json['dataRevogacao']),
    );
  }
}

class CriarAutorizacaoRetiradaRequest {
  const CriarAutorizacaoRetiradaRequest({
    required this.tipoAutorizacao,
    required this.idVinculoConcedente,
    this.nomeTerceiro = '',
    this.idPessoaTerceiro,
    this.idGuardaEncomenda,
    this.dataValidade,
  });

  final int tipoAutorizacao;
  final int idVinculoConcedente;
  final String nomeTerceiro;
  final int? idPessoaTerceiro;
  final int? idGuardaEncomenda;
  final DateTime? dataValidade;

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'tipoAutorizacao': tipoAutorizacao,
      'idVinculoConcedente': idVinculoConcedente,
      if (nomeTerceiro.isNotEmpty) 'nomeTerceiro': nomeTerceiro,
      if (idPessoaTerceiro != null) 'idPessoaTerceiro': idPessoaTerceiro,
      if (idGuardaEncomenda != null) 'idGuardaEncomenda': idGuardaEncomenda,
      if (dataValidade != null)
        'dataValidade': dataValidadeTerminoParaApi(dataValidade),
    };
  }
}

class PessoaAutorizacaoRetiradaLookup {
  const PessoaAutorizacaoRetiradaLookup({
    required this.idPessoa,
    required this.nome,
    this.identificacaoSecundaria,
  });

  final int idPessoa;
  final String nome;
  final String? identificacaoSecundaria;

  factory PessoaAutorizacaoRetiradaLookup.fromJson(Map<String, dynamic> json) {
    return PessoaAutorizacaoRetiradaLookup(
      idPessoa: (json['idPessoa'] as num).toInt(),
      nome: (json['nome'] as String?) ?? '',
      identificacaoSecundaria: json['identificacaoSecundaria'] as String?,
    );
  }
}

class CriarAutorizacoesPontuaisRetiradaRequest {
  const CriarAutorizacoesPontuaisRetiradaRequest({
    required this.idVinculoConcedente,
    required this.nomeTerceiro,
    required this.idsGuardaEncomenda,
  });

  final int idVinculoConcedente;
  final String nomeTerceiro;
  final List<int> idsGuardaEncomenda;

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'idVinculoConcedente': idVinculoConcedente,
      'nomeTerceiro': nomeTerceiro,
      'idsGuardaEncomenda': idsGuardaEncomenda,
    };
  }
}