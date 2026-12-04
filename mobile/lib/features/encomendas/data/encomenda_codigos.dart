/// Constantes alinhadas a `encomenda.constants.ts` e domínio .NET.
abstract final class EncomendaCodigos {
  static const int situacaoPendente = 0;
  static const int situacaoRetirado = 1;

  static const int tipoRetiranteDestinatario = 0;
  static const int tipoRetiranteTerceiro = 1;

  static const int metodoValidacaoPresencial = 0;
  static const int metodoValidacaoQr = 1;

  static const int tipoAutorizacaoPontual = 0;
  static const int tipoAutorizacaoPermanente = 1;

  static const int tipoAutorizacaoVigentePontual = 1;
  static const int tipoAutorizacaoVigentePassaporte = 2;
  static const int tipoAutorizacaoVigentePermanente = 3;

  static const int localTipoArmazenamento = 0;
}

String rotuloSituacaoEncomenda(int? situacao) {
  if (situacao == EncomendaCodigos.situacaoRetirado) return 'Retirado';
  if (situacao == EncomendaCodigos.situacaoPendente) return 'Pendente';
  return '—';
}

String rotuloTipoRetirante(int? tipo) {
  if (tipo == EncomendaCodigos.tipoRetiranteDestinatario) return 'Destinatário';
  if (tipo == EncomendaCodigos.tipoRetiranteTerceiro) return 'Terceiro';
  return '—';
}

String rotuloMetodoValidacao(int? metodo) {
  if (metodo == EncomendaCodigos.metodoValidacaoPresencial) {
    return 'Presencial sem QR';
  }
  if (metodo == EncomendaCodigos.metodoValidacaoQr) return 'QR Code';
  return '—';
}

String rotuloTipoAutorizacaoVigente(int tipo) {
  switch (tipo) {
    case EncomendaCodigos.tipoAutorizacaoVigentePontual:
      return 'Autorização pontual';
    case EncomendaCodigos.tipoAutorizacaoVigentePassaporte:
      return 'Passaporte Digital';
    case EncomendaCodigos.tipoAutorizacaoVigentePermanente:
      return 'Autorização permanente';
    default:
      return 'Autorização';
  }
}

String rotuloTipoEventoEncomenda(String? tipo) {
  const map = <String, String>{
    'RECEBIMENTO': 'Recebimento',
    'RETIRADA': 'Retirada',
    'AUTORIZACAO_CRIADA': 'Autorização criada',
    'AUTORIZACAO_REVOGADA': 'Autorização revogada',
    'AUTORIZACAO_CONSUMIDA': 'Autorização utilizada',
    'AUTORIZACAO_ALTERADA': 'Autorização alterada',
    'PASSAPORTE_EMITIDO': 'Passaporte emitido',
    'PASSAPORTE_REEMITIDO': 'Passaporte reemitido',
    'PASSAPORTE_CANCELADO': 'Passaporte cancelado',
    'PASSAPORTE_VALIDACAO_OK': 'Passaporte validado',
    'PASSAPORTE_VALIDACAO_FALHA': 'Falha na validação do passaporte',
    'PASSAPORTE_SESSAO_CRIADA': 'Sessão de passaporte criada',
    'PASSAPORTE_CONFIRMACAO_RETIRADA': 'Confirmação de retirada (passaporte)',
  };
  if (tipo == null || tipo.isEmpty) return '—';
  return map[tipo] ?? tipo;
}