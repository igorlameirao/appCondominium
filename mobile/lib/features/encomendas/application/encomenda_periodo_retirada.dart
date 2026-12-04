enum PeriodoRetiradaPreset {
  ultimos30Dias,
  ultimos90Dias,
  ultimos12Meses,
  personalizado,
}

class IntervaloPeriodoRetirada {
  const IntervaloPeriodoRetirada({
    required this.inicioUtc,
    required this.fimUtc,
    required this.rotuloInicioLocal,
    required this.rotuloFimLocal,
  });

  final DateTime inicioUtc;
  final DateTime fimUtc;
  final DateTime rotuloInicioLocal;
  final DateTime rotuloFimLocal;
}

IntervaloPeriodoRetirada calcularIntervaloRetirada({
  required PeriodoRetiradaPreset preset,
  DateTime? personalizadoInicioLocal,
  DateTime? personalizadoFimLocal,
}) {
  final hojeLocal = DateTime.now();
  final fimDiaLocal = DateTime(
    hojeLocal.year,
    hojeLocal.month,
    hojeLocal.day,
    23,
    59,
    59,
    999,
  );

  switch (preset) {
    case PeriodoRetiradaPreset.ultimos30Dias:
      final inicio = DateTime(hojeLocal.year, hojeLocal.month, hojeLocal.day)
          .subtract(const Duration(days: 29));
      return _deIntervaloLocal(inicio, fimDiaLocal);
    case PeriodoRetiradaPreset.ultimos90Dias:
      final inicio = DateTime(hojeLocal.year, hojeLocal.month, hojeLocal.day)
          .subtract(const Duration(days: 89));
      return _deIntervaloLocal(inicio, fimDiaLocal);
    case PeriodoRetiradaPreset.ultimos12Meses:
      final inicio = DateTime(hojeLocal.year - 1, hojeLocal.month, hojeLocal.day);
      return _deIntervaloLocal(inicio, fimDiaLocal);
    case PeriodoRetiradaPreset.personalizado:
      final ini = personalizadoInicioLocal;
      final fim = personalizadoFimLocal;
      if (ini == null || fim == null) {
        return calcularIntervaloRetirada(preset: PeriodoRetiradaPreset.ultimos30Dias);
      }
      final fimAjustado = DateTime(fim.year, fim.month, fim.day, 23, 59, 59, 999);
      final inicioDia = DateTime(ini.year, ini.month, ini.day);
      return _deIntervaloLocal(inicioDia, fimAjustado);
  }
}

IntervaloPeriodoRetirada intervaloDiaLocalDaRetirada(DateTime dataHoraRetirada) {
  final local = dataHoraRetirada.toLocal();
  final inicio = DateTime(local.year, local.month, local.day);
  final fim = DateTime(local.year, local.month, local.day, 23, 59, 59, 999);
  return _deIntervaloLocal(inicio, fim);
}

IntervaloPeriodoRetirada _deIntervaloLocal(DateTime inicio, DateTime fim) {
  return IntervaloPeriodoRetirada(
    inicioUtc: inicio.toUtc(),
    fimUtc: fim.toUtc(),
    rotuloInicioLocal: inicio,
    rotuloFimLocal: fim,
  );
}

String formatarDataRotulo(DateTime local) {
  return '${local.day.toString().padLeft(2, '0')}/'
      '${local.month.toString().padLeft(2, '0')}/'
      '${local.year}';
}