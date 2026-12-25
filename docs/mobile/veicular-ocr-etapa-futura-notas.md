# OCR de placa — notas técnicas (Etapa 3 implementada)

Registro para a etapa mobile de leitura de placa, conforme planejamento aprovado.

## iOS 13.0 (deployment target mantido)

- **Não** depender de `google_mlkit_text_recognition` no target iOS do app sem isolamento: o plugin atual exige iOS 15+ e pode puxar ML Kit via CocoaPods/SwiftPM para todo o binário.
- Caminho previsto: **Apple Vision Framework** (`VNRecognizeTextRequest`) via **Platform Channel** nativo (Swift), com processamento local e sem API externa.
- **Android:** ML Kit `com.google.mlkit:text-recognition` **apenas** no `build.gradle` do app (sem plugin Flutter no pubspec → sem Pods iOS).

## Isolamento de dependências nativas (obrigatório na implementação)

- Condição `if (Platform.isIOS)` em Dart **não** impede linkagem de frameworks/Pods do ML Kit no build iOS.
- Garantir que pods/bibliotecas do ML Kit **não** entrem no `Podfile` / target Runner do iOS (subprojeto Android-only ou plugin com implementação condicional no pubspec).
- Validar `flutter build ios` com deployment target 13.0 após adicionar dependências de câmera/OCR.
- Revisar `Podfile.lock` e tamanho do IPA; documentar passos de CI.

## Pacote `camera`

- Verificar compatibilidade explícita com **iOS 13** na versão pinada antes da etapa OCR.
- Liberar câmera e streams ao sair da tela; não persistir imagens.

## Fallback

- Se Vision em 13/14 não homologar: desabilitar apenas o fluxo de câmera nessas versões; pesquisa manual permanece.