import 'package:flutter/material.dart';

import '../splash_cinematic_timeline.dart';
import '../../splash_greeting.dart';
import '../../splash_session_warmup.dart';
import 'cinematic/splash_cinematic_background_painter.dart';
import 'cinematic/splash_cinematic_hero.dart';
import 'cinematic/splash_cinematic_footer.dart';
import 'cinematic/splash_cinematic_progress_bar.dart';

class PostLoginSplashContent extends StatefulWidget {
  const PostLoginSplashContent({
    super.key,
    required this.warmup,
    required this.nomeCompleto,
    required this.motionEnabled,
    required this.exiting,
    required this.onPresentationComplete,
  });

  final SplashWarmupState warmup;
  final String? nomeCompleto;
  final bool motionEnabled;
  final bool exiting;
  final VoidCallback onPresentationComplete;

  @override
  State<PostLoginSplashContent> createState() => _PostLoginSplashContentState();
}

class _PostLoginSplashContentState extends State<PostLoginSplashContent>
    with SingleTickerProviderStateMixin {
  late final AnimationController _clock;
  var _reportedComplete = false;

  @override
  void initState() {
    super.initState();
    _clock = AnimationController(
      vsync: this,
      duration: SplashCinematicTimeline.presentationDuration,
    );
    _clock.addStatusListener(_onClockStatus);
    if (widget.motionEnabled) {
      _clock.forward();
    } else {
      _clock.value = 1;
      _notifyPresentationComplete();
    }
  }

  void _onClockStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed) {
      _notifyPresentationComplete();
    }
  }

  void _notifyPresentationComplete() {
    if (_reportedComplete) return;
    _reportedComplete = true;
    widget.onPresentationComplete();
  }

  @override
  void dispose() {
    _clock.removeStatusListener(_onClockStatus);
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);

    return Stack(
      fit: StackFit.expand,
      children: [
        AnimatedBuilder(
          animation: _clock,
          builder: (context, _) {
            final elapsed =
                _clock.value * SplashCinematicTimeline.presentationSeconds;
            return CustomPaint(
              painter: SplashCinematicBackgroundPainter(elapsed: elapsed),
            );
          },
        ),
        AnimatedOpacity(
          opacity: widget.exiting ? 0 : 1,
          duration: const Duration(milliseconds: 380),
          curve: Curves.easeOut,
          child: SafeArea(
            child: AnimatedBuilder(
              animation: _clock,
              builder: (context, _) {
                final elapsed =
                    _clock.value * SplashCinematicTimeline.presentationSeconds;
                final chrome =
                    SplashCinematicTimeline.chromeEntranceOpacity(elapsed);
                final accentT =
                    SplashCinematicTimeline.goldAccentWidthFactor(elapsed);
                final statusText =
                    splashWarmupStatusMessage(widget.warmup);
                final greeting = splashMensagemBoasVindas(widget.nomeCompleto);
                final h = size.height;
                final horizontalPadding =
                    (size.width * 0.06 + 8).clamp(20.0, 48.0).toDouble();

                return SizedBox(
                  width: size.width,
                  height: h,
                  child: Stack(
                    children: [
                      SplashCinematicHero(
                        elapsed: elapsed,
                        reduceMotion: !widget.motionEnabled,
                        layoutWidth: size.width,
                        layoutHeight: h,
                      ),
                      Positioned(
                        left: horizontalPadding,
                        right: horizontalPadding,
                        top: h * (665 / 1152),
                        child: Opacity(
                          opacity: chrome,
                          child: _SplashWordmark(layoutWidth: size.width),
                        ),
                      ),
                      if (accentT > 0.05)
                        Positioned(
                          top: h * (742 / 1152),
                          left: size.width / 2 - 24 * accentT,
                          width: 48.0 * accentT,
                          height: 3,
                          child: Opacity(
                            opacity: chrome,
                            child: DecoratedBox(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(2),
                                color: Color.lerp(
                                  const Color(0xFF071E2C),
                                  const Color(0xFFB9A565),
                                  accentT,
                                ),
                              ),
                            ),
                          ),
                        ),
                      Positioned(
                        left: horizontalPadding,
                        right: horizontalPadding,
                        top: h * (794 / 1152),
                        child: Opacity(
                          opacity: chrome,
                          child: Text(
                            greeting,
                            textAlign: TextAlign.center,
                            maxLines: 1,
                            softWrap: false,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(
                                  color: const Color(0xFFE8F2F7),
                                  fontWeight: FontWeight.w700,
                                  fontSize: 30 *
                                      (size.width / 576).clamp(0.82, 1.08) *
                                      SplashCinematicTimeline.logoScaleFactor,
                                ),
                          ),
                        ),
                      ),
                      Positioned(
                        left: horizontalPadding,
                        right: horizontalPadding,
                        top: h * (849 / 1152),
                        child: Opacity(
                          opacity: chrome,
                          child: AnimatedSwitcher(
                            duration: const Duration(milliseconds: 260),
                            child: Text(
                              statusText,
                              key: ValueKey(statusText),
                              textAlign: TextAlign.center,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context)
                                  .textTheme
                                  .bodyMedium
                                  ?.copyWith(
                                    color: const Color(0xFF9ABCC8),
                                    fontSize: 19 *
                                        (size.width / 576).clamp(0.85, 1.05),
                                  ),
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        top: h * (886 / 1152),
                        left: 0,
                        right: 0,
                        child: Opacity(
                          opacity: chrome,
                          child: Center(
                            child: SplashCinematicProgressBar(
                              visible: true,
                              motionEnabled: widget.motionEnabled,
                              elapsed: elapsed,
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        left: horizontalPadding,
                        right: horizontalPadding,
                        bottom: 4,
                        child: SplashCinematicFooter(
                          layoutWidth: size.width,
                          opacity: chrome,
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

class _SplashWordmark extends StatelessWidget {
  const _SplashWordmark({required this.layoutWidth});

  final double layoutWidth;

  @override
  Widget build(BuildContext context) {
    final fontSize =
        SplashCinematicTimeline.wordmarkFontSizeForWidth(layoutWidth);
    final style = TextStyle(
      fontSize: fontSize,
      fontWeight: FontWeight.w700,
      letterSpacing: -0.3,
      height: 1.05,
    );

    return Text.rich(
      textAlign: TextAlign.center,
      TextSpan(
        children: [
          TextSpan(
            text: 'App',
            style: style.copyWith(color: const Color(0xFF38DCD1)),
          ),
          TextSpan(
            text: 'Condominium',
            style: style.copyWith(color: const Color(0xFFEBF6F9)),
          ),
        ],
      ),
    );
  }
}