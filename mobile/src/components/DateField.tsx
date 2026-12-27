import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { formatDate, fromIso, monthName, toIso } from '../utils/date';
import AppButton from './AppButton';
import AppText from './AppText';
import { BottomSheet, SelectBox } from './SelectField';

// Date box in the Figma style; opens a simple month calendar.
// Built with plain React Native (no extra native package needed).

type Props = {
  label: string;
  value: string; // 'YYYY-MM-DD'
  onChange: (iso: string) => void;
  error?: string;
  placeholder?: string; // shown while value is ''
  optional?: boolean; // adds a Clear button
  maxDate?: string; // later days cannot be picked
};

const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const WEEKDAYS_UR = ['پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ', 'اتوار'];

export default function DateField({ label, value, onChange, error, placeholder, optional, maxDate }: Props) {
  const { t, isUrdu } = useLanguage();
  const [open, setOpen] = useState(false);
  const selected = value ? fromIso(value) : new Date();
  const [month, setMonth] = useState(new Date(selected.getFullYear(), selected.getMonth(), 1));

  const openSheet = () => {
    setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
    setOpen(true);
  };
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  // Monday-first grid with blanks before the 1st
  const firstWeekday = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <>
      <SelectBox label={label} value={value ? formatDate(value, isUrdu) : ''} placeholder={placeholder} error={error} onPress={openSheet} />
      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={styles.monthRow}>
          <Pressable style={styles.arrow} onPress={() => shift(-12)} accessibilityLabel="Previous year">
            <AppText latin style={styles.arrowText}>«</AppText>
          </Pressable>
          <Pressable style={styles.arrow} onPress={() => shift(-1)} accessibilityLabel="Previous month">
            <AppText latin style={styles.arrowText}>‹</AppText>
          </Pressable>
          <AppText style={styles.monthTitle}>
            {monthName(month.getMonth(), isUrdu)} {month.getFullYear()}
          </AppText>
          <Pressable style={styles.arrow} onPress={() => shift(1)} accessibilityLabel="Next month">
            <AppText latin style={styles.arrowText}>›</AppText>
          </Pressable>
          <Pressable style={styles.arrow} onPress={() => shift(12)} accessibilityLabel="Next year">
            <AppText latin style={styles.arrowText}>»</AppText>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {(isUrdu ? WEEKDAYS_UR : WEEKDAYS_EN).map((d) => (
            <AppText key={d} style={styles.weekday}>
              {d}
            </AppText>
          ))}
          {cells.map((day, i) => {
            if (day === null) return <View key={`b${i}`} style={styles.cell} />;
            const iso = toIso(new Date(month.getFullYear(), month.getMonth(), day));
            const isSelected = iso === value;
            const tooLate = !!maxDate && iso > maxDate;
            return (
              <Pressable
                key={iso}
                style={[styles.cell, isSelected && styles.cellSelected, tooLate && { opacity: 0.3 }]}
                disabled={tooLate}
                onPress={() => {
                  onChange(iso);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel={formatDate(iso, isUrdu)}
                accessibilityState={{ selected: isSelected }}
              >
                <AppText latin style={[styles.dayText, isSelected && styles.dayTextSelected]}>{day}</AppText>
              </Pressable>
            );
          })}
        </View>
        {optional && value ? (
          <AppButton
            title={t('clearDate')}
            variant="outline"
            onPress={() => {
              onChange('');
              setOpen(false);
            }}
          />
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  arrow: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.selected,
  },
  arrowText: { fontSize: 28, color: colors.primary, fontWeight: '700' },
  monthTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    paddingVertical: spacing.sm,
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  cellSelected: { backgroundColor: colors.primary },
  dayText: { fontSize: 16, color: colors.textPrimary },
  dayTextSelected: { color: colors.surface, fontWeight: '800' },
});
