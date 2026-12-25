import 'dart:async';

import 'package:appcondominium_mobile/app/theme/theme_mode_controller.dart';
import 'package:appcondominium_mobile/core/security/secure_key_value_store.dart';
import 'package:appcondominium_mobile/core/security/token_storage.dart';
import 'package:appcondominium_mobile/features/auth/application/auth_session.dart';
import 'package:appcondominium_mobile/features/auth/application/auth_session_notifier.dart';
import 'package:appcondominium_mobile/features/auth/data/auth_repository.dart';
import 'package:appcondominium_mobile/features/auth/data/models/auth_dtos.dart';
import 'package:appcondominium_mobile/features/auth/domain/login_destino.dart';
import 'package:appcondominium_mobile/features/context/presentation/context_switch_sheet_coordinator.dart';
import 'package:appcondominium_mobile/features/context/presentation/context_switch_sheets.dart';
import 'package:appcondominium_mobile/features/units/application/selected_unit_notifier.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _AuthRepositorySpy extends AuthRepository {
  _AuthRepositorySpy() : super(Dio());

  int trocarPerfilCalls = 0;
  Completer<void>? trocarPerfilGate;
  Completer<void>? vinculosGate;

  @override
  Future<LoginResponseDto> trocarPerfil({required int idPerfil}) async {
    trocarPerfilCalls++;
    final gate = trocarPerfilGate;
    if (gate != null) await gate.future;
  throw UnimplementedError('teste');
  }

  @override
  Future<List<CondominioVinculoDto>> listarVinculosAtivos() async {
    final gate = vinculosGate;
    if (gate != null) await gate.future;
    return const [
      CondominioVinculoDto(
        idCondominio: 1,
        nome: 'Condomínio Alpha',
        perfis: [
          PerfilVinculoDto(idPerfil: 1, nome: 'Portaria'),
          PerfilVinculoDto(idPerfil: 2, nome: 'Morador'),
        ],
      ),
    ];
  }
}

class _SessaoFixaNotifier extends AuthSessionNotifier {
  _SessaoFixaNotifier(this.sessao);

  final AuthSession sessao;

  @override
  AuthSession build() => sessao;
}

class _AbridorPerfilSheet extends ConsumerWidget {
  const _AbridorPerfilSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      body: Center(
        child: FilledButton(
          onPressed: () => showTrocarPerfilSheet(context, ref),
          child: const Text('Abrir perfil'),
        ),
      ),
    );
  }
}

Future<void> _pumpPerfilSheet(
  WidgetTester tester, {
  required _AuthRepositorySpy repo,
}) async {
  SharedPreferences.setMockInitialValues({});
  final prefs = await SharedPreferences.getInstance();
  const sessao = AuthSession.authenticated(
    token: 'token-teste',
    idCondominio: 1,
    nome: 'Maria',
    perfil: 'Portaria',
    acessoTotal: true,
    permissoes: const [],
  );

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        tokenStorageProvider.overrideWithValue(
          TokenStorage(InMemorySecureKeyValueStore()),
        ),
        authSessionProvider.overrideWith(() => _SessaoFixaNotifier(sessao)),
        authRepositoryProvider.overrideWithValue(repo),
      ],
      child: const MaterialApp(home: _AbridorPerfilSheet()),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text('Abrir perfil'));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(ContextSwitchSheetCoordinator.instance.reset);

  testWidgets('vários toques durante carga abrem no máximo um card', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    final repo = _AuthRepositorySpy()..vinculosGate = Completer<void>();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          tokenStorageProvider.overrideWithValue(
            TokenStorage(InMemorySecureKeyValueStore()),
          ),
          authSessionProvider.overrideWith(
            () => _SessaoFixaNotifier(
              const AuthSession.authenticated(
                token: 'token-teste',
                idCondominio: 1,
                nome: 'Maria',
                perfil: 'Portaria',
                acessoTotal: true,
                permissoes: const [],
              ),
            ),
          ),
          authRepositoryProvider.overrideWithValue(repo),
        ],
        child: const MaterialApp(home: _AbridorPerfilSheet()),
      ),
    );
    await tester.pump();

    await tester.tap(find.text('Abrir perfil'));
    await tester.pump();
    await tester.tap(find.text('Abrir perfil'));
    await tester.pump();
    await tester.tap(find.text('Abrir perfil'));
    await tester.pump();

    expect(find.text('Trocar perfil'), findsNothing);

    repo.vinculosGate?.complete();
    await tester.pumpAndSettle();

    expect(find.text('Trocar perfil'), findsOneWidget);

    await tester.tapAt(const Offset(8, 8));
    await tester.pumpAndSettle();
  });

  testWidgets('permite desistir tocando fora antes de selecionar', (tester) async {
    final repo = _AuthRepositorySpy();
    await _pumpPerfilSheet(tester, repo: repo);

    expect(find.text('Trocar perfil'), findsOneWidget);

    await tester.tapAt(const Offset(8, 8));
    await tester.pumpAndSettle();

    expect(find.text('Trocar perfil'), findsNothing);
    expect(repo.trocarPerfilCalls, 0);
  });

  testWidgets('perfil já ativo fecha sem carregamento nem chamada à API',
      (tester) async {
    final repo = _AuthRepositorySpy();
    await _pumpPerfilSheet(tester, repo: repo);

    await tester.tap(find.text('Portaria'));
    await tester.pumpAndSettle();

    expect(find.text('Trocar perfil'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(repo.trocarPerfilCalls, 0);
  });

  testWidgets('bloqueia toque externo durante troca efetiva', (tester) async {
    final repo = _AuthRepositorySpy()..trocarPerfilGate = Completer<void>();
    await _pumpPerfilSheet(tester, repo: repo);

    await tester.tap(find.text('Morador'));
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);

    await tester.tapAt(const Offset(8, 8));
    await tester.pump();

    expect(find.text('Trocar perfil'), findsOneWidget);
    expect(repo.trocarPerfilCalls, 1);

    repo.trocarPerfilGate?.complete();
    await tester.pumpAndSettle();
  });
}