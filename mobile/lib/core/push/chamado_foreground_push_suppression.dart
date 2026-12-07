/// Evita banner de push em primeiro plano logo após ação local no detalhe do chamado.
class ChamadoForegroundPushSuppression {
  final Map<int, DateTime> _atePorChamado = {};

  void registrarAcaoPropria(int idChamado) {
    _atePorChamado[idChamado] = DateTime.now().add(const Duration(seconds: 15));
  }

  bool deveSuprimir(int idChamado) {
    final ate = _atePorChamado[idChamado];
    if (ate == null) return false;
    if (DateTime.now().isAfter(ate)) {
      _atePorChamado.remove(idChamado);
      return false;
    }
    return true;
  }
}