import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import ChipRow from '../components/ChipRow';
import RecordCard from '../components/RecordCard';
import ScreenTitle from '../components/ScreenTitle';
import SelectField from '../components/SelectField';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { RootStackParamList } from '../navigation/types';
import { animalsApi, groupsApi, listHealth, shedsApi, stockApi } from '../services/sprint2Service';
import type { Animal } from '../services/sprint2Service';
import { useSession } from '../session/SessionContext';
import { useSyncState } from '../storage/sync';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { formatDate } from '../utils/date';
import { formatQuantity } from '../utils/number';
import FeedingForm from './records/FeedingForm';
import { AddButton, EMPTY_RECORDS, errorKey, isSessionInvalid, joinDetails, linkOptions, STATUS_KEYS } from './records/shared';

// Dairy records (PID10 Animals, PID12 Feeding, PID13 Health, sheds and groups) and
// the stock list. Home opens this screen with tab 'dairy' or 'inventory'.
type Props = NativeStackScreenProps<RootStackParamList, 'Sprint2Records'>;
type Tab = 'animals' | 'setup' | 'feeding' | 'health' | 'stock';

const TITLES: Record<Tab, StringKey> = {
  animals: 'animalsTitle',
  setup: 'setupTitle',
  feeding: 'feedingTitle',
  health: 'healthTitle',
  stock: 'menuInventory',
};

