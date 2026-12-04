import '../data/encomenda_models.dart';

/// Ordena encomendas pendentes da mais recente à mais antiga (data/hora de recebimento).
int compararEncomendasPorEntradaDesc(
  GuardaEncomendaResumo a,
  GuardaEncomendaResumo b,
) {
  final da = a.dataHoraEntrada;
  final db = b.dataHoraEntrada;
  if (da == null && db == null) {
    return b.idGuardaEncomenda.compareTo(a.idGuardaEncomenda);
  }
  if (da == null) return 1;
  if (db == null) return -1;
  final cmp = db.compareTo(da);
  if (cmp != 0) return cmp;
  return b.idGuardaEncomenda.compareTo(a.idGuardaEncomenda);
}

List<GuardaEncomendaResumo> filtrarOrdenarPendentesMorador(
  List<GuardaEncomendaResumo> lista,
) {
  final pendentes = lista
      .where((e) => SituacaoEncomendaCodigos.ehPendente(e.situacao))
      .toList(growable: false);
  final ordenada = [...pendentes]..sort(compararEncomendasPorEntradaDesc);
  return ordenada;
}