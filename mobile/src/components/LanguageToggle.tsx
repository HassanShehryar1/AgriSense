import { Pressable, StyleSheet } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import AppText from './AppText';

// Figma "Language toggle" pill (PID2, PID5): EN | اردو
export default function LanguageToggle() {
  const { setLang, isUrdu } = useLanguage();
  return (
    <Pressable
      style={styles.pill}
      onPress={() => setLang(isUrdu ? 'en' : 'ur')}
      accessibilityRole="button"
      accessibilityLabel="Change language"
    >
      <AppText latin style={[styles.text, isUrdu && styles.inactive]}>
        EN
      </AppText>
      <AppText latin style={styles.divider}>
        {' | '}
      </AppText>
      <AppText urdu style={[styles.text, !isUrdu && styles.inactive]}>
        اردو
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  text: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  inactive: { opacity: 0.45 },
  divider: { fontSize: 15, color: colors.textSecondary },
});
