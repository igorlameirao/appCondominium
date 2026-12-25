class VeiculoMoradorResumo {
  VeiculoMoradorResumo({
    required this.idVeiculo,
    required this.placa,
    this.unidadeRotulo,
    required this.modeloNome,
    required this.ativo,
    required this.presente,
  });

  final int idVeiculo;
  final String placa;
  final String? unidadeRotulo;
  final String modeloNome;
  final bool ativo;
  final bool presente;

  factory VeiculoMoradorResumo.fromJson(Map<String, dynamic> json) =>
      VeiculoMoradorResumo(
        idVeiculo: (json['idVeiculo'] as num).toInt(),
        placa: json['placa'] as String? ?? '',
        unidadeRotulo: json['unidadeRotulo'] as String?,
        modeloNome: json['modeloNome'] as String? ?? '',
        ativo: json['ativo'] as bool? ?? true,
        presente: json['presente'] as bool? ?? false,
      );
}

class VagaMoradorResumo {
  VagaMoradorResumo({
    required this.idVaga,
    required this.codigoVaga,
    required this.status,
  });

  final int idVaga;
  final String codigoVaga;
  final int status;

  factory VagaMoradorResumo.fromJson(Map<String, dynamic> json) =>
      VagaMoradorResumo(
        idVaga: (json['idVaga'] as num).toInt(),
        codigoVaga: json['codigoVaga'] as String? ?? '',
        status: (json['status'] as num?)?.toInt() ?? 1,
      );
}

class VeiculoHistoricoResumo {
  VeiculoHistoricoResumo({
    required this.idVeiculoMovimentacao,
    required this.placa,
    this.unidadeRotulo,
    this.dataHoraEntrada,
    required this.dataHoraSaida,
    required this.finalidadeEntrada,
    required this.saidaAvulsa,
    required this.podeCancelarSaida,
  });

  final int idVeiculoMovimentacao;
  final String placa;
  final String? unidadeRotulo;
  final DateTime? dataHoraEntrada;
  final DateTime dataHoraSaida;
  final int finalidadeEntrada;
  final bool saidaAvulsa;
  final bool podeCancelarSaida;

  factory VeiculoHistoricoResumo.fromJson(Map<String, dynamic> json) {
    DateTime? parse(String? s) =>
        s == null || s.isEmpty ? null : DateTime.tryParse(s);
    return VeiculoHistoricoResumo(
      idVeiculoMovimentacao: (json['idVeiculoMovimentacao'] as num).toInt(),
      placa: json['placa'] as String? ?? '',
      unidadeRotulo: json['unidadeRotulo'] as String?,
      dataHoraEntrada: parse(json['dataHoraEntrada'] as String?),
      dataHoraSaida: DateTime.parse(
        json['dataHoraSaida'] as String? ??
            DateTime.now().toIso8601String(),
      ),
      finalidadeEntrada: (json['finalidadeEntrada'] as num?)?.toInt() ?? 0,
      saidaAvulsa: json['saidaAvulsa'] as bool? ?? false,
      podeCancelarSaida: json['podeCancelarSaida'] as bool? ?? false,
    );
  }
}

class VeiculoPainelPortaria {
  VeiculoPainelPortaria({
    required this.presentesTotal,
    this.capacidadeGeral,
    required this.modoControleLimiteVagas,
  });

  final int presentesTotal;
  final int? capacidadeGeral;
  final int modoControleLimiteVagas;

  factory VeiculoPainelPortaria.fromJson(Map<String, dynamic> json) =>
      VeiculoPainelPortaria(
        presentesTotal: (json['presentesTotal'] as num?)?.toInt() ?? 0,
        capacidadeGeral: (json['capacidadeGeral'] as num?)?.toInt(),
        modoControleLimiteVagas:
            (json['modoControleLimiteVagas'] as num?)?.toInt() ?? 0,
      );
}

class PresentePortaria {
  PresentePortaria({
    required this.idVeiculoMovimentacao,
    required this.placa,
    required this.dataHoraEntrada,
    this.unidadeRotulo,
    this.finalidadeEntrada,
  });

  final int idVeiculoMovimentacao;
  final String placa;
  final DateTime dataHoraEntrada;
  final String? unidadeRotulo;
  final int? finalidadeEntrada;

  factory PresentePortaria.fromJson(Map<String, dynamic> json) =>
      PresentePortaria(
        idVeiculoMovimentacao: (json['idVeiculoMovimentacao'] as num).toInt(),
        placa: json['placa'] as String? ?? '',
        dataHoraEntrada:
            DateTime.parse(json['dataHoraEntrada'] as String? ?? DateTime.now().toIso8601String()),
        unidadeRotulo: json['unidadeRotulo'] as String?,
        finalidadeEntrada: (json['finalidadeEntrada'] as num?)?.toInt(),
      );
}

