import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/models.dart';
import '../../core/providers.dart';
import '../../core/tts/tts_service.dart';
import '../../core/widgets/caution_box.dart';
import '../../l10n/generated/app_localizations.dart';
import 'risk_card.dart';

/// M4. Kết quả (contracts/app-screens.md M4).
class ResultScreen extends ConsumerStatefulWidget {
  const ResultScreen({
    required this.result,
    required this.onCheckAnother,
    super.key,
  });

  final CheckResult result;
  final VoidCallback onCheckAnother;

  @override
  ConsumerState<ResultScreen> createState() => _ResultScreenState();
}

class _ResultScreenState extends ConsumerState<ResultScreen> {
  late final TtsService _tts = ref.read(ttsServiceProvider);

  @override
  void dispose() {
    // Rời màn hình thì dừng đọc.
    _tts.stop();
    super.dispose();
  }

  /// Thứ tự đọc: mức → lý do → việc nên làm → lời nhắc (FR-017).
  List<String> _script(AppLocalizations l10n) {
    final CheckResult r = widget.result;
    return <String>[
      RiskCard.labelFor(r.level!, l10n),
      if (r.mode == CheckMode.basic) l10n.basicModeLabel,
      l10n.reasonsHeading,
      ...r.reasons,
      l10n.actionsHeading,
      ...r.actions,
      ?r.caution,
    ];
  }

  Future<void> _readAloud(AppLocalizations l10n) async {
    final TtsStartResult outcome = await _tts.toggle(_script(l10n));
    if (outcome == TtsStartResult.missingVoice && mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l10n.ttsMissingVoice)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final AppLocalizations l10n = AppLocalizations.of(context);
    final CheckResult r = widget.result;
    final TextTheme text = Theme.of(context).textTheme;
    return Scaffold(
      body: ScreenBody(
        children: <Widget>[
          RiskCard(level: r.level!),
          if (r.mode == CheckMode.basic) ...<Widget>[
            const SizedBox(height: 12),
            Text(
              l10n.basicModeLabel,
              textAlign: TextAlign.center,
              style: text.titleMedium,
            ),
          ],
          const SizedBox(height: 24),
          _Section(title: l10n.reasonsHeading, items: r.reasons),
          const SizedBox(height: 20),
          _Section(title: l10n.actionsHeading, items: r.actions),
          if (r.caution != null) ...<Widget>[
            const SizedBox(height: 20),
            CautionBox(r.caution!),
          ],
          const SizedBox(height: 28),
          ValueListenableBuilder<bool>(
            valueListenable: _tts.speaking,
            builder: (BuildContext context, bool speaking, _) =>
                OutlinedButton.icon(
                  onPressed: () => _readAloud(l10n),
                  icon: Icon(
                    speaking ? Icons.stop_circle_outlined : Icons.volume_up,
                  ),
                  label: Text(
                    speaking ? l10n.stopReadingButton : l10n.readAloudButton,
                  ),
                ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: widget.onCheckAnother,
            child: Text(l10n.checkAnotherButton),
          ),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.items});

  final String title;
  final List<String> items;

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Semantics(header: true, child: Text(title, style: text.titleLarge)),
        const SizedBox(height: 8),
        for (final String item in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                ExcludeSemantics(child: Text('•  ', style: text.bodyLarge)),
                Expanded(child: Text(item, style: text.bodyLarge)),
              ],
            ),
          ),
      ],
    );
  }
}
