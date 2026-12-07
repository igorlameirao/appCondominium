/// Mantém a mesma [Idempotency-Key] entre tentativas até sucesso, para reaproveitar abertura já gravada.
class ChamadoAberturaIdempotency {
  String? _chavePendente;

  String obterOuCriar() {
    _chavePendente ??= DateTime.now().microsecondsSinceEpoch.toString();
    return _chavePendente!;
  }

  void concluirComSucesso() => _chavePendente = null;

  void descartar() => _chavePendente = null;
}