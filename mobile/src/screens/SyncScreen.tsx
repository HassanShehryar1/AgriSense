import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import AppButton from '../components/AppButton';
import AppText from '../components/AppText';
import ConfirmSheet from '../components/ConfirmSheet';
import RecordCard from '../components/RecordCard';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { LocalRecord } from '../storage/localStore';
import { syncQueue, useSyncState } from '../storage/sync';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import type { ActivityType } from '../types/activity';
import { ACTIVITY_TITLE_KEYS } from '../utils/activity';
import { formatDate, toIso } from '../utils/date';

// AG-39 / OS-02: records that are still on this phone. A record that the server did not
// accept stays here until the user decides, so nothing is lost silently.

type Payload = {
  activity_type?: ActivityType;
  feed_type?: string;
  event_type?: string;
  movement_type?: 'receive' | 'issue' | 'waste' | 'adjustment';
  quantity?: number;
};

function reasonKey(code: number | null): StringKey {
  if (code === 409) return 'rejectedArchived';
  if (code === 404) return 'rejectedMissing';
  return 'rejectedValues';
}

export default function SyncScreen() {
  const { t, isUrdu } = useLanguage();
  const { version } = useSyncState();
  const [records, setRecords] = useState<LocalRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<LocalRecord | null>(null);

  const load = useCallback(() => {
    syncQueue.listLocal().then(setRecords, () => {});
  }, []);
  useEffect(load, [load, version]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      // the record is still in the list, so the user can try again
    } finally {
      setBusy(false);
      load();
    }
  };

  const title = (r: LocalRecord) => {
    const p = r.payload as Payload;
    if (r.kind === 'activity' && p.activity_type) return t(ACTIVITY_TITLE_KEYS[p.activity_type]);
    if (r.kind === 'feeding') return `${t('feedingTitle')} · ${p.feed_type}`;
    if (r.kind === 'health') return `${t('healthTitle')} · ${p.event_type}`;
    return `${t('stockMovement')} · ${p.movement_type ? t(p.movement_type) : ''} ${p.quantity ?? ''}`.trim();
  };
  const made = (r: LocalRecord) => formatDate(toIso(new Date(r.createdAt)), isUrdu);

  const pending = records.filter((r) => r.status === 'pending');
  const rejected = records.filter((r) => r.status === 'rejected');

  return (
    <View style={styles.flex}>
      <ScreenTitle titleKey="syncTitle" />
      <ScrollView contentContainerStyle={styles.container}>
        {records.length === 0 && <AppText style={styles.hint}>✓ {t('allSynced')}</AppText>}

        {rejected.length > 0 && (
          <>
            <AppText style={styles.heading}>{t('notAccepted')}</AppText>
            {rejected.map((r) => (
              <RecordCard key={r.id} title={title(r)} details={made(r)} badge={t('notAccepted')} tone="warning">
                <View style={styles.problem}>
                  <AppText style={styles.reason}>{t(reasonKey(r.rejectCode))}</AppText>
                  {r.rejectReason && (
                    <AppText latin style={styles.serverReason}>
                      {r.rejectReason}
                    </AppText>
                  )}
                  <View style={styles.actions}>
                    <View style={styles.action}>
                      <AppButton title={t('tryAgain')} onPress={() => run(() => syncQueue.retry(r.id))} disabled={busy} />
                    </View>
                    <View style={styles.action}>
                      <AppButton title={t('delete')} variant="outline" onPress={() => setDeleting(r)} disabled={busy} />
                    </View>
                  </View>
                </View>
              </RecordCard>
            ))}
          </>
        )}

        {pending.length > 0 && (
          <>
            <AppText style={styles.heading}>{t('waiting')}</AppText>
            <AppText style={styles.hint}>{t('waitingHint')}</AppText>
            {pending.map((r) => (
              <RecordCard key={r.id} title={title(r)} details={made(r)} badge={t('waiting')} tone="muted" />
            ))}
            <AppButton title={t(busy ? 'sending' : 'syncNow')} onPress={() => run(syncQueue.flush)} disabled={busy} />
          </>
        )}
      </ScrollView>

      <ConfirmSheet
        visible={deleting !== null}
        title={t('deleteRecordTitle')}
        body={t('deleteRecordBody')}
        confirmLabel={t('delete')}
        onConfirm={() => {
          const id = deleting?.id;
          setDeleting(null);
          if (id) run(() => syncQueue.remove(id));
        }}
        onClose={() => setDeleting(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xl },
  heading: { fontSize: 19, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.sm, marginTop: spacing.sm },
  hint: { fontSize: 15, color: colors.textSecondary, marginBottom: spacing.md },
  problem: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  reason: { fontSize: 15, fontWeight: '600', color: colors.error },
  serverReason: { fontSize: 14, color: colors.textSecondary, marginTop: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1 },
});
