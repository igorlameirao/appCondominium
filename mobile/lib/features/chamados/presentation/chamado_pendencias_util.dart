import '../data/chamado_codigos.dart';
import '../data/chamado_models.dart';

/// Pendência efetiva (ação do morador), distinta de notificação não lida no sino.
bool chamadoEhPendenciaEfetiva(ChamadoResumo item) {
  final situacao = item.situacao;
  final finalizado = situacao == ChamadoCodigos.situacaoFinalizado;
  final cancelado = situacao == ChamadoCodigos.situacaoCancelado;
  if (finalizado || cancelado) return false;

  if (item.reaberturaPendente && item.ehAutor) return true;

  if (item.ehAutor) return true;

  if (item.seguindo) return true;

  return false;
}