class VeiculoDetalheOperacional {
  VeiculoDetalheOperacional({
    required this.idVeiculo,
    required this.placa,
    required this.presente,
    required this.ativo,
    this.idUnidade,
    this.idMovimentacaoAberta,
    this.unidadeRotulo,
    this.modeloNome = '',
    this.fabricanteNome = '',
    this.descricaoModelo = '',
    this.tipoNome = '',
    this.cor = 0,
    this.dataHoraEntrada,
  });

  final int idVeiculo;
  final String placa;
  final bool presente;
  final bool ativo;
  final int? idUnidade;
  final int? idMovimentacaoAberta;
  final String? unidadeRotulo;
  final String modeloNome;
  final String fabricanteNome;
  final String descricaoModelo;
  final String tipoNome;
  final int cor;
  final DateTime? dataHoraEntrada;

  String get rotuloModelo {
    final desc = descricaoModelo.trim();
    if (desc.isNotEmpty) return desc;
    final fab = fabricanteNome.trim();
    final mod = modeloNome.trim();
    if (fab.isNotEmpty && mod.isNotEmpty) return '$fab $mod';
    if (mod.isNotEmpty) return mod;
    return fab;
  }

  factory VeiculoDetalheOperacional.fromJson(Map<String, dynamic> json) {
    DateTime? parseEntrada(String? s) =>
        s == null || s.isEmpty ? null : DateTime.tryParse(s);
    return VeiculoDetalheOperacional(
      idVeiculo: (json['idVeiculo'] as num).toInt(),
      placa: json['placa'] as String? ?? '',
      presente: json['presente'] as bool? ?? false,
      ativo: json['ativo'] as bool? ?? true,
      idUnidade: (json['idUnidade'] as num?)?.toInt(),
      idMovimentacaoAberta:
          (json['idMovimentacaoAberta'] as num?)?.toInt(),
      unidadeRotulo: json['unidadeRotulo'] as String?,
      modeloNome: json['modeloNome'] as String? ?? '',
      fabricanteNome: json['fabricanteNome'] as String? ?? '',
      descricaoModelo: json['descricaoModelo'] as String? ?? '',
      tipoNome: json['tipoNome'] as String? ?? '',
      cor: (json['cor'] as num?)?.toInt() ?? 0,
      dataHoraEntrada: parseEntrada(json['dataHoraEntrada'] as String?),
    );
  }
}

class VeiculoAcessoPesquisaResult {
  VeiculoAcessoPesquisaResult({
    required this.codigo,
    required this.mensagem,
    required this.exigeCadastro,
    required this.exigeConfirmacao,
    this.veiculo,
  });

  final String codigo;
  final String mensagem;
  final bool exigeCadastro;
  final bool exigeConfirmacao;
  final VeiculoDetalheOperacional? veiculo;

  factory VeiculoAcessoPesquisaResult.fromJson(Map<String, dynamic> json) {
    final v = json['veiculo'];
    return VeiculoAcessoPesquisaResult(
      codigo: json['codigo'] as String? ?? '',
      mensagem: json['mensagem'] as String? ?? '',
      exigeCadastro: json['exigeCadastro'] as bool? ?? false,
      exigeConfirmacao: json['exigeConfirmacao'] as bool? ?? false,
      veiculo: v is Map<String, dynamic>
          ? VeiculoDetalheOperacional.fromJson(v)
          : null,
    );
  }
}

class VeiculoEntradaPayload {
  VeiculoEntradaPayload({
    required this.idVeiculo,
    required this.finalidadeEntrada,
    this.idUnidade,
    this.confirmarAlertaUnidade = false,
    this.confirmarAlertaCapacidade = false,
    this.confirmarLiberacaoExcepcional = false,
  });

  final int idVeiculo;
  final int finalidadeEntrada;
  final int? idUnidade;
  final bool confirmarAlertaUnidade;
  final bool confirmarAlertaCapacidade;
  final bool confirmarLiberacaoExcepcional;

  Map<String, dynamic> toJson() => {
        'idVeiculo': idVeiculo,
        'finalidadeEntrada': finalidadeEntrada,
        if (idUnidade != null) 'idUnidade': idUnidade,
        'confirmarAlertaUnidade': confirmarAlertaUnidade,
        'confirmarAlertaCapacidade': confirmarAlertaCapacidade,
        'confirmarLiberacaoExcepcional': confirmarLiberacaoExcepcional,
      };
}