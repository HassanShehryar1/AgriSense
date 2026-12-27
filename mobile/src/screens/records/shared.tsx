import { Pressable, StyleSheet } from 'react-native';
import type { StringKey } from '../../i18n/strings';
import { RecordError } from '../../services/sprint2Service';
import type { Animal, AnimalGroup, AnimalStatus, HealthEvent, Shed, StockItem } from '../../services/sprint2Service';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import AppText from '../../components/AppText';

export type Records = {
  sheds: Shed[];
  groups: AnimalGroup[];
  animals: Animal[];
  stock: StockItem[];
  health: HealthEvent[];
};

export const EMPTY_RECORDS: Records = { sheds: [], groups: [], animals: [], stock: [], health: [] };

export const STATUS_KEYS: Record<AnimalStatus, StringKey> = {
  active: 'statusActive',
  sold: 'statusSold',
  deceased: 'statusDeceased',
  inactive: 'statusInactive',
};

/** `conflict` is what a 409 means on the form that is open */
export function errorKey(e: unknown, conflict: StringKey = 'alreadyArchived'): StringKey {
  switch (e instanceof RecordError ? e.code : '') {
    case 'NETWORK_ERROR':
      return 'networkError';
    case 'ACCESS_DENIED':
      return 'onlyOwnerSupervisorRecord';
    case 'CONFLICT':
      return conflict;
    case 'VALIDATION':
      return 'checkValues';
    default:
      return 'somethingWrong';
  }
}

export const isSessionInvalid = (e: unknown) => e instanceof RecordError && e.code === 'SESSION_INVALID';

/** Active rows, plus the linked one even if it was archived later, so an edit never drops it */
export function linkOptions<T extends { id: string; archived: boolean }>(
  rows: T[],
  label: (row: T) => string,
  linkedId?: string | null
) {
  return rows
    .filter((r) => !r.archived || r.id === linkedId)
    .map((r) => ({ value: r.id, label: label(r) }));
}

export const joinDetails = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** Figma "Add animal" button, bottom right */
export function AddButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]} onPress={onPress} accessibilityRole="button">
      <AppText style={styles.fabText}>＋  {title}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: 999,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  fabPressed: { backgroundColor: colors.primaryDark },
  fabText: { color: colors.surface, fontSize: 18, fontWeight: '700' },
});
