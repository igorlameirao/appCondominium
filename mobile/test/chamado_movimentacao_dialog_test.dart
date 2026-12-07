import 'package:appcondominium_mobile/features/chamados/presentation/chamado_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _abrirDialogoMensagem(WidgetTester tester) async {
  await tester.pumpWidget(
    MaterialApp(
      home: Builder(
        builder: (context) => Scaffold(
          body: Center(
            child: FilledButton(
              onPressed: () {
                solicitarMensagemComImagensDialog(
                  context,
                  titulo: 'Atualização',
                  label: 'Mensagem',
                );
              },
              child: const Text('Abrir'),
            ),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('Abrir'));
  await tester.pumpAndSettle();
}

Future<void> _abrirDialogoTexto(WidgetTester tester, String titulo) async {
  await tester.pumpWidget(
    MaterialApp(
      home: Builder(
        builder: (context) => Scaffold(
          body: Center(
            child: FilledButton(
              onPressed: () {
                solicitarTextoDialog(
                  context,
                  titulo: titulo,
                  label: 'Motivo',
                );
              },
              child: const Text('Abrir'),
            ),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('Abrir'));
  await tester.pumpAndSettle();
}

void _assertOrdemVerticalVisivel(WidgetTester tester, Finder titulo, Finder campo) {
  final tituloRect = tester.getRect(titulo);
  final campoRect = tester.getRect(campo);
  final confirmarRect = tester.getRect(find.text('Confirmar'));
  final cancelarRect = tester.getRect(find.text('Cancelar'));

  expect(campoRect.top, greaterThan(tituloRect.bottom - 4));
  expect(confirmarRect.top, greaterThan(campoRect.bottom - 8));
  expect(cancelarRect.top, greaterThan(campoRect.bottom - 8));
  expect(confirmarRect.height, greaterThan(0));
  expect(campoRect.height, greaterThan(0));
}

void main() {
  testWidgets('diálogo com imagens: campo e ações abaixo do título com teclado',
      (tester) async {
    await _abrirDialogoMensagem(tester);

    expect(find.text('Câmera'), findsOneWidget);
    expect(find.text('Galeria'), findsOneWidget);

    tester.view.viewInsets = const FakeViewPadding(bottom: 280);
    addTearDown(tester.view.reset);
    await tester.pumpAndSettle();

    _assertOrdemVerticalVisivel(
      tester,
      find.text('Atualização'),
      find.byType(TextField),
    );
    expect(find.text('Câmera'), findsOneWidget);
  });

  testWidgets('diálogo só texto: campo visível e ações após conteúdo com teclado',
      (tester) async {
    const titulo = 'Solicitar reabertura';
    await _abrirDialogoTexto(tester, titulo);

    tester.view.viewInsets = const FakeViewPadding(bottom: 320);
    addTearDown(tester.view.reset);
    await tester.pumpAndSettle();

    _assertOrdemVerticalVisivel(
      tester,
      find.text(titulo),
      find.byType(TextField),
    );
  });

  testWidgets('diálogo só texto longo: rolagem sem perder ações',
      (tester) async {
    const titulo = 'Rejeitar reabertura';
    await _abrirDialogoTexto(tester, titulo);

    await tester.enterText(find.byType(TextField), 'x' * 600);
    await tester.pumpAndSettle();

    expect(find.text('Confirmar'), findsOneWidget);
    _assertOrdemVerticalVisivel(
      tester,
      find.text(titulo),
      find.byType(TextField),
    );
  });
}