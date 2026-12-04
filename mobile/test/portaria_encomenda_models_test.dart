import 'package:appcondominium_mobile/core/security/permission_extensions.dart';
import 'package:appcondominium_mobile/features/auth/application/auth_session.dart';
import 'package:appcondominium_mobile/features/encomendas/data/encomenda_portaria_models.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('PortariaEncomendaContagens.fromJson', () {
    final c = PortariaEncomendaContagens.fromJson({'pendentes': 3});
    expect(c.pendentes, 3);
  });

  test('AuthSessionPermissions GUARDAENCOMENDA', () {
    const session = AuthSession.authenticated(
      token: 't',
      idCondominio: 1,
      nome: 'a',
      perfil: 'p',
      acessoTotal: false,
      permissoes: ['GUARDAENCOMENDA:Visualizar', 'GUARDAENCOMENDA:Incluir'],
    );
    expect(session.podeVerGuardaEncomenda, isTrue);
    expect(session.podeIncluirGuardaEncomenda, isTrue);
    expect(session.podeAlterarGuardaEncomenda, isFalse);
  });
}