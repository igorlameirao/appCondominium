/// Mensagens de sucesso após ação efetiva (SnackBar homologado — distinto do banner push).
abstract final class ChamadoFeedbackSucesso {
  static const cancelado = 'Chamado cancelado com sucesso.';
  static const reaberturaSolicitada =
      'Solicitação de reabertura enviada com sucesso.';
  static const reaberturaAprovada = 'Reabertura aprovada com sucesso.';
  static const reaberturaRejeitada =
      'Solicitação de reabertura rejeitada com sucesso.';

  static const recebimentoConfirmado = 'Recebimento confirmado com sucesso.';
  static const atualizacaoPublicada = 'Atualização publicada com sucesso.';
  static const visibilidadeAlterada = 'Visibilidade atualizada com sucesso.';
  static const finalizado = 'Chamado finalizado com sucesso.';
  static const complementoEnviado = 'Complemento enviado com sucesso.';
  static const seguindo = 'Você está acompanhando este chamado.';
  static const deixouDeSeguir = 'Você deixou de acompanhar este chamado.';
}