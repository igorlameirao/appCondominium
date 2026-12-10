/// Isolamento do cache por conta autenticada e condomínio ativo (persiste entre sessões).
class AppBannerImageScope {
  const AppBannerImageScope({
    required this.idPessoa,
    required this.idCondominio,
  });

  final int idPessoa;
  final int idCondominio;

  String get prefix => 'p$idPessoa-c$idCondominio';

  @override
  bool operator ==(Object other) =>
      other is AppBannerImageScope &&
      idPessoa == other.idPessoa &&
      idCondominio == other.idCondominio;

  @override
  int get hashCode => Object.hash(idPessoa, idCondominio);
}