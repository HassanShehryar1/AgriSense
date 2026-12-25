import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

// Figma PID10 card: bold title, grey details, status pill and a › arrow when it opens.
type Tone = 'good' | 'warning' | 'muted';
type Props = {
  title: string;
  details?: string;
  badge?: string;
  tone?: Tone;
  onPress?: () => void;
  children?: ReactNode; // buttons under the text
};

export default function RecordCard({ title, details, badge, tone = 'good', onPress, children }: Props) {
  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && onPress && styles.pressed]}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
      >
        <View style={styles.texts}>
          <Text style={styles.title}>{title}</Text>
          {details ? <Text style={styles.details}>{details}</Text> : null}
        </View>
        {badge ? (
          <View style={[styles.badge, { backgroundColor: TONES[tone].bg }]}>
            <Text style={[styles.badgeText, { color: TONES[tone].text }]}>{badge}</Text>
          </View>
        ) : null}
        {onPress ? <Text style={styles.chevron}>›</Text> : null}
      </Pressable>
      {children}
    </View>
  );
}

const TONES: Record<Tone, { bg: string; text: string }> = {
  good: { bg: colors.selected, text: colors.primary },
  warning: { bg: '#FCEFD8', text: '#A85A00' },
  muted: { bg: '#EEF0EC', text: colors.textSecondary },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 72, padding: spacing.md },
  pressed: { backgroundColor: colors.selected },
  texts: { flex: 1 },
  title: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  details: { fontSize: 15, color: colors.textSecondary, marginTop: spacing.xs },
  badge: { borderRadius: 999, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs, marginLeft: spacing.sm },
  badgeText: { fontSize: 14, fontWeight: '700' },
  chevron: { fontSize: 26, color: colors.textSecondary, marginLeft: spacing.sm },
});
