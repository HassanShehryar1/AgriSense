import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppText from '../components/AppText';
import RecordCard from '../components/RecordCard';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/types';
import { listFields } from '../services/fieldService';
import { animalsApi, listMovements } from '../services/sprint2Service';
import type { Movement } from '../services/sprint2Service';
import { useSession } from '../session/SessionContext';
import { useSyncState } from '../storage/sync';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { formatDate, toIso } from '../utils/date';
import { formatQuantity } from '../utils/number';
import { errorKey, isSessionInvalid, joinDetails } from './records/shared';

// Stock history of one item (IM-04), newest first.
type Props = NativeStackScreenProps<RootStackParamList, 'StockHistory'>;

const SIGNS = { receive: '+', issue: '−', waste: '−', adjustment: '= ' } as const;

export default function StockHistoryScreen({ route }: Props) {
  const { item } = route.params;
  const { session, signOut } = useSession();
  const { t, isUrdu } = useLanguage();
  const token = session?.token;
  const { version } = useSyncState(); // load again when waiting records were sent
  const [rows, setRows] = useState<Movement[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const [movements, animals, fields] = await Promise.all([
        listMovements(token, item.id),
        animalsApi.list(token),
        listFields(token).catch(() => []), // names only; the history still shows
      ]);
      setNames(Object.fromEntries([...fields.map((f) => [f.id, f.name]), ...animals.map((a) => [a.id, a.tag_number])]));
      setRows(movements);
    } catch (e) {
      if (isSessionInvalid(e)) await signOut();
      else setError(t(errorKey(e)));
    }
  }, [token, item.id, signOut, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, version])
  );

  const target = (m: Movement) => {
    if (m.reference_type !== 'field' && m.reference_type !== 'animal') return null;
    const name = m.reference_id ? names[m.reference_id] : undefined;
    return name ? `${t(m.reference_type)}: ${name}` : t(m.reference_type);
  };

  return (
    <>
      <ScreenTitle titleKey="stockHistory" />
      <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <AppText style={styles.context}>
          {item.name} · {t('inStock')}: {formatQuantity(item.quantity)} {item.unit}
        </AppText>
        {error !== '' ? (
          <>
            <AppText style={styles.error}>⚠ {error}</AppText>
            <AppButton title={t('tryAgain')} onPress={load} />
          </>
        ) : rows === null ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : rows.length === 0 ? (
          <AppText style={styles.context}>{t('noRecords')}</AppText>
        ) : (
          rows.map((m) => (
            <RecordCard
              key={m.id}
              title={`${SIGNS[m.movement_type]}${formatQuantity(m.quantity)} ${item.unit}`}
              details={joinDetails(formatDate(toIso(new Date(m.created_at)), isUrdu), target(m), m.reason, m.waiting && `⏳ ${t('waiting')}`)}
              badge={t(m.movement_type)}
              tone={m.movement_type === 'waste' ? 'warning' : m.movement_type === 'adjustment' ? 'muted' : 'good'}
            />
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg },
  context: { fontSize: 16, color: colors.textSecondary, marginBottom: spacing.md },
  error: { fontSize: 16, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
});
