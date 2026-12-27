import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppText from '../components/AppText';
import LanguageToggle from '../components/LanguageToggle';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/types';
import { FieldError, listFields } from '../services/fieldService';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import type { Field } from '../types/field';
import { AREA_UNIT_KEYS, formatArea } from '../utils/area';
import { cropLabel } from '../utils/crop';
import { formatDate } from '../utils/date';

// AG-17 / PID5: list of the farm's fields (FM-02).
type Props = NativeStackScreenProps<RootStackParamList, 'Fields'>;

export default function FieldsScreen({ navigation }: Props) {
  const { session, signOut } = useSession();
  const { t, isUrdu, isRTL, rowDirection } = useLanguage();
  const token = session?.token;
  const canEdit = session?.user.role === 'owner' || session?.user.role === 'supervisor';

  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (pull = false) => {
      if (!token) return;
      if (pull) setRefreshing(true);
      setError('');
      try {
        setFields(await listFields(token));
      } catch (e) {
        if (e instanceof FieldError && e.message === 'SESSION_INVALID') {
          await signOutRef.current();
          return;
        }
        setError(
          e instanceof FieldError && e.message === 'NETWORK_ERROR'
            ? t('networkError')
            : t('somethingWrong')
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, t]
  );

  // Reload every time the screen is shown, e.g. after adding or editing a field
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const unit = fields[0]?.areaUnit;
  const totalArea = fields.reduce((sum, f) => sum + f.area, 0);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenTitle titleKey="fieldsTitle" action={<LanguageToggle />} />

      {error !== '' ? (
        <View style={styles.center}>
          <AppText style={styles.errorText}>⚠ {error}</AppText>
          <View style={styles.retry}>
            <AppButton title={t('tryAgain')} onPress={() => load()} />
          </View>
        </View>
      ) : (
        <FlatList
          data={fields}
          keyExtractor={(f) => f.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            fields.length > 0 && unit ? (
              <AppText style={styles.summary}>
                {fields.length} {t(fields.length === 1 ? 'fieldsCountOne' : 'fieldsCount')} · {formatArea(totalArea)}{' '}
                {t(AREA_UNIT_KEYS[unit])}
              </AppText>
            ) : undefined
          }
          ListEmptyComponent={<AppText style={styles.empty}>{t('fieldsEmpty')}</AppText>}
          renderItem={({ item }) => {
            const active = item.activeSeason;
            const areaText = `${formatArea(item.area)} ${t(AREA_UNIT_KEYS[item.areaUnit])}`;
            const sub = active
              ? `${cropLabel(active.crop, t)} · ${t('sown')} ${formatDate(active.startDate, isUrdu, false)}`
              : t('noActiveSeason');
            return (
              <Pressable
                style={({ pressed }) => [styles.card, { flexDirection: rowDirection }, pressed && styles.cardPressed]}
                onPress={() => navigation.navigate('FieldSeason', { fieldId: item.id })}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${areaText}, ${sub}`}
              >
                <View style={styles.cardText}>
                  <AppText style={styles.cardTitle}>
                    {item.name} · {areaText}
                  </AppText>
                  <AppText style={styles.cardSub}>{sub}</AppText>
                </View>
                <View style={[styles.badge, active && styles.badgeGrowing]}>
                  <AppText style={[styles.badgeText, active && styles.badgeTextGrowing]}>
                    {t(active ? 'statusGrowing' : 'statusEmpty')}
                  </AppText>
                </View>
                <AppText latin style={styles.chevron}>{isRTL ? '‹' : '›'}</AppText>
              </Pressable>
            );
          }}
        />
      )}

      {canEdit && error === '' && (
        <Pressable
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          onPress={() => navigation.navigate('FieldForm', {})}
          accessibilityRole="button"
          accessibilityLabel={t('addField')}
        >
          <AppText style={styles.fabText}>＋  {t('addField')}</AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  errorText: { fontSize: 16, fontWeight: '600', color: colors.error, textAlign: 'center' },
  retry: { width: '100%', marginTop: spacing.lg },
  list: { padding: spacing.lg, paddingBottom: 120 },
  summary: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  empty: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  card: {
    gap: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 72,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  cardPressed: { backgroundColor: colors.selected },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  cardSub: { fontSize: 15, color: colors.textSecondary, marginTop: spacing.xs },
  badge: {
    backgroundColor: '#ECECE8',
    borderRadius: 999,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  badgeText: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  badgeGrowing: { backgroundColor: colors.selected },
  badgeTextGrowing: { color: colors.primary },
  chevron: { fontSize: 26, color: colors.textSecondary },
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
