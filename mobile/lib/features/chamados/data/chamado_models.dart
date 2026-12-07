import '../../../core/datetime/api_instant_parse.dart';
import 'chamado_codigos.dart';

int _intFromJson(dynamic v) => (v as num).toInt();

DateTime? _dateFromJson(dynamic v) => parseInstanteApiUtc(v);

class ChamadoVinculoOpcao {
  const ChamadoVinculoOpcao({
    required this.idVinculo,
    required this.idPessoa,
    this.rotulo,
  });

  final int idVinculo;
  final int idPessoa;
  final String? rotulo;

  factory ChamadoVinculoOpcao.fromJson(Map<String, dynamic> json) {
    final idVinculo = (json['idVinculo'] as num).toInt();
    final idPessoa = (json['idPessoa'] as num?)?.toInt() ?? 0;
    final nome = (json['nome'] as String?)?.trim() ?? '';
    final secundaria = (json['linhaSecundaria'] as String?)?.trim() ?? '';
    final rotulo = nome.isNotEmpty
        ? (secundaria.isNotEmpty ? '$nome\n$secundaria' : nome)
        : (json['rotulo'] as String?);
    return ChamadoVinculoOpcao(
      idVinculo: idVinculo,
      idPessoa: idPessoa,
      rotulo: rotulo,
    );
  }
}

class CategoriaChamadoItem {
  const CategoriaChamadoItem({
    required this.idCategoriaChamado,
    required this.nome,
    this.ordem = 0,
  });

  final int idCategoriaChamado;
  final String nome;
  final int ordem;

  factory CategoriaChamadoItem.fromJson(Map<String, dynamic> json) {
    return CategoriaChamadoItem(
      idCategoriaChamado: _intFromJson(json['idCategoriaChamado']),
      nome: json['nome'] as String? ?? '',
      ordem: (json['ordem'] as num?)?.toInt() ?? 0,
    );
  }
}

class ChamadoResumo {
  const ChamadoResumo({
    required this.idChamado,
    required this.protocolo,
    required this.assunto,
    required this.categoriaNome,
    required this.situacao,
    required this.visibilidade,
    required this.dataHoraAbertura,
    required this.dataHoraUltimaMovimentacao,
    this.reaberturaPendente = false,
    this.seguindo = false,
    this.ehAutor = false,
    this.localProblema,
  });

  final int idChamado;
  final String protocolo;
  final String assunto;
  final String categoriaNome;
  final int situacao;
  final int visibilidade;
  final DateTime dataHoraAbertura;
  final DateTime dataHoraUltimaMovimentacao;
  final bool reaberturaPendente;
  final bool seguindo;
  final bool ehAutor;
  final String? localProblema;

  factory ChamadoResumo.fromJson(Map<String, dynamic> json) {
    return ChamadoResumo(
      idChamado: _intFromJson(json['idChamado']),
      protocolo: json['protocolo'] as String? ?? '',
      assunto: json['assunto'] as String? ?? '',
      categoriaNome: json['categoriaNome'] as String? ?? '',
      situacao: (json['situacao'] as num?)?.toInt() ?? 0,
      visibilidade: (json['visibilidade'] as num?)?.toInt() ?? 0,
      dataHoraAbertura:
          _dateFromJson(json['dataHoraAbertura']) ?? DateTime.now(),
      dataHoraUltimaMovimentacao:
          _dateFromJson(json['dataHoraUltimaMovimentacao']) ?? DateTime.now(),
      reaberturaPendente: json['reaberturaPendente'] as bool? ?? false,
      seguindo: json['seguindo'] as bool? ?? false,
      ehAutor: json['ehAutor'] as bool? ?? false,
      localProblema: json['localProblema'] as String?,
    );
  }
}

class ChamadoAutor {
  const ChamadoAutor({
    required this.idPessoa,
    required this.nome,
    required this.idVinculo,
    this.unidadeExibicao,
  });

  final int idPessoa;
  final String nome;
  final int idVinculo;
  final String? unidadeExibicao;

