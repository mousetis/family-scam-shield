import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:scam_shield/core/theme/app_theme.dart';

double contrastRatio(Color a, Color b) {
  final double la = a.computeLuminance();
  final double lb = b.computeLuminance();
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

void main() {
  final ThemeData theme = buildAppTheme();

  group('RiskPalette', () {
    final Map<String, RiskColors> palettes = <String, RiskColors>{
      'danger': RiskPalette.danger,
      'suspicious': RiskPalette.suspicious,
      'noSign': RiskPalette.noSign,
      'unavailable': RiskPalette.unavailable,
      'caution': RiskPalette.caution,
    };

    palettes.forEach((String name, RiskColors colors) {
      test('$name has contrast >= 4.5:1', () {
        expect(
          contrastRatio(colors.background, colors.foreground),
          greaterThanOrEqualTo(4.5),
        );
      });
    });

    test('the three result levels have distinct backgrounds', () {
      final Set<Color> backgrounds = <Color>{
        RiskPalette.danger.background,
        RiskPalette.suspicious.background,
        RiskPalette.noSign.background,
      };
      expect(backgrounds, hasLength(3));
    });
  });

  group('buildAppTheme', () {
    test('main color pairs have contrast >= 4.5:1', () {
      final ColorScheme s = theme.colorScheme;
      expect(contrastRatio(s.primary, s.onPrimary), greaterThanOrEqualTo(4.5));
      expect(contrastRatio(s.surface, s.onSurface), greaterThanOrEqualTo(4.5));
      expect(
        contrastRatio(s.surface, s.onSurfaceVariant),
        greaterThanOrEqualTo(4.5),
      );
      expect(contrastRatio(s.error, s.onError), greaterThanOrEqualTo(4.5));
      expect(contrastRatio(s.surface, s.primary), greaterThanOrEqualTo(4.5));
    });

    test('every text style is at least 20sp', () {
      final TextTheme t = theme.textTheme;
      final List<TextStyle?> styles = <TextStyle?>[
        t.displayLarge,
        t.displayMedium,
        t.displaySmall,
        t.headlineLarge,
        t.headlineMedium,
        t.headlineSmall,
        t.titleLarge,
        t.titleMedium,
        t.titleSmall,
        t.bodyLarge,
        t.bodyMedium,
        t.bodySmall,
        t.labelLarge,
        t.labelMedium,
        t.labelSmall,
      ];
      for (final TextStyle? style in styles) {
        expect(style?.fontSize, greaterThanOrEqualTo(AppSizes.bodyFont));
      }
    });

    test('titles and result level are at least 28sp', () {
      expect(
        theme.textTheme.headlineMedium?.fontSize,
        greaterThanOrEqualTo(28),
      );
      expect(theme.textTheme.displaySmall?.fontSize, greaterThanOrEqualTo(28));
    });

    testWidgets('buttons are at least 56x56dp', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: theme,
          home: Scaffold(
            body: Column(
              children: <Widget>[
                FilledButton(onPressed: () {}, child: const Text('A')),
                OutlinedButton(onPressed: () {}, child: const Text('B')),
                TextButton(onPressed: () {}, child: const Text('C')),
                IconButton(
                  onPressed: () {},
                  icon: const Icon(Icons.volume_up),
                  tooltip: 'D',
                ),
              ],
            ),
          ),
        ),
      );
      for (final Type type in <Type>[
        FilledButton,
        OutlinedButton,
        TextButton,
        IconButton,
      ]) {
        final Size size = tester.getSize(find.byType(type));
        expect(
          size.width,
          greaterThanOrEqualTo(AppSizes.minTapTarget),
          reason: '$type width',
        );
        expect(
          size.height,
          greaterThanOrEqualTo(AppSizes.minTapTarget),
          reason: '$type height',
        );
      }
    });
  });
}
