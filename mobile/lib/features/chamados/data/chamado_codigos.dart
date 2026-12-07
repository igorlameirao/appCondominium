/// Constantes alinhadas a `ChamadoCodigos.cs` (.NET).
abstract final class ChamadoCodigos {
  static const int visibilidadePrivado = 0;
  static const int visibilidadePublicoBloco = 1;
  static const int visibilidadePublicoCondominio = 2;

  static const int situacaoAberto = 0;
  static const int situacaoRecebido = 1;
  static const int situacaoEmAtendimento = 2;
  static const int situacaoFinalizado = 3;
  static const int situacaoCancelado = 4;
}

const _rotulosHistorico = <String, String>{
  'ABERTURA': 'Abertura',
  'RECEBIMENTO_CONFIRMADO': 'Recebimento confirmado',
  'ATUALIZACAO_ADMIN': 'Atualização da administração',
  'COMPLEMENTO_AUTOR': 'Complemento do autor',
  'SITUACAO_ALTERADA': 'Situação alterada',
  'VISIBILIDADE_ALTERADA': 'Visibilidade alterada',
  'FINALIZACAO': 'Finalização',
  'CANCELAMENTO': 'Cancelamento',
  'REABERTURA_SOLICITADA': 'Reabertura solicitada',
  'REABERTURA_APROVADA': 'Reabertura aprovada',
  'REABERTURA_REJEITADA': 'Reabertura rejeitada',
};

String rotuloSituacaoChamado(int? situacao) {
  switch (situacao) {
    case ChamadoCodigos.situacaoAberto:
      return 'Aberto';
    case ChamadoCodigos.situacaoRecebido:
      return 'Recebido';
    case ChamadoCodigos.situacaoEmAtendimento:
      return 'Em atendimento';
    case ChamadoCodigos.situacaoFinalizado:
      return 'Finalizado';
    case ChamadoCodigos.situacaoCancelado:
      return 'Cancelado';
    default:
      return '—';
  }
}

String rotuloVisibilidadeChamado(int? visibilidade) {
  switch (visibilidade) {
    case ChamadoCodigos.visibilidadePrivado:
      return 'Privado';
    case ChamadoCodigos.visibilidadePublicoBloco:
      return 'Público no bloco';
    case ChamadoCodigos.visibilidadePublicoCondominio:
      return 'Público no condomínio';
    default:
      return '—';
  }
}

String rotuloTipoHistoricoChamado(String? tipo) {
  if (tipo == null || tipo.isEmpty) return '—';
  return _rotulosHistorico[tipo] ?? tipo;
}

bool codigoPushEhChamado(String? codigoTipo) {
  if (codigoTipo == null || codigoTipo.isEmpty) return false;
  return codigoTipo.startsWith('CHAMADO_');
}