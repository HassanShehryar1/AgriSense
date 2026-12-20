import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { strings } from '../i18n/strings';
import type { StringKey } from '../i18n/strings';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

// Figma "Field Ledger" header: big title in the current language,
// with the same title in the other language underneath (e.g. "Fields" / "کھیت").
// `title` replaces the big title (e.g. "Field 1 · Wheat"); the line underneath is
// still `titleKey` in the other language (e.g. "فصل کی تفصیل"), as in Figma PID6.
// `action` is an optional small button on the right (e.g. Figma's "Archive" pill).
export default function ScreenTitle({
  titleKey,
  title,
  action,
}: {
  titleKey: StringKey;
  title?: string;
  action?: ReactNode;
}) {
  const { t, isUrdu } = useLanguage();
  // Right-to-left layout for Urdu mode is set up app-wide in AG-33.
  const other = isUrdu ? strings.en[titleKey] : strings.ur[titleKey];

  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text style={styles.title}>{title ?? t(titleKey)}</Text>
          <Text style={styles.subtitle}>{other}</Text>
        </View>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  texts: { flex: 1 },
  title: { fontSize: 28, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: 18, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'left' },
});
