/// Validade permanente: dia escolhido = último dia civil (fim 23:59:59.999 UTC nesse dia).
/// Sem fuso por condomínio: data civil enviada como YYYY-MM-DD; ver [EncomendaAutorizacaoValidade] na API.
DateTime fimDoDiaCivilUtc(DateTime anoMesDia) {
  return DateTime.utc(
    anoMesDia.year,
    anoMesDia.month,
    anoMesDia.day,
    23,
    59,
    59,
    999,
  );
}

String? dataValidadeTerminoParaApi(DateTime? fimDiaUtc) {
  if (fimDiaUtc == null) return null;
  final d = fimDiaUtc.toUtc();
  final m = d.month.toString().padLeft(2, '0');
  final day = d.day.toString().padLeft(2, '0');
  return '${d.year}-$m-$day';
}

bool dataTerminoCivilNoPassado(DateTime anoMesDia) {
  final hoje = DateTime.now();
  final inicioHoje = DateTime(hoje.year, hoje.month, hoje.day);
  final termino = DateTime(anoMesDia.year, anoMesDia.month, anoMesDia.day);
  return termino.isBefore(inicioHoje);
}

String formatarDataTerminoAutorizacao(DateTime? dt) {
  if (dt == null) return '—';
  final local = dt.toLocal();
  return '${local.day.toString().padLeft(2, '0')}/'
      '${local.month.toString().padLeft(2, '0')}/'
      '${local.year}';
}