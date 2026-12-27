import { useState } from 'react';
import type { ReactNode } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import AppText from './AppText';

// Figma "select" box: label, white box with the value and a › arrow.
// Tapping it opens `children` (a list or calendar) in a bottom sheet.

type BoxProps = {
  label: string;
  value: string;
  placeholder?: string;
  error?: string;
  onPress: () => void;
};

export function SelectBox({ label, value, placeholder, error, onPress }: BoxProps) {
  const { rowDirection, isRTL } = useLanguage();
  return (
    <View style={styles.wrapper}>
      <AppText style={styles.label}>{label}</AppText>
      <Pressable
        style={[styles.box, { flexDirection: rowDirection }, error ? styles.boxError : null]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder || ''}`}
      >
        <AppText style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value || placeholder}
        </AppText>
        <AppText latin style={styles.chevron}>{isRTL ? '‹' : '›'}</AppText>
      </Pressable>
      {error ? <AppText style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

export function BottomSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <AppText style={styles.sheetTitle}>{title}</AppText>
        {children}
      </View>
    </Modal>
  );
}

type Option = { value: string; label: string };

type SelectProps = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
};

export default function SelectField({ label, value, options, onChange, placeholder, error }: SelectProps) {
  const { rowDirection } = useLanguage();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <>
      <SelectBox
        label={label}
        value={selected?.label ?? ''}
        placeholder={placeholder}
        error={error}
        onPress={() => setOpen(true)}
      />
      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <FlatList
          data={options}
          keyExtractor={(o) => o.value}
          style={styles.list}
          renderItem={({ item }) => {
            const isSelected = item.value === value;
            return (
              <Pressable
                style={[styles.row, { flexDirection: rowDirection }, isSelected && styles.rowSelected]}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <AppText style={[styles.rowText, isSelected && styles.rowTextSelected]}>
                  {item.label}
                </AppText>
                {isSelected && <AppText latin style={styles.tick}>✓</AppText>}
              </Pressable>
            );
          }}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  box: {
    gap: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 56,
  },
  boxError: { borderColor: colors.error },
  value: { flex: 1, fontSize: 17, color: colors.textPrimary },
  placeholder: { color: '#9AA09B' },
  chevron: { fontSize: 26, color: colors.textSecondary },
  error: { color: colors.error, fontSize: 13, marginTop: spacing.xs },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '75%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  list: { flexGrow: 0 },
  row: {
    gap: spacing.sm,
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  rowSelected: { backgroundColor: colors.selected },
  rowText: { flex: 1, fontSize: 17, color: colors.textPrimary },
  rowTextSelected: { fontWeight: '700', color: colors.primary },
  tick: { fontSize: 18, fontWeight: '800', color: colors.primary },
});
