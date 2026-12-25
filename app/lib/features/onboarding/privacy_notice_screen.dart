import 'package:material_ui/material_ui.dart';

import '../../core/widgets/caution_box.dart';
import '../../l10n/generated/app_localizations.dart';

/// M0. Thông báo riêng tư lần mở đầu (FR-025, contracts/app-screens.md M0).
class PrivacyNoticeScreen extends StatelessWidget {
  const PrivacyNoticeScreen({
    required this.onAccepted,
    this.retentionDays = defaultRetentionDays,
    super.key,
  });

  /// Số ngày nhà cung cấp AI có thể giữ tạm dữ liệu, từ
  /// `--dart-define=AI_RETENTION_DAYS` (Anthropic: 30, Gemini: 55). `0` nghĩa là không lưu (ZDR).
  static const int defaultRetentionDays = int.fromEnvironment(
    'AI_RETENTION_DAYS',
    defaultValue: 30,
  );

  final int retentionDays;
  final VoidCallback onAccepted;

  @override
  Widget build(BuildContext context) {
    final AppLocalizations l10n = AppLocalizations.of(context);
    return Scaffold(
      body: ScreenBody(
        children: <Widget>[
          ScreenHeading(l10n.privacyNoticeTitle),
          const SizedBox(height: 24),
          Text(
            retentionDays > 0
                ? l10n.privacyNoticeBody(retentionDays)
                : l10n.privacyNoticeBodyZdr,
            style: Theme.of(context).textTheme.bodyLarge,
          ),
          const SizedBox(height: 32),
          FilledButton(
            onPressed: onAccepted,
            child: Text(l10n.privacyNoticeAccept),
          ),
        ],
      ),
    );
  }
}
