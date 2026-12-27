import { StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { useOfflineSince } from '../storage/offline';
import { spacing } from '../theme/spacing';
import { formatDate, toIso } from '../utils/date';
import AppText from './AppText';

// Figma "Offline status" pill (PID10): shown while the screen uses data saved on the phone
export default function OfflineNotice() {
  const { tf, isUrdu } = useLanguage();
  const since = useOfflineSince();
  if (!since) return null;

  const saved = new Date(since);
  const clock = `${saved.getHours()}:${String(saved.getMinutes()).padStart(2, '0')}`;
  const time = `${formatDate(toIso(saved), isUrdu, false)}, ${clock}`;
  return (
    <View style={[styles.pill, isUrdu && styles.pillRtl]} accessibilityRole="alert">
      <AppText style={styles.text}>⚠ {tf('offlineNotice', { time })}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FCEFD8', // Field Ledger amber notice, as in Figma
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginTop: spacing.sm,
  },
  pillRtl: { alignSelf: 'flex-end' },
  text: { fontSize: 14, fontWeight: '600', color: '#A85A00' },
});
