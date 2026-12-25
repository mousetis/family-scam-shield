import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/caution_box.dart';
import '../../l10n/generated/app_localizations.dart';

/// M5. Chưa thể kiểm tra (FR-015): không hiện bất kỳ mức nào.
class UnavailableScreen extends StatelessWidget {
  const UnavailableScreen({
    required this.message,
    required this.caution,
    required this.onCheckAnother,
    this.onRetry,
    super.key,
  });

  final String message;
  final String caution;

  /// `null` thì không có nút "Thử lại" (hết lượt và kiểm tra cơ bản không thấy gì).
  final VoidCallback? onRetry;
  final VoidCallback onCheckAnother;

  @override
  Widget build(BuildContext context) {
    final AppLocalizations l10n = AppLocalizations.of(context);
    final TextTheme text = Theme.of(context).textTheme;
    return Scaffold(
      body: ScreenBody(
        children: <Widget>[
          Material(
            color: RiskPalette.unavailable.background,
            borderRadius: BorderRadius.circular(16),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
              child: Semantics(
                header: true,
                child: Text(
                  l10n.unavailableTitle,
                  textAlign: TextAlign.center,
                  style: text.headlineMedium?.copyWith(
                    color: RiskPalette.unavailable.foreground,
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 24),
          Text(message, style: text.bodyLarge),
          const SizedBox(height: 20),
          CautionBox(caution),
          const SizedBox(height: 28),
          if (onRetry != null) ...<Widget>[
            FilledButton(onPressed: onRetry, child: Text(l10n.retryButton)),
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: onCheckAnother,
              child: Text(l10n.checkAnotherButton),
            ),
          ] else
            FilledButton(
              onPressed: onCheckAnother,
              child: Text(l10n.checkAnotherButton),
            ),
        ],
      ),
    );
  }
}
