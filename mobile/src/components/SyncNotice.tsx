import { Pressable, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/types';
import { useSyncState } from '../storage/sync';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import AppText from './AppText';

// Figma "3 pending" pill (PID10). Tap it to see the records that are still on the phone.
export default function SyncNotice() {
  const { tf, isUrdu } = useLanguage();
  const { pending, rejected } = useSyncState();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  if (pending + rejected === 0) return null;

  return (
    <Pressable
      style={[styles.pill, rejected > 0 && styles.pillProblem, isUrdu && styles.pillRtl]}
      onPress={() => navigation.navigate('Sync')}
      hitSlop={8}
      accessibilityRole="button"
    >
      <AppText style={[styles.text, rejected > 0 && styles.textProblem]}>
        {rejected > 0
          ? `⚠ ${tf('syncRejected', { n: rejected })}`
          : `⏳ ${tf('syncPending', { n: pending })}`}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.selected,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginTop: spacing.sm,
  },
  pillProblem: { backgroundColor: '#FBE4E4' },
  pillRtl: { alignSelf: 'flex-end' },
  text: { fontSize: 14, fontWeight: '600', color: colors.primary },
  textProblem: { color: colors.error },
});
