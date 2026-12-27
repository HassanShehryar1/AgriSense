import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { strings } from '../i18n/strings';
import type { StringKey } from '../i18n/strings';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import AppText from './AppText';
import OfflineNotice from './OfflineNotice';
import SyncNotice from './SyncNotice';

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
  const { t, isUrdu, rowDirection } = useLanguage();
  const other = isUrdu ? strings.en[titleKey] : strings.ur[titleKey];

  return (
    <View style={styles.header}>
      <View style={[styles.row, { flexDirection: rowDirection }]}>
        <View style={styles.texts}>
          <AppText style={styles.title}>{title ?? t(titleKey)}</AppText>
          <AppText latin={isUrdu} urdu={!isUrdu} style={[styles.subtitle, isUrdu && styles.subtitleRtl]}>{other}</AppText>
        </View>
        {action}
      </View>
      <OfflineNotice />
      {titleKey !== 'syncTitle' && <SyncNotice />}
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
  row: { alignItems: 'flex-start', gap: spacing.sm },
  texts: { flex: 1 },
  title: { fontSize: 28, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: 18, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'left' },
  subtitleRtl: { textAlign: 'right' },
});
