import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppText from '../components/AppText';
import ConfirmSheet from '../components/ConfirmSheet';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/types';
import { FieldError, getField } from '../services/fieldService';
import { ActivityError, getSeasonYield, listActivities } from '../services/activityService';
import { archiveSeason, listSeasons, SeasonError } from '../services/seasonService';
import { useSession } from '../session/SessionContext';
import { useSyncState } from '../storage/sync';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import type { Activity, SeasonYield } from '../types/activity';
import type { Field } from '../types/field';
import type { Season } from '../types/season';
import { ACTIVITY_TITLE_KEYS, activityDetail, unitLabel } from '../utils/activity';
import { AREA_UNIT_KEYS, formatArea } from '../utils/area';
import { cropLabel } from '../utils/crop';
import { formatDate, todayIso } from '../utils/date';
import { formatRupees } from '../utils/format';

// AG-19 / PID6 "Crop season detail": the field's active season, or an empty
// state with "Create season". Owner/supervisor can archive the active season
// (AG-20 / FM-05, Figma "PID6 · Archive season"). The operations timeline,
// "Add operation" and "Cost so far" come from AG-22; "Harvest" and the Yield
// row from AG-23. Scouting notes come later.
type Props = NativeStackScreenProps<RootStackParamList, 'FieldSeason'>;

