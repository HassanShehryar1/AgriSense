import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import ConfirmSheet from '../components/ConfirmSheet';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/types';
import { FieldError, getField } from '../services/fieldService';
import { archiveSeason, listSeasons, SeasonError } from '../services/seasonService';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import type { Field } from '../types/field';
import type { Season } from '../types/season';
import { AREA_UNIT_KEYS, formatArea } from '../utils/area';
import { cropLabel } from '../utils/crop';
import { formatDate, todayIso } from '../utils/date';

// AG-19 / PID6 "Crop season detail": the field's active season, or an empty
// state with "Create season". Owner/supervisor can archive the active season
// (AG-20 / FM-05, Figma "PID6 · Archive season"). Operations (AG-22),
// costs and scouting notes come later.
type Props = NativeStackScreenProps<RootStackParamList, 'FieldSeason'>;

export default function FieldSeasonScreen({ navigation, route }: Props) {
  const { fieldId } = route.params;
  const { session, signOut } = useSession();
  const { t, isUrdu } = useLanguage();
  const token = session?.token;
  const canEdit = session?.user.role === 'owner' || session?.user.role === 'supervisor';

  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [field, setField] = useState<Field | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState('');

  const load = useCallback(
    async (pull = false) => {
      if (!token) return;
      if (pull) setRefreshing(true);
      setError('');
      try {
        const [f, s] = await Promise.all([getField(token, fieldId), listSeasons(token, fieldId)]);
        setField(f);
        setSeasons(s);
      } catch (e) {
        if (e instanceof Error && e.message === 'SESSION_INVALID') {
          await signOutRef.current();
          return;
        }
        const notFound =
          (e instanceof FieldError || e instanceof SeasonError) && e.message === 'NOT_FOUND';
        const offline =
          (e instanceof FieldError || e instanceof SeasonError) && e.message === 'NETWORK_ERROR';
        setError(t(notFound ? 'fieldNotFound' : offline ? 'networkError' : 'somethingWrong'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, fieldId, t]
  );

  // Reload when shown again, e.g. after creating a season or editing the field
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !field) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>⚠ {error}</Text>
        <View style={styles.retry}>
          <AppButton title={t('tryAgain')} onPress={() => load()} />
        </View>
      </View>
    );
  }

  const active = seasons.find((s) => s.isActive) ?? null;

  const handleArchive = async () => {
    if (!token || !active) return;
    setArchiving(true);
    setArchiveError('');
    try {
      await archiveSeason(token, active.id);
      setConfirmOpen(false);
      await load(); // the field now shows "No active season"
    } catch (e) {
      if (e instanceof SeasonError && e.message === 'SESSION_INVALID') {
        await signOutRef.current();
        return;
      }
      setArchiveError(
        t(e instanceof SeasonError && e.message === 'NETWORK_ERROR' ? 'networkError' : 'somethingWrong')
      );
    } finally {
      setArchiving(false);
    }
  };
  const others = seasons.filter((s) => s !== active);
  const today = todayIso();
  const areaText = `${formatArea(field.area)} ${t(AREA_UNIT_KEYS[field.areaUnit])}`;
  const title = active ? `${field.name} · ${cropLabel(active.crop, t)}` : field.name;

  return (
    <View style={styles.flex}>
      <ScreenTitle
        titleKey="seasonDetail"
        title={title}
        action={
          canEdit && active ? (
            <Pressable
              style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
              onPress={() => {
                setArchiveError('');
                setConfirmOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('archiveSeason')}
            >
              <Text style={styles.pillText}>{t('archive')}</Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />
        }
      >
        {active ? (
          <>
            {/* Figma: Variety · Sown · Area, then a second row. "Cost so far" needs the
                cost records from later tasks, so this row shows the season dates. */}
            <View style={styles.card}>
              <View style={styles.statsRow}>
                <Stat label={t('variety')} value={active.variety ?? '—'} />
                <Stat label={t('sown')} value={formatDate(active.startDate, isUrdu, false)} />
                <Stat label={t('area')} value={areaText} />
              </View>
              <View style={styles.divider} />
              <View style={styles.seasonRow}>
                <Text style={styles.statLabel}>{t('season')}</Text>
                <Text style={styles.seasonValue}>
                  {t(active.seasonType)} · {formatDate(active.startDate, isUrdu)} –{' '}
                  {formatDate(active.endDate, isUrdu)}
                </Text>
              </View>
            </View>

            <View style={styles.sectionRow}>
              <Text style={styles.section}>{t('operations')}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.emptyText}>{t('noOperations')}</Text>
            </View>
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('noActiveSeasonOnField')}</Text>
            <Text style={styles.emptyText}>{areaText}</Text>
          </View>
        )}

        {others.length > 0 && (
          <>
            <Text style={[styles.section, styles.sectionGap]}>{t('otherSeasons')}</Text>
            {others.map((s) => (
              <View key={s.id} style={styles.otherRow}>
                <View style={styles.flexText}>
                  <Text style={styles.otherTitle}>
                    {cropLabel(s.crop, t)} · {t(s.seasonType)}
                  </Text>
                  <Text style={styles.otherSub}>
                    {formatDate(s.startDate, isUrdu)} – {formatDate(s.endDate, isUrdu)}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{t(s.startDate > today ? 'upcoming' : 'ended')}</Text>
                </View>
              </View>
            ))}
          </>
        )}

        {canEdit && (
          <View style={styles.actions}>
            <View style={styles.action}>
              <AppButton
                title={`＋ ${t(active ? 'newSeason' : 'createSeason')}`}
                variant={active ? 'outline' : 'primary'}
                onPress={() =>
                  navigation.navigate('SeasonForm', {
                    fieldId: field.id,
                    fieldLabel: `${field.name} · ${areaText}`,
                  })
                }
              />
            </View>
            <View style={styles.action}>
              <AppButton
                title={t('editField')}
                variant="outline"
                onPress={() => navigation.navigate('FieldForm', { fieldId: field.id })}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {active && (
        <ConfirmSheet
          visible={confirmOpen}
          title={t('archiveSeasonTitle')}
          body={t('archiveSeasonBody').replace(
            '{name}',
            `${field.name} · ${cropLabel(active.crop, t)} (${seasonLabel(active, t)})`
          )}
          confirmLabel={t('archiveSeason')}
          busy={archiving}
          error={archiveError}
          onConfirm={handleArchive}
          onClose={() => setConfirmOpen(false)}
        />
      )}
    </View>
  );
}

// "Rabi 2026–27" or "Kharif 2027"
function seasonLabel(s: Season, t: (k: 'rabi' | 'kharif') => string): string {
  const start = Number(s.startDate.slice(0, 4));
  const end = Number(s.endDate.slice(0, 4));
  const years = end > start ? `${start}–${String(end).slice(2)}` : `${start}`;
  return `${t(s.seasonType)} ${years}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  flexText: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  errorText: { fontSize: 16, fontWeight: '600', color: colors.error, textAlign: 'center' },
  retry: { width: '100%', marginTop: spacing.lg },
  container: { padding: spacing.lg, paddingBottom: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  statsRow: { flexDirection: 'row' },
  stat: { flex: 1, paddingRight: spacing.sm },
  statLabel: { fontSize: 14, color: colors.textSecondary },
  statValue: { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.xs },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  seasonRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  seasonValue: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, flexShrink: 1, textAlign: 'right' },
  sectionRow: { marginTop: spacing.lg, marginBottom: spacing.sm },
  section: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  sectionGap: { marginTop: spacing.lg, marginBottom: spacing.sm },
  emptyText: { fontSize: 15, color: colors.textSecondary, marginTop: spacing.xs },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  otherTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  otherSub: { fontSize: 14, color: colors.textSecondary, marginTop: spacing.xs },
  badge: {
    backgroundColor: '#ECECE8',
    borderRadius: 999,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    marginLeft: spacing.sm,
  },
  badgeText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  pill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    marginLeft: spacing.sm,
    backgroundColor: colors.surface,
  },
  pillPressed: { backgroundColor: colors.selected },
  pillText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  actions: { flexDirection: 'row', marginTop: spacing.lg, marginHorizontal: -spacing.xs },
  action: { flex: 1, marginHorizontal: spacing.xs },
});
