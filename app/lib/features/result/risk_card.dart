import 'package:material_ui/material_ui.dart';

import '../../core/api/models.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/generated/app_localizations.dart';

/// Thẻ mức kết quả trên M4: chữ lớn + biểu tượng + màu (contracts/app-screens.md M4).
/// Không có mức nào dùng dấu tích hay khiên (Hiến pháp Nguyên tắc I).
class RiskCard extends StatelessWidget {
  const RiskCard({required this.level, super.key});

  final RiskLevel level;

  static IconData iconFor(RiskLevel level) => switch (level) {
    RiskLevel.danger => Icons.do_not_disturb_on,
    RiskLevel.suspicious => Icons.warning_rounded,
    RiskLevel.noSign => Icons.search,
  };

  static RiskColors colorsFor(RiskLevel level) => switch (level) {
    RiskLevel.danger => RiskPalette.danger,
    RiskLevel.suspicious => RiskPalette.suspicious,
    RiskLevel.noSign => RiskPalette.noSign,
  };

  static String labelFor(RiskLevel level, AppLocalizations l10n) =>
      switch (level) {
        RiskLevel.danger => l10n.levelDanger,
        RiskLevel.suspicious => l10n.levelSuspicious,
        RiskLevel.noSign => l10n.levelNoSign,
      };

  @override
  Widget build(BuildContext context) {
    final RiskColors colors = colorsFor(level);
    final String label = labelFor(level, AppLocalizations.of(context));
    return Material(
      color: colors.background,
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
        child: Semantics(
          header: true,
          child: Column(
            children: <Widget>[
              ExcludeSemantics(
                child: Icon(iconFor(level), size: 64, color: colors.foreground),
              ),
              const SizedBox(height: 8),
              Text(
                label,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.displaySmall
                    ?.copyWith(color: colors.foreground),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
