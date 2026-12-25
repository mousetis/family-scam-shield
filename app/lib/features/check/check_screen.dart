import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/api/models.dart';
import '../../core/widgets/caution_box.dart';
import '../../l10n/generated/app_localizations.dart';
import '../result/result_screen.dart';
import '../result/unavailable_screen.dart';
import 'check_controller.dart';

/// Luồng kiểm tra trên một route: M1 → M3 → M4/M5, theo [CheckController].
///
/// Nội dung và kết quả chỉ nằm trong trạng thái của provider `autoDispose`; "Kiểm tra tin
/// khác" hay nút quay lại trên M4/M5 đều xoá chúng (FR-024).
class CheckFlowScreen extends ConsumerStatefulWidget {
  const CheckFlowScreen({super.key});

  @override
  ConsumerState<CheckFlowScreen> createState() => _CheckFlowScreenState();
}

class _CheckFlowScreenState extends ConsumerState<CheckFlowScreen> {
  final TextEditingController _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final CheckState state = ref.watch(checkControllerProvider);
    final CheckController controller = ref.read(
      checkControllerProvider.notifier,
    );
    // Giữ ô nhập khớp với trạng thái (ví dụ sau "Kiểm tra tin khác").
    if (_text.text != state.text) _text.text = state.text;

    final AppLocalizations l10n = AppLocalizations.of(context);
    return PopScope(
      canPop: state.phase == CheckPhase.editing,
      onPopInvokedWithResult: (bool didPop, Object? _) {
        if (didPop) return;
        if (state.phase == CheckPhase.checking) {
          controller.cancel();
        } else {
          controller.reset();
        }
      },
      child: switch (state.phase) {
        CheckPhase.editing => CheckScreen(
          controller: _text,
          state: state,
          onChanged: controller.updateText,
          onSubmit: controller.submit,
        ),
        CheckPhase.checking => CheckingScreen(onCancel: controller.cancel),
        CheckPhase.result => ResultScreen(
          result: state.result!,
          onCheckAnother: controller.reset,
        ),
        CheckPhase.unavailable => UnavailableScreen(
          message: _unavailableMessage(state, l10n),
          caution: state.result?.caution ?? l10n.cautionText,
          onRetry: _quotaExhausted(state) ? null : controller.retry,
          onCheckAnother: controller.reset,
        ),
      },
    );
  }

  static String _unavailableMessage(CheckState state, AppLocalizations l10n) {
    final CheckResult? result = state.result;
    if (result != null) return result.message ?? l10n.unavailableGeneric;
    return state.unavailableReason == UnavailableReason.offline
        ? l10n.offlineMessage
        : l10n.unavailableGeneric;
  }

  /// Hết lượt và kiểm tra cơ bản không thấy gì: thử lại cũng không khác (app-screens.md M5).
  static bool _quotaExhausted(CheckState state) =>
      state.result?.quota.fullRemaining == 0;
}

/// M1. Màn hình chính (contracts/app-screens.md M1).
class CheckScreen extends StatelessWidget {
  const CheckScreen({
    required this.controller,
    required this.state,
    required this.onChanged,
    required this.onSubmit,
    super.key,
  });

  final TextEditingController controller;
  final CheckState state;
  final ValueChanged<String> onChanged;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    final AppLocalizations l10n = AppLocalizations.of(context);
    final String? error = switch (state.inputProblem) {
      InputProblem.empty => l10n.checkEmptyError,
      InputProblem.tooLong => l10n.checkTooLongError,
      null => state.serverMessage,
    };
    return Scaffold(
      body: ScreenBody(
        children: <Widget>[
          ScreenHeading(l10n.checkTitle),
          const SizedBox(height: 20),
          Semantics(
            label: l10n.checkInputLabel,
            child: TextField(
              controller: controller,
              onChanged: onChanged,
              minLines: 5,
              maxLines: 10,
              keyboardType: TextInputType.multiline,
              style: Theme.of(context).textTheme.bodyLarge,
              decoration: InputDecoration(
                hintText: l10n.checkInputHint,
                hintMaxLines: 3,
                errorText: error,
                errorMaxLines: 5,
              ),
            ),
          ),
          const SizedBox(height: 24),
          FilledButton(onPressed: onSubmit, child: Text(l10n.checkButton)),
          // "Chọn ảnh chụp màn hình" được thêm ở US2 (T052).
        ],
      ),
    );
  }
}

/// M3. Đang kiểm tra.
class CheckingScreen extends StatelessWidget {
  const CheckingScreen({required this.onCancel, super.key});

  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final AppLocalizations l10n = AppLocalizations.of(context);
    return Scaffold(
      body: ScreenBody(
        children: <Widget>[
          const SizedBox(height: 48),
          const Center(
            child: SizedBox.square(
              dimension: 72,
              child: CircularProgressIndicator(strokeWidth: 6),
            ),
          ),
          const SizedBox(height: 32),
          Semantics(
            liveRegion: true,
            child: Text(
              l10n.checkingMessage,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleLarge,
            ),
          ),
          const SizedBox(height: 40),
          OutlinedButton(onPressed: onCancel, child: Text(l10n.cancelButton)),
        ],
      ),
    );
  }
}
