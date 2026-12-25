/// Datas de filtro veicular (`yyyy-MM-dd`), alinhadas à API.
String? formatarDataQueryVeiculo(DateTime? data) {
  if (data == null) return null;
  final y = data.year.toString().padLeft(4, '0');
  final m = data.month.toString().padLeft(2, '0');
  final d = data.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

DateTime inicioDiaLocal(DateTime dia) =>
    DateTime(dia.year, dia.month, dia.day);

DateTime hojeDiaLocal() {
  final agora = DateTime.now();
  return DateTime(agora.year, agora.month, agora.day);
}