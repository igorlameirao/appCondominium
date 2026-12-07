import '../../features/chamados/data/chamado_codigos.dart';

sealed class AppPushPayload {
  const AppPushPayload({
    required this.codigoTipo,
    required this.idCondominio,
  });

  final String codigoTipo;
  final int idCondominio;
}

class EncomendaPushPayload extends AppPushPayload {
  const EncomendaPushPayload({
    required super.codigoTipo,
    required super.idCondominio,
    required this.idGuardaEncomenda,
    this.codigoEncomenda,
  });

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

class ChamadoPushPayload extends AppPushPayload {
  const ChamadoPushPayload({
    required super.codigoTipo,
    required super.idCondominio,
    required this.idChamado,
    this.protocolo,
  });

  final int idChamado;
  final String? protocolo;

  static ChamadoPushPayload? fromData(Map<String, dynamic> data) {
    final tipo = data['codigoTipo']?.toString();
    final idCondominio = int.tryParse(data['idCondominio']?.toString() ?? '');
    final idChamado = int.tryParse(data['idChamado']?.toString() ?? '');
    if (tipo == null || idCondominio == null || idChamado == null) return null;
    return ChamadoPushPayload(
      codigoTipo: tipo,
      idCondominio: idCondominio,
      idChamado: idChamado,
      protocolo: data['protocolo']?.toString(),
    );
  }
}

AppPushPayload? parseAppPushPayload(Map<String, dynamic> data) {
  final tipo = data['codigoTipo']?.toString() ?? '';
  if (codigoPushEhChamado(tipo) || data.containsKey('idChamado')) {
    return ChamadoPushPayload.fromData(data);
  }
  return EncomendaPushPayload.fromData(data);
}