  factory ChamadoAutor.fromJson(Map<String, dynamic> json) {
    return ChamadoAutor(
      idPessoa: _intFromJson(json['idPessoa']),
      nome: json['nome'] as String? ?? '',
      idVinculo: _intFromJson(json['idVinculo']),
      unidadeExibicao: json['unidadeExibicao'] as String?,
    );
  }
}

class ChamadoAnexo {
  const ChamadoAnexo({
    required this.idChamadoAnexo,
    required this.ordem,
  });

  final int idChamadoAnexo;
  final int ordem;

  factory ChamadoAnexo.fromJson(Map<String, dynamic> json) {
    return ChamadoAnexo(
      idChamadoAnexo: _intFromJson(json['idChamadoAnexo']),
      ordem: (json['ordem'] as num?)?.toInt() ?? 0,
    );
  }
}

class ChamadoHistoricoItem {
  const ChamadoHistoricoItem({
    required this.idChamadoHistorico,
    required this.tipoHistorico,
    required this.dataHora,
    this.conteudo,
    this.situacaoAnterior,
    this.situacaoNova,
    this.visibilidadeAnterior,
    this.visibilidadeNova,
    this.atorExibicao,
    this.atorEhAdministracao = false,
    this.anexos = const [],
  });

  final int idChamadoHistorico;
  final String tipoHistorico;
  final DateTime dataHora;
  final String? conteudo;
  final int? situacaoAnterior;
  final int? situacaoNova;
  final int? visibilidadeAnterior;
  final int? visibilidadeNova;
  final String? atorExibicao;
  final bool atorEhAdministracao;
  final List<ChamadoAnexo> anexos;

  factory ChamadoHistoricoItem.fromJson(Map<String, dynamic> json) {
    final anexosRaw = json['anexos'] as List<dynamic>? ?? const [];
    return ChamadoHistoricoItem(
      idChamadoHistorico: _intFromJson(json['idChamadoHistorico']),
      tipoHistorico: json['tipoHistorico'] as String? ?? '',
      dataHora: _dateFromJson(json['dataHora']) ?? DateTime.now(),
      conteudo: json['conteudo'] as String?,
      situacaoAnterior: (json['situacaoAnterior'] as num?)?.toInt(),
      situacaoNova: (json['situacaoNova'] as num?)?.toInt(),
      visibilidadeAnterior: (json['visibilidadeAnterior'] as num?)?.toInt(),
      visibilidadeNova: (json['visibilidadeNova'] as num?)?.toInt(),
      atorExibicao: json['atorExibicao'] as String?,
      atorEhAdministracao: json['atorEhAdministracao'] as bool? ?? false,
      anexos: anexosRaw
          .whereType<Map<String, dynamic>>()
          .map(ChamadoAnexo.fromJson)
          .toList(),
    );
  }
}

class ChamadoAcoes {
  const ChamadoAcoes({
    this.podeCancelar = false,
    this.podeComplementar = false,
    this.podeConfirmarRecebimento = false,
    this.podeAtualizarAdmin = false,
    this.podeAlterarVisibilidade = false,
    this.podeFinalizar = false,
    this.podeCancelarAdmin = false,
    this.podeSeguir = false,
    this.podeDeixarDeSeguir = false,
    this.podeSolicitarReabertura = false,
    this.podeDecidirReabertura = false,
  });

  final bool podeCancelar;
  final bool podeComplementar;
  final bool podeConfirmarRecebimento;
  final bool podeAtualizarAdmin;
  final bool podeAlterarVisibilidade;
  final bool podeFinalizar;
  final bool podeCancelarAdmin;
  final bool podeSeguir;
  final bool podeDeixarDeSeguir;
  final bool podeSolicitarReabertura;
  final bool podeDecidirReabertura;

