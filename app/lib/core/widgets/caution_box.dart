import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

/// Hộp lời nhắc cảnh giác (FR-013), dùng trên M4 (`no_sign`) và M5.
class CautionBox extends StatelessWidget {
  const CautionBox(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: RiskPalette.caution.background,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFF8D6E00), width: 2),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            ExcludeSemantics(
              child: Icon(
                Icons.info_outline,
                size: 32,
                color: RiskPalette.caution.foreground,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                text,
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: RiskPalette.caution.foreground,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Khung chung của các màn hình: một cột cuộn được (không tràn chữ ở cỡ ×2, FR-020).
class ScreenBody extends StatelessWidget {
  const ScreenBody({required this.children, super.key});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSizes.screenPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: children,
        ),
      ),
    );
  }
}

/// Tiêu đề màn hình (≥ 28sp), được trình đọc màn hình đánh dấu là tiêu đề.
class ScreenHeading extends StatelessWidget {
  const ScreenHeading(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      header: true,
      child: Text(text, style: Theme.of(context).textTheme.headlineMedium),
    );
  }
}
