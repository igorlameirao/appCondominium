import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_colors.dart';
import '../../../features/auth/application/auth_session.dart';
import '../../../features/auth/application/auth_session_notifier.dart';
import '../../../shared/widgets/app_brand_mark.dart';
import '../splash_coordinator.dart';
import '../splash_session_warmup.dart';
import 'widgets/post_login_splash_content.dart';

class SplashPage extends ConsumerStatefulWidget {
  const SplashPage({super.key});

  @override
  ConsumerState<SplashPage> createState() => _SplashPageState();
}

class _SplashPageState extends ConsumerState<SplashPage> {
  var _navigationScheduled = false;
  var _exiting = false;
  var _warmupKickoff = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _onBootstrapProgress());
  }

  bool get _bootstrapComplete {
    final bootstrap = ref.read(authBootstrapProvider);
    if (!bootstrap.hasValue) return false;
    final auth = ref.read(authSessionProvider);
    return auth.status != AuthStatus.unknown;
  }

  bool _motionEnabled(BuildContext context) {
    return !MediaQuery.disableAnimationsOf(context);
  }

  void _onBootstrapProgress() {
    if (!_bootstrapComplete) return;
    final auth = ref.read(authSessionProvider);
    if (auth.isAuthenticated && !_warmupKickoff) {
      _warmupKickoff = true;
      unawaited(
        ref.read(splashSessionWarmupProvider.notifier).runIfNeeded(),
      );
    }
    unawaited(_scheduleNavigation());
  }

  Future<void> _scheduleNavigation() async {
    if (_navigationScheduled || !mounted) return;
    if (ref.read(splashNavigationCompletedProvider)) return;
    if (!_bootstrapComplete) return;

    final auth = ref.read(authSessionProvider);
    if (auth.isAuthenticated) {
      final warmup = ref.read(splashSessionWarmupProvider);
      final presentationDone = ref.read(splashPresentationCompleteProvider);
      if (!warmup.isComplete || !presentationDone) return;
    }

    _navigationScheduled = true;

    if (auth.isAuthenticated && _motionEnabled(context)) {
      setState(() => _exiting = true);
      await Future<void>.delayed(const Duration(milliseconds: 380));
    }

    if (!mounted || ref.read(splashNavigationCompletedProvider)) {
      _navigationScheduled = false;
      return;
    }

    final authAfterWait = ref.read(authSessionProvider);
    if (authAfterWait.status == AuthStatus.unknown) {
      _navigationScheduled = false;
      return;
    }

    final destination = authAfterWait.isAuthenticated
        ? AppRoute.home.path
        : AppRoute.login.path;
    context.go(destination);
    if (!mounted) return;
    ref.read(splashNavigationCompletedProvider.notifier).state = true;
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(authBootstrapProvider);
    final auth = ref.watch(authSessionProvider);
    final warmup = ref.watch(splashSessionWarmupProvider);
    ref.watch(splashPresentationCompleteProvider);
    final motion = _motionEnabled(context);

    ref.listen<AsyncValue<void>>(authBootstrapProvider, (previous, next) {
      if (next.hasValue) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _onBootstrapProgress());
      }
    });

    ref.listen<SplashWarmupState>(splashSessionWarmupProvider, (previous, next) {
      if (next.isComplete && previous?.isComplete != true) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _scheduleNavigation());
      }
    });

    ref.listen<bool>(splashPresentationCompleteProvider, (previous, next) {
      if (next && previous != true) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _scheduleNavigation());
      }
    });

    if (auth.status != AuthStatus.unknown &&
        ref.read(authBootstrapProvider).hasValue) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _onBootstrapProgress());
    }

    final isPostLogin = auth.isAuthenticated;

    final systemUi = SystemUiOverlayStyle.light.copyWith(
      statusBarColor: Colors.transparent,
      systemNavigationBarColor: const Color(0xFF040E1A),
      systemNavigationBarIconBrightness: Brightness.light,
      statusBarIconBrightness: Brightness.light,
    );

    if (isPostLogin) {
      return AnnotatedRegion<SystemUiOverlayStyle>(
        value: systemUi,
        child: Scaffold(
          backgroundColor: const Color(0xFF040F1D),
          body: PostLoginSplashContent(
            warmup: warmup,
            nomeCompleto: auth.nome,
            motionEnabled: motion,
            exiting: _exiting,
            onPresentationComplete: () {
              ref.read(splashPresentationCompleteProvider.notifier).state =
                  true;
            },
          ),
        ),
      );
    }

    final horizontalPadding =
        (MediaQuery.sizeOf(context).width * 0.06 + 8).clamp(24.0, 48.0);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark.copyWith(
        statusBarColor: Colors.transparent,
        systemNavigationBarColor: AppColors.homeScaffoldLight,
      ),
      child: Scaffold(
        backgroundColor: AppColors.homeScaffoldLight,
        body: Center(
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
            child: const AppBrandMark(lightBackground: true),
          ),
        ),
      ),
    );
  }
}