  factory ChamadoAcoes.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ChamadoAcoes();
    return ChamadoAcoes(
      podeCancelar: json['podeCancelar'] as bool? ?? false,
      podeComplementar: json['podeComplementar'] as bool? ?? false,
      podeConfirmarRecebimento:
          json['podeConfirmarRecebimento'] as bool? ?? false,
      podeAtualizarAdmin: json['podeAtualizarAdmin'] as bool? ?? false,
      podeAlterarVisibilidade: json['podeAlterarVisibilidade'] as bool? ?? false,
      podeFinalizar: json['podeFinalizar'] as bool? ?? false,
      podeCancelarAdmin: json['podeCancelarAdmin'] as bool? ?? false,
      podeSeguir: json['podeSeguir'] as bool? ?? false,
      podeDeixarDeSeguir: json['podeDeixarDeSeguir'] as bool? ?? false,
      podeSolicitarReabertura: json['podeSolicitarReabertura'] as bool? ?? false,
      podeDecidirReabertura: json['podeDecidirReabertura'] as bool? ?? false,
    );
  }
}

class ChamadoDetalhe extends ChamadoResumo {
  const ChamadoDetalhe({
    required super.idChamado,
    required super.protocolo,
    required super.assunto,
    required super.categoriaNome,
    required super.situacao,
    required super.visibilidade,
    required super.dataHoraAbertura,
    required super.dataHoraUltimaMovimentacao,
    super.reaberturaPendente,
    super.seguindo,
    super.ehAutor,
    super.localProblema,
    required this.descricao,
    required this.idCategoriaChamado,
    this.idUnidade,
    this.idBloco,
    this.unidadeExibicao,
    this.blocoNome,
    this.abertoPelaAdministracao = false,
    this.idChamadoHistoricoReaberturaPendente,
    this.autor,
    this.historico = const [],
    this.acoes = const ChamadoAcoes(),
  });

  final String descricao;
  final int idCategoriaChamado;
  final int? idUnidade;
  final int? idBloco;
  final String? unidadeExibicao;
  final String? blocoNome;
  final bool abertoPelaAdministracao;
  final int? idChamadoHistoricoReaberturaPendente;
  final ChamadoAutor? autor;
  final List<ChamadoHistoricoItem> historico;
  final ChamadoAcoes acoes;

  factory ChamadoDetalhe.fromJson(Map<String, dynamic> json) {
    final historicoRaw = json['historico'] as List<dynamic>? ?? const [];
    return ChamadoDetalhe(
      idChamado: _intFromJson(json['idChamado']),
      protocolo: json['protocolo'] as String? ?? '',
      assunto: json['assunto'] as String? ?? '',
      categoriaNome: json['categoriaNome'] as String? ?? '',
      situacao: (json['situacao'] as num?)?.toInt() ?? 0,
      visibilidade: (json['visibilidade'] as num?)?.toInt() ?? 0,
      dataHoraAbertura:
          _dateFromJson(json['dataHoraAbertura']) ?? DateTime.now(),
      dataHoraUltimaMovimentacao:
          _dateFromJson(json['dataHoraUltimaMovimentacao']) ?? DateTime.now(),
      reaberturaPendente: json['reaberturaPendente'] as bool? ?? false,
      seguindo: json['seguindo'] as bool? ?? false,
      ehAutor: json['ehAutor'] as bool? ?? false,
      localProblema: json['localProblema'] as String?,
      descricao: json['descricao'] as String? ?? '',
      idCategoriaChamado: _intFromJson(json['idCategoriaChamado']),
      idUnidade: (json['idUnidade'] as num?)?.toInt(),
      idBloco: (json['idBloco'] as num?)?.toInt(),
      unidadeExibicao: json['unidadeExibicao'] as String?,
      blocoNome: json['blocoNome'] as String?,
      abertoPelaAdministracao:
          json['abertoPelaAdministracao'] as bool? ?? false,
      idChamadoHistoricoReaberturaPendente:
          (json['idChamadoHistoricoReaberturaPendente'] as num?)?.toInt(),
      autor: json['autor'] is Map<String, dynamic>
          ? ChamadoAutor.fromJson(json['autor'] as Map<String, dynamic>)
          : null,
      historico: historicoRaw
          .whereType<Map<String, dynamic>>()
          .map(ChamadoHistoricoItem.fromJson)
          .toList(),
      acoes: ChamadoAcoes.fromJson(json['acoes'] as Map<String, dynamic>?),
    );
  }