export default function Sprint2RecordsScreen({ navigation, route }: Props) {
  const { session, signOut } = useSession();
  const { t, isUrdu } = useLanguage();
  const token = session?.token;
  const { version } = useSyncState(); // load again when waiting records were sent
  const canEdit = session?.user.role === 'owner' || session?.user.role === 'supervisor';
  const inventory = route.params?.tab === 'inventory';

  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [tab, setTab] = useState<Tab>(inventory ? 'stock' : 'animals');
  const [view, setView] = useState<'all' | 'archived'>('all');
  const [search, setSearch] = useState('');
  const [healthAnimalId, setHealthAnimalId] = useState('');
  const [records, setRecords] = useState(EMPTY_RECORDS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      if (inventory) {
        setRecords({ ...EMPTY_RECORDS, stock: await stockApi.list(token) });
      } else {
        const [sheds, groups, animals, health] = await Promise.all([
          shedsApi.list(token),
          groupsApi.list(token),
          animalsApi.list(token),
          listHealth(token),
        ]);
        setRecords({ ...EMPTY_RECORDS, sheds, groups, animals, health });
      }
    } catch (e) {
      if (isSessionInvalid(e)) await signOutRef.current();
      else setError(t(errorKey(e)));
    } finally {
      setLoading(false);
    }
  }, [token, inventory, t]);

  // Reload every time the screen is shown, e.g. after saving a form
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, version])
  );

  const { sheds, groups, animals, stock, health } = records;
  const nameOf = (rows: { id: string; name: string }[], id: string | null) => rows.find((r) => r.id === id)?.name;
  const animalDetails = (a: Animal) => joinDetails(a.breed, nameOf(groups, a.group_id), nameOf(sheds, a.shed_id));
  const inView = <T extends { archived: boolean }>(rows: T[]) => rows.filter((r) => r.archived === (view === 'archived'));
  const nothing = <AppText style={styles.empty}>{t('noRecords')}</AppText>;

  const viewChips = (rows: { archived: boolean }[]) => {
    const archived = rows.filter((r) => r.archived).length;
    return (
      <ChipRow
        options={[
          { value: 'all', label: `${t('all')} ${rows.length - archived}` },
          { value: 'archived', label: `${t('archived')} ${archived}` },
        ]}
        value={view}
        onChange={setView}
      />
    );
  };

  const shownAnimals = inView(animals).filter((a) => a.tag_number.toLowerCase().includes(search.trim().toLowerCase()));
  const healthAnimal = animals.find((a) => a.id === healthAnimalId);
  const healthEvents = health.filter((h) => h.animal_id === healthAnimalId);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenTitle titleKey={TITLES[tab]} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {!inventory && (
          <ChipRow
            options={(['animals', 'setup', ...(canEdit ? ['feeding'] : []), 'health'] as Tab[]).map((value) => ({
              value,
              label: t(TITLES[value]),
            }))}
            value={tab}
            onChange={setTab}
          />
        )}

        {error !== '' ? (
          <>
            <AppText style={styles.error}>⚠ {error}</AppText>
            <AppButton title={t('tryAgain')} onPress={load} />
          </>
        ) : (
          <>
            {tab === 'animals' && (
              <>
                <AppInput label={t('searchByTag')} value={search} onChangeText={setSearch} />
                {viewChips(animals)}
                {shownAnimals.length === 0 && nothing}
                {shownAnimals.map((a) => (
                  <RecordCard
                    key={a.id}
                    title={a.tag_number}
                    details={animalDetails(a)}
                    badge={t(STATUS_KEYS[a.status])}
                    tone={a.status === 'active' ? 'good' : 'muted'}
                    onPress={canEdit ? () => navigation.navigate('RecordForm', { kind: 'animal', record: a }) : undefined}
                  />
                ))}
              </>
            )}

            {tab === 'setup' && (
              <>
                {viewChips([...sheds, ...groups])}
                <AppText style={styles.heading}>{t('sheds')}</AppText>
                {inView(sheds).length === 0 && nothing}
                {inView(sheds).map((s) => (
                  <RecordCard
                    key={s.id}
                    title={s.name}
                    details={s.capacity ? `${t('capacity')}: ${s.capacity}` : undefined}
                    onPress={canEdit ? () => navigation.navigate('RecordForm', { kind: 'shed', record: s }) : undefined}
                  />
                ))}
                {canEdit && (
                  <AppButton title={t('addShed')} variant="outline" onPress={() => navigation.navigate('RecordForm', { kind: 'shed' })} />
                )}
                <AppText style={styles.heading}>{t('groups')}</AppText>
                {inView(groups).length === 0 && nothing}
                {inView(groups).map((g) => (
                  <RecordCard
                    key={g.id}
                    title={g.name}
                    details={joinDetails(nameOf(sheds, g.shed_id), g.purpose)}
                    onPress={canEdit ? () => navigation.navigate('RecordForm', { kind: 'group', record: g }) : undefined}
                  />
                ))}
                {canEdit && (
                  <AppButton title={t('addGroup')} variant="outline" onPress={() => navigation.navigate('RecordForm', { kind: 'group' })} />
                )}
              </>
            )}

            {tab === 'feeding' && <FeedingForm records={records} />}

            {tab === 'health' && (
              <>
                <SelectField
                  label={t('animal')}
                  value={healthAnimalId}
                  options={linkOptions(animals, (a) => a.tag_number, healthAnimalId)}
                  onChange={setHealthAnimalId}
                  placeholder={t('select')}
                />
                {!healthAnimal ? (
                  <AppText style={styles.empty}>{t('chooseAnimalFirst')}</AppText>
                ) : (
                  <>
                    <RecordCard title={healthAnimal.tag_number} details={animalDetails(healthAnimal)} badge={t(STATUS_KEYS[healthAnimal.status])} />
                    <AppText style={styles.heading}>{t('healthEvents')}</AppText>
                    {healthEvents.length === 0 && nothing}
                    {healthEvents.map((h) => (
                      <RecordCard
                        key={h.id}
                        title={h.event_type}
                        details={joinDetails(formatDate(h.event_date, isUrdu), h.treatment, h.notes)}
                        badge={h.waiting ? `⏳ ${t('waiting')}` : undefined}
                        tone="warning"
                      />
                    ))}
                  </>
                )}
              </>
            )}

            {tab === 'stock' && (
              <>
                {viewChips(stock)}
                {inView(stock).length === 0 && nothing}
                {inView(stock).map((i) => (
                  <RecordCard
                    key={i.id}
                    title={i.name}
                    details={joinDetails(i.category, `${formatQuantity(i.quantity)} ${i.unit}`)}
                    badge={i.low_stock ? t('lowStock') : undefined}
                    tone="warning"
                  >
                    <View style={styles.history}>
                      <AppButton title={t('stockHistory')} variant="outline" onPress={() => navigation.navigate('StockHistory', { item: i })} />
                    </View>
                    {canEdit && (
                      <View style={styles.actions}>
                        {!i.archived && (
                          <View style={styles.actionWide}>
                            <AppButton title={t('stockMovement')} onPress={() => navigation.navigate('RecordForm', { kind: 'movement', record: i })} />
                          </View>
                        )}
                        <View style={styles.action}>
                          <AppButton
                            title={t(i.archived ? 'restore' : 'edit')}
                            variant="outline"
                            onPress={() => navigation.navigate('RecordForm', { kind: 'stock', record: i })}
                          />
                        </View>
                      </View>
                    )}
                  </RecordCard>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {canEdit && error === '' && tab === 'animals' && (
        <AddButton title={t('addAnimal')} onPress={() => navigation.navigate('RecordForm', { kind: 'animal' })} />
      )}
      {canEdit && error === '' && tab === 'stock' && (
        <AddButton title={t('addStockItem')} onPress={() => navigation.navigate('RecordForm', { kind: 'stock' })} />
      )}
      {canEdit && error === '' && tab === 'health' && healthAnimal && (
        <AddButton title={t('addHealthEvent')} onPress={() => navigation.navigate('RecordForm', { kind: 'health', record: healthAnimal })} />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: 120 },
  heading: { fontSize: 19, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.md, marginBottom: spacing.md },
  empty: { fontSize: 16, color: colors.textSecondary, marginBottom: spacing.md },
  error: { fontSize: 16, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
  history: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  actionWide: { flex: 2 },
  action: { flex: 1 },
});
