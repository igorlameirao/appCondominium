import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

abstract final class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) {
      throw UnsupportedError('Firebase não configurado para web.');
    }
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => android,
      TargetPlatform.iOS => ios,
      _ => throw UnsupportedError(
          'Plataforma ${defaultTargetPlatform.name} sem opções Firebase.',
        ),
    };
  }

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyD1YTeGcq9b9sVF4OEl7xzCb9PLdhNl4yA',
    appId: '1:1037876193319:android:af35af41bd40fbcca04602',
    messagingSenderId: '1037876193319',
    projectId: 'appcondominium-f90f0',
    storageBucket: 'appcondominium-f90f0.firebasestorage.app',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyBmZ6-5hNtwWHrPKa8SHuF_l4mA37AxI7s',
    appId: '1:1037876193319:ios:aa35683231a83bc2a04602',
    messagingSenderId: '1037876193319',
    projectId: 'appcondominium-f90f0',
    storageBucket: 'appcondominium-f90f0.firebasestorage.app',
    iosBundleId: 'br.com.appcondominium.mobile',
  );
}