import { Pressable, StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import AppText from './AppText';

// Figma PID10 filter chips; they wrap onto a second line instead of being squeezed.
type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export default function ChipRow<T extends string>({ options, value, onChange }: Props<T>) {
  const { rowDirection } = useLanguage();
  return (
    <View style={[styles.row, { flexDirection: rowDirection }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            style={[styles.chip, selected && styles.selected]}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <AppText style={[styles.text, selected && styles.textSelected]}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.selected, borderColor: colors.primary },
  text: { fontSize: 15, fontWeight: '500', color: colors.textPrimary },
  textSelected: { fontWeight: '700', color: colors.primary },
});
