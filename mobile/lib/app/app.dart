import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/push/push_navigation_listener.dart';
import '../shared/widgets/app_snack_bar.dart';
import 'router.dart';
import 'theme/app_theme.dart';
import 'theme/theme_mode_controller.dart';

class AppCondominiumApp extends ConsumerWidget {
  const AppCondominiumApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    final themeMode = ref.watch(themeModeControllerProvider);

    return MaterialApp.router(
      scaffoldMessengerKey: appScaffoldMessengerKey,
      title: 'AppCondominium',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      darkTheme: AppTheme.dark,
      themeMode: themeMode,
      routerConfig: router,
      builder: (context, child) => PushNavigationListener(
        child: child ?? const SizedBox.shrink(),
      ),
    );
  }
}