export default function FieldSeasonScreen({ navigation, route }: Props) {
  const { fieldId } = route.params;
  const { session, signOut } = useSession();
  const { t, lang, isUrdu, rowDirection } = useLanguage();
  const token = session?.token;
  const { version } = useSyncState(); // load again when waiting records were sent
  const canEdit = session?.user.role === 'owner' || session?.user.role === 'supervisor';

  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [field, setField] = useState<Field | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [seasonYield, setSeasonYield] = useState<SeasonYield | null>(null);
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
        const current = s.find((x) => x.isActive);
        const [acts, totals] = current
          ? await Promise.all([listActivities(token, current.id), getSeasonYield(token, current.id)])
          : [[], null];
        setField(f);
        setSeasons(s);
        setActivities(acts);
        setSeasonYield(totals);
      } catch (e) {
        if (e instanceof Error && e.message === 'SESSION_INVALID') {
          await signOutRef.current();
          return;
        }
        const known = e instanceof FieldError || e instanceof SeasonError || e instanceof ActivityError;
        const notFound = known && e.message === 'NOT_FOUND';
        const offline = known && e.message === 'NETWORK_ERROR';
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
    }, [load, version])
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
        <AppText style={styles.errorText}>⚠ {error}</AppText>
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
              <AppText style={styles.pillText}>{t('archive')}</AppText>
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
            {/* Figma: Variety · Sown · Area, then "Cost so far" (total of the season's
                operation costs, from AG-21). Season dates are shown too. */}
            <View style={styles.card}>
              <View style={[styles.statsRow, { flexDirection: rowDirection }]}>
                <Stat label={t('variety')} value={active.variety ?? '—'} />
                <Stat label={t('sown')} value={formatDate(active.startDate, isUrdu, false)} />
                <Stat label={t('area')} value={areaText} />
              </View>
              <View style={styles.divider} />
              <View style={[styles.seasonRow, { flexDirection: rowDirection }]}>
                <AppText style={styles.statLabel}>{t('season')}</AppText>
                <AppText style={styles.seasonValue}>
                  {t(active.seasonType)} · {formatDate(active.startDate, isUrdu)} –{' '}
                  {formatDate(active.endDate, isUrdu)}
                </AppText>
              </View>
              <View style={[styles.seasonRow, styles.costRow, { flexDirection: rowDirection }]}>
                <AppText style={styles.costLabel}>{t('costSoFar')}</AppText>
                <AppText style={styles.costValue}>
                  {formatRupees(seasonYield?.totalCostPkr ?? 0, lang, t('currencyRs'))}
                </AppText>
              </View>
              {seasonYield && seasonYield.harvests > 0 && seasonYield.yieldPerArea !== null && (
                <View style={[styles.seasonRow, styles.costRow, { flexDirection: rowDirection }]}>
                  <AppText style={styles.costLabel}>{t('yieldLabel')}</AppText>
                  <AppText style={styles.yieldValue}>
                    {seasonYield.yieldPerArea} {unitLabel(seasonYield.yieldUnit, t)} ·{' '}
                    {seasonYield.totalQuantity} {unitLabel(seasonYield.quantityUnit, t)} {t('total')}
                  </AppText>
                </View>
              )}
            </View>

            <View style={[styles.sectionRow, styles.sectionRowSplit, { flexDirection: rowDirection }]}>
              <AppText style={styles.section}>{t('operations')}</AppText>
              <AppText style={styles.doneCount}>
                {activities.filter((a) => a.date <= today).length} {t('doneCount')}
              </AppText>
            </View>
            <View style={styles.card}>
              {activities.length === 0 ? (
                <AppText style={styles.emptyText}>{t('noOperations')}</AppText>
              ) : (
                activities.map((a, i) => {
                  const planned = a.date > today;
                  const last = i === activities.length - 1;
                  return (
                    <View key={a.id} style={{ flexDirection: rowDirection }}>
                      <View style={styles.rail}>
                        <View style={[styles.dot, planned && styles.dotPlanned]} />
                        {!last && <View style={styles.railLine} />}
                      </View>
                      <View style={[styles.timelineText, !last && styles.timelineGap]}>
                        <AppText style={styles.timelineTitle}>{t(ACTIVITY_TITLE_KEYS[a.type])}</AppText>
                        <AppText style={styles.timelineSub}>
                          {planned ? `${t('planned')} · ` : ''}
                          {activityDetail(a, t, isUrdu)}
                        </AppText>
                        {a.waiting && <AppText style={styles.waiting}>⏳ {t('waiting')}</AppText>}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
            {canEdit && (
              <View style={[styles.addRow, { flexDirection: rowDirection }]}>
                <View style={styles.addMain}>
                  <AppButton
                    title={`＋ ${t('addOperation')}`}
                    onPress={() =>
                      navigation.navigate('AddOperation', {
                        seasonId: active.id,
                        context: `${field.name} · ${cropLabel(active.crop, t)} · ${seasonLabel(active, t)}`,
                        seasonVariety: active.variety,
                      })
                    }
                  />
                </View>
                <View style={styles.addSide}>
                  <AppButton
                    title={`＋ ${t('recordHarvest')}`}
                    variant="outline"
                    onPress={() =>
                      navigation.navigate('Harvest', {
                        seasonId: active.id,
                        context: `${field.name} · ${cropLabel(active.crop, t)} · ${areaText}`,
                        fieldArea: field.area,
                        areaUnit: field.areaUnit,
                      })
                    }
                  />
                </View>
              </View>
            )}
          </>
        ) : (
          <View style={styles.card}>
            <AppText style={styles.cardTitle}>{t('noActiveSeasonOnField')}</AppText>
            <AppText style={styles.emptyText}>{areaText}</AppText>
          </View>
        )}

        {others.length > 0 && (
          <>
            <AppText style={[styles.section, styles.sectionGap]}>{t('otherSeasons')}</AppText>
            {others.map((s) => (
              <View key={s.id} style={[styles.otherRow, { flexDirection: rowDirection }]}>
                <View style={styles.flexText}>
                  <AppText style={styles.otherTitle}>
                    {cropLabel(s.crop, t)} · {t(s.seasonType)}
                  </AppText>
                  <AppText style={styles.otherSub}>
                    {formatDate(s.startDate, isUrdu)} – {formatDate(s.endDate, isUrdu)}
                  </AppText>
                </View>
                <View style={styles.badge}>
                  <AppText style={styles.badgeText}>{t(s.startDate > today ? 'upcoming' : 'ended')}</AppText>
                </View>
              </View>
            ))}
          </>
        )}

        {canEdit && (
          <View style={[styles.actions, { flexDirection: rowDirection }]}>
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
      <AppText style={styles.statLabel}>{label}</AppText>
      <AppText style={styles.statValue} numberOfLines={2}>
        {value}
      </AppText>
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
  statsRow: { marginHorizontal: -spacing.xs },
  stat: { flex: 1, paddingHorizontal: spacing.xs },
  statLabel: { fontSize: 14, color: colors.textSecondary },
  statValue: { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.xs },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  seasonRow: { gap: spacing.sm, justifyContent: 'space-between', alignItems: 'center' },
  seasonValue: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, flexShrink: 1, textAlign: 'right' },
  sectionRow: { marginTop: spacing.lg, marginBottom: spacing.sm },
  section: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  sectionGap: { marginTop: spacing.lg, marginBottom: spacing.sm },
  emptyText: { fontSize: 15, color: colors.textSecondary, marginTop: spacing.xs },
  costRow: { marginTop: spacing.sm },
  costLabel: { fontSize: 15, color: colors.textSecondary },
  costValue: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
  sectionRowSplit: { gap: spacing.sm, justifyContent: 'space-between', alignItems: 'baseline' },
  doneCount: { fontSize: 15, color: colors.textSecondary },
  rail: { width: 28, alignItems: 'center' },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    marginTop: 3,
  },
  dotPlanned: { backgroundColor: colors.selected, borderWidth: 2, borderColor: colors.textSecondary },
  railLine: { flex: 1, width: 2, backgroundColor: colors.primary, marginVertical: 2 },
  timelineText: { flex: 1, marginHorizontal: spacing.sm },
  timelineGap: { paddingBottom: spacing.md },
  timelineTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  waiting: { fontSize: 14, fontWeight: '600', color: '#A85A00', marginTop: 2 },
  timelineSub: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  addRow: { marginTop: spacing.md, marginHorizontal: -spacing.xs },
  addMain: { flex: 3, marginHorizontal: spacing.xs },
  addSide: { flex: 2, marginHorizontal: spacing.xs },
  yieldValue: { fontSize: 15, fontWeight: '700', color: colors.primary, flexShrink: 1, textAlign: 'right' },
  otherRow: {
    gap: spacing.sm,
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
  },
  badgeText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  pill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
  },
  pillPressed: { backgroundColor: colors.selected },
  pillText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  actions: { marginTop: spacing.lg, marginHorizontal: -spacing.xs },
  action: { flex: 1, marginHorizontal: spacing.xs },
});
