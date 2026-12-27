import { StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import AppButton from './AppButton';
import AppText from './AppText';
import { BottomSheet } from './SelectField';

// Figma "Archive this season?" sheet: title, explanation, Cancel / confirm.
type Props = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
};

export default function ConfirmSheet({ visible, title, body, confirmLabel, busy, error, onConfirm, onClose }: Props) {
  const { t } = useLanguage();
  return (
    <BottomSheet visible={visible} title={title} onClose={busy ? () => {} : onClose}>
      <AppText style={styles.body}>{body}</AppText>
      {error ? <AppText style={styles.error}>⚠ {error}</AppText> : null}
      <View style={styles.row}>
        <View style={styles.col}>
          <AppButton title={t('cancel')} variant="outline" onPress={onClose} disabled={busy} />
        </View>
        <View style={styles.col}>
          <AppButton title={busy ? t('archiving') : confirmLabel} onPress={onConfirm} disabled={busy} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 22, color: colors.textSecondary, marginBottom: spacing.lg },
  error: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
  row: { flexDirection: 'row', marginHorizontal: -spacing.xs },
  col: { flex: 1, marginHorizontal: spacing.xs },
});
