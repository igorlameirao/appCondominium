class EncomendaPushPayload {
  const EncomendaPushPayload({
    required this.codigoTipo,
    required this.idCondominio,
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
  });

  final String codigoTipo;
  final int idCondominio;
  final int idGuardaEncomenda;
  final String? codigoEncomenda;

  static EncomendaPushPayload? fromData(Map<String, dynamic> data) {
    final tipo = data['codigoTipo']?.toString();
    final idCondominio = int.tryParse(data['idCondominio']?.toString() ?? '');
    final idEnc = int.tryParse(data['idGuardaEncomenda']?.toString() ?? '');
    if (tipo == null || idCondominio == null || idEnc == null) return null;
    final codigo = data['codigoEncomenda']?.toString();
    return EncomendaPushPayload(
      codigoTipo: tipo,
      idCondominio: idCondominio,
      idGuardaEncomenda: idEnc,
      codigoEncomenda: codigo,
    );
  }
}