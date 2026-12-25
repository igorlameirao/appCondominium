import 'package:appcondominium_mobile/features/auth/application/auth_session.dart';
import 'package:appcondominium_mobile/features/auth/data/models/auth_dtos.dart';
import 'package:appcondominium_mobile/features/auth/domain/login_destino.dart';
import 'package:appcondominium_mobile/features/context/presentation/context_switch_sheet_logic.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const sessao = AuthSession.authenticated(
    token: 't',
    idCondominio: 1,
    nome: 'Maria',
    perfil: 'Portaria',
    acessoTotal: false,
    permissoes: [],
  );

  group('perfilContextoJaAtivo', () {
    test('perfil com mesmo nome no condomínio atual não dispara troca', () {
      const perfil = PerfilVinculo(idPerfil: 10, nome: 'Portaria');
      expect(
        perfilContextoJaAtivo(
          perfil: perfil,
          sessao: sessao,
          idCondominioDestino: null,
        ),
        isTrue,
      );
    });

    test('perfil diferente exige troca', () {
      const perfil = PerfilVinculo(idPerfil: 11, nome: 'Morador');
      expect(
        perfilContextoJaAtivo(
          perfil: perfil,
          sessao: sessao,
          idCondominioDestino: null,
        ),
        isFalse,
      );
    });

    test('mesmo nome em outro condomínio destino exige troca', () {
      const perfil = PerfilVinculo(idPerfil: 10, nome: 'Portaria');
      expect(
        perfilContextoJaAtivo(
          perfil: perfil,
          sessao: sessao,
          idCondominioDestino: 2,
        ),
        isFalse,
      );
    });
  });

  group('unidadeJaAtiva', () {
    test('mesma unidade já selecionada', () {
      const u = MinhaUnidadeDto(idUnidade: 101, descricao: 'Bloco A — 101');
      expect(unidadeJaAtiva(u, 101), isTrue);
    });

    test('unidade diferente', () {
      const u = MinhaUnidadeDto(idUnidade: 102, descricao: 'Bloco A — 102');
      expect(unidadeJaAtiva(u, 101), isFalse);
    });
  });
}