  bool get encerrado =>
      situacao == ChamadoCodigos.situacaoFinalizado ||
      situacao == ChamadoCodigos.situacaoCancelado;
}

class ChamadoOpcoesVisibilidade {
  const ChamadoOpcoesVisibilidade({
    this.podePrivado = true,
    this.podePublicoBloco = false,
    this.podePublicoCondominio = true,
    this.idBlocoPadrao,
  });

  final bool podePrivado;
  final bool podePublicoBloco;
  final bool podePublicoCondominio;
  final int? idBlocoPadrao;

  factory ChamadoOpcoesVisibilidade.fromJson(Map<String, dynamic> json) {
    return ChamadoOpcoesVisibilidade(
      podePrivado: json['podePrivado'] as bool? ?? true,
      podePublicoBloco: json['podePublicoBloco'] as bool? ?? false,
      podePublicoCondominio: json['podePublicoCondominio'] as bool? ?? true,
      idBlocoPadrao: (json['idBlocoPadrao'] as num?)?.toInt(),
    );
  }
}

class AbrirChamadoMoradorRequest {
  const AbrirChamadoMoradorRequest({
    required this.idCategoriaChamado,
    required this.assunto,
    required this.descricao,
    required this.localProblema,
    required this.visibilidade,
    required this.idVinculoAutor,
  });

  final int idCategoriaChamado;
  final String assunto;
  final String descricao;
  final String localProblema;
  final int visibilidade;
  final int idVinculoAutor;

  Map<String, dynamic> toJson() => {
        'idCategoriaChamado': idCategoriaChamado,
        'assunto': assunto,
        'descricao': descricao,
        'localProblema': localProblema,
        'visibilidade': visibilidade,
        'idVinculoAutor': idVinculoAutor,
      };
}

class ChamadoAberturaResult {
  const ChamadoAberturaResult({
    required this.idChamado,
    required this.protocolo,
    required this.idChamadoHistorico,
  });

  final int idChamado;
  final String protocolo;
  final int idChamadoHistorico;

  factory ChamadoAberturaResult.fromJson(Map<String, dynamic> json) {
    return ChamadoAberturaResult(
      idChamado: _intFromJson(json['idChamado']),
      protocolo: json['protocolo'] as String? ?? '',
      idChamadoHistorico: _intFromJson(json['idChamadoHistorico']),
    );
  }
}

class ChamadoFiltroAdmin {
  const ChamadoFiltroAdmin({
    this.page = 1,
    this.pageSize = 20,
    this.protocolo,
    this.assunto,
    this.idCategoriaChamado,
    this.situacao,
    this.periodoDe,
    this.periodoAte,
    this.idBloco,
    this.idUnidade,
    this.reaberturaPendente,
  });

  final int page;
  final int pageSize;
  final String? protocolo;
  final String? assunto;
  final int? idCategoriaChamado;
  final int? situacao;
  final DateTime? periodoDe;
  final DateTime? periodoAte;
  final int? idBloco;
  final int? idUnidade;
  final bool? reaberturaPendente;

  Map<String, dynamic> toQuery() {
    return {
      'page': page,
      'pageSize': pageSize,
      if (protocolo != null && protocolo!.trim().isNotEmpty)
        'protocolo': protocolo!.trim(),
      if (assunto != null && assunto!.trim().isNotEmpty) 'assunto': assunto!.trim(),
      if (idCategoriaChamado != null) 'idCategoriaChamado': idCategoriaChamado,
      if (situacao != null) 'situacao': situacao,
      if (periodoDe != null)
        'periodoDe': periodoDe!.toUtc().toIso8601String(),
      if (periodoAte != null)
        'periodoAte': periodoAte!.toUtc().toIso8601String(),
      if (idBloco != null) 'idBloco': idBloco,
      if (idUnidade != null) 'idUnidade': idUnidade,
      if (reaberturaPendente != null) 'reaberturaPendente': reaberturaPendente,
    };
  }
}