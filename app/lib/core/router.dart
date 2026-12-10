import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../l10n/generated/app_localizations.dart';
import 'theme/app_theme.dart';

/// Router tối giản: M0 thông báo riêng tư → M1 kiểm tra → M4/M5 kết quả.
abstract final class AppRoutes {
  static const String onboarding = '/onboarding';
  static const String check = '/check';
  static const String result = '/result';
}

/// Cờ đã xem thông báo riêng tư lần đầu (FR-025); M0 ghi cờ này ở T041.
const String privacyNoticeSeenKey = 'privacy_notice_seen';

String initialRouteFor(SharedPreferences prefs) =>
    prefs.getBool(privacyNoticeSeenKey) ?? false
    ? AppRoutes.check
    : AppRoutes.onboarding;

/// Chỉ dựng đúng một màn hình đầu, không đẩy thêm '/' như mặc định của Navigator.
List<Route<dynamic>> onGenerateInitialRoutes(String initialRoute) =>
    <Route<dynamic>>[onGenerateRoute(RouteSettings(name: initialRoute))];

Route<dynamic> onGenerateRoute(RouteSettings settings) {
  final WidgetBuilder builder = switch (settings.name) {
    AppRoutes.onboarding => (BuildContext context) => _PlaceholderScreen(
      title: AppLocalizations.of(context).privacyNoticeTitle,
      primaryLabel: AppLocalizations.of(context).privacyNoticeAccept,
      next: AppRoutes.check,
      replace: true,
    ),
    AppRoutes.result => (BuildContext context) => _PlaceholderScreen(
      title: AppLocalizations.of(context).reasonsHeading,
      primaryLabel: AppLocalizations.of(context).checkAnotherButton,
      next: AppRoutes.check,
      replace: true,
    ),
    // Mặc định và đường dẫn lạ: về màn hình chính.
    _ => (BuildContext context) => _PlaceholderScreen(
      title: AppLocalizations.of(context).checkTitle,
      primaryLabel: AppLocalizations.of(context).checkButton,
      next: AppRoutes.result,
    ),
  };
  return MaterialPageRoute<void>(builder: builder, settings: settings);
}

/// Màn hình giữ chỗ cho khung điều hướng. Được thay bằng M0/M1/M4 thật ở US1
/// (T041, T044, T045).
class _PlaceholderScreen extends StatelessWidget {
  const _PlaceholderScreen({
    required this.title,
    required this.primaryLabel,
    required this.next,
    this.replace = false,
  });

  final String title;
  final String primaryLabel;
  final String next;
  final bool replace;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(AppSizes.screenPadding),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              const Spacer(),
              FilledButton(
                onPressed: () {
                  final NavigatorState nav = Navigator.of(context);
                  if (replace) {
                    nav.pushReplacementNamed(next);
                  } else {
                    nav.pushNamed(next);
                  }
                },
                child: Text(primaryLabel),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
