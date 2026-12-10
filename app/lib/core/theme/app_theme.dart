import 'package:material_ui/material_ui.dart';

/// Kích thước theo Hiến pháp Nguyên tắc III và contracts/app-screens.md "Quy chuẩn chung".
abstract final class AppSizes {
  /// Cỡ chữ nội dung (sp), trên mức tối thiểu 18 của Hiến pháp.
  static const double bodyFont = 20;

  /// Cỡ chữ tiêu đề (sp).
  static const double titleFont = 28;

  /// Cỡ chữ của mức kết quả trên M4 (sp), ≥ 28.
  static const double resultFont = 32;

  /// Vùng bấm tối thiểu (dp).
  static const double minTapTarget = 56;

  /// Lề màn hình (dp).
  static const double screenPadding = 20;
}

/// Màu của một mức kết quả trên M4: nền và chữ đạt tương phản ≥ 4.5:1.
@immutable
class RiskColors {
  const RiskColors({required this.background, required this.foreground});

  final Color background;
  final Color foreground;
}

/// Bảng màu ba mức (contracts/app-screens.md M4). Không có màu xanh lá "an toàn".
abstract final class RiskPalette {
  /// Nguy hiểm: đỏ đậm, chữ trắng.
  static const RiskColors danger = RiskColors(
    background: Color(0xFFB71C1C),
    foreground: Color(0xFFFFFFFF),
  );

  /// Đáng ngờ: cam đậm, chữ đen.
  static const RiskColors suspicious = RiskColors(
    background: Color(0xFFF57C00),
    foreground: Color(0xFF000000),
  );

  /// Chưa thấy dấu hiệu: xám xanh, chữ đen.
  static const RiskColors noSign = RiskColors(
    background: Color(0xFFB0BEC5),
    foreground: Color(0xFF000000),
  );

  /// Chưa thể kiểm tra (M5): xám nhạt, chữ đen.
  static const RiskColors unavailable = RiskColors(
    background: Color(0xFFE0E0E0),
    foreground: Color(0xFF000000),
  );

  /// Hộp lời nhắc cảnh giác (caution): vàng nhạt, chữ đen.
  static const RiskColors caution = RiskColors(
    background: Color(0xFFFFF8E1),
    foreground: Color(0xFF000000),
  );
}

const Color _primary = Color(0xFF0D47A1);
const Color _onSurface = Color(0xFF1A1A1A);
const Color _onSurfaceVariant = Color(0xFF424242);

TextStyle _style(double size, {FontWeight weight = FontWeight.w400}) =>
    TextStyle(
      fontSize: size,
      fontWeight: weight,
      height: 1.35,
      color: _onSurface,
    );

/// Theme cho người lớn tuổi: chữ lớn, nút to, tương phản cao, Material 3, chỉ nền sáng.
ThemeData buildAppTheme() {
  final ColorScheme scheme = ColorScheme.fromSeed(seedColor: _primary).copyWith(
    primary: _primary,
    onPrimary: Colors.white,
    surface: Colors.white,
    onSurface: _onSurface,
    onSurfaceVariant: _onSurfaceVariant,
    error: const Color(0xFFB71C1C),
    onError: Colors.white,
  );

  const double body = AppSizes.bodyFont;
  final TextTheme textTheme = TextTheme(
    displayLarge: _style(40, weight: FontWeight.w800),
    displayMedium: _style(36, weight: FontWeight.w800),
    displaySmall: _style(AppSizes.resultFont, weight: FontWeight.w800),
    headlineLarge: _style(32, weight: FontWeight.w700),
    headlineMedium: _style(AppSizes.titleFont, weight: FontWeight.w700),
    headlineSmall: _style(AppSizes.titleFont, weight: FontWeight.w700),
    titleLarge: _style(24, weight: FontWeight.w700),
    titleMedium: _style(22, weight: FontWeight.w600),
    titleSmall: _style(body, weight: FontWeight.w600),
    bodyLarge: _style(body),
    bodyMedium: _style(body),
    bodySmall: _style(body),
    labelLarge: _style(body, weight: FontWeight.w700),
    labelMedium: _style(body, weight: FontWeight.w600),
    labelSmall: _style(body, weight: FontWeight.w600),
  );

  const Size minButton = Size(AppSizes.minTapTarget, AppSizes.minTapTarget);
  const EdgeInsets buttonPadding = EdgeInsets.symmetric(
    horizontal: 24,
    vertical: 14,
  );
  final TextStyle buttonText = _style(22, weight: FontWeight.w700);

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    textTheme: textTheme,
    scaffoldBackgroundColor: Colors.white,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    visualDensity: VisualDensity.standard,
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: _onSurface,
      titleTextStyle: textTheme.headlineMedium,
      toolbarHeight: 72,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: minButton,
        padding: buttonPadding,
        textStyle: buttonText,
        backgroundColor: _primary,
        foregroundColor: Colors.white,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        minimumSize: minButton,
        padding: buttonPadding,
        textStyle: buttonText,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: minButton,
        padding: buttonPadding,
        textStyle: buttonText,
        foregroundColor: _primary,
        side: const BorderSide(color: _primary, width: 2),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: minButton,
        padding: buttonPadding,
        textStyle: buttonText,
        foregroundColor: _primary,
      ),
    ),
    iconButtonTheme: IconButtonThemeData(
      style: IconButton.styleFrom(minimumSize: minButton, iconSize: 32),
    ),
    inputDecorationTheme: InputDecorationTheme(
      border: const OutlineInputBorder(),
      enabledBorder: const OutlineInputBorder(
        borderSide: BorderSide(color: _onSurfaceVariant, width: 2),
      ),
      focusedBorder: const OutlineInputBorder(
        borderSide: BorderSide(color: _primary, width: 3),
      ),
      contentPadding: const EdgeInsets.all(16),
      hintStyle: _style(body).copyWith(color: _onSurfaceVariant),
      labelStyle: _style(body),
    ),
    snackBarTheme: SnackBarThemeData(
      contentTextStyle: _style(body).copyWith(color: Colors.white),
    ),
  );
}
