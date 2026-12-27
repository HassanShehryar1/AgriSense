import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import DateField from '../components/DateField';
import OptionPicker from '../components/OptionPicker';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { RootStackParamList } from '../navigation/types';
import { ActivityError, createActivity } from '../services/activityService';
import { getFarm } from '../services/farmService';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import type { WaterSource } from '../types/activity';
import type { AreaUnit } from '../types/farm';
import { AREA_UNIT_ONE_KEYS } from '../utils/activity';
import { todayIso } from '../utils/date';

// AG-22 / PID7 "Add operation": Planting (land preparation or sowing) and
// Irrigation (CR-01, CR-02). Fertiliser and spraying (CR-03, CR-04) and harvest
// (AG-23, PID8) are separate tasks, so only these two tabs are shown for now.
type Props = NativeStackScreenProps<RootStackParamList, 'AddOperation'>;

type Tab = 'planting' | 'irrigation';
type PlantingKind = 'land_preparation' | 'sowing';

function errorKey(e: unknown): StringKey {
  if (e instanceof ActivityError) {
    switch (e.message) {
      case 'NETWORK_ERROR':
        return 'networkError';
      case 'ARCHIVED':
        return 'seasonArchivedNoChange';
      case 'ACCESS_DENIED':
        return 'onlyOwnerSupervisorOperation';
      case 'NOT_FOUND':
        return 'fieldNotFound';
      case 'VALIDATION':
        return 'checkValues';
    }
  }
  return 'somethingWrong';
}

/** '' -> null; otherwise the number, or NaN if it is not a valid number */
function parseNumber(text: string): number | null {
  const clean = text.replace(',', '.').trim();
  return clean === '' ? null : Number(clean);
}

export default function AddOperationScreen({ navigation, route }: Props) {
  const { seasonId, context, seasonVariety } = route.params;
  const { session, signOut } = useSession();
  const { t } = useLanguage();
  const token = session?.token;

  const [tab, setTab] = useState<Tab>('planting');
  const [kind, setKind] = useState<PlantingKind>('sowing');
  const [date, setDate] = useState(todayIso());
  const [seedVariety, setSeedVariety] = useState(seasonVariety ?? '');
  const [seedRate, setSeedRate] = useState('');
  const [source, setSource] = useState<WaterSource>('canal');
  const [hours, setHours] = useState('');
  const [cost, setCost] = useState('');
  const [note, setNote] = useState('');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('acre');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // The seed rate is per the farm's area unit (e.g. kg/kanal), set in the farm profile
  useEffect(() => {
    if (!token) return;
    getFarm(token)
      .then((farm) => setAreaUnit(farm.areaUnit))
      .catch(() => {}); // keep 'acre' if the profile cannot be loaded
  }, [token]);

  const handleSave = async () => {
    if (!token) return;
    const type = tab === 'irrigation' ? 'irrigation' : kind;
    const rate = parseNumber(seedRate);
    const duration = parseNumber(hours);
    const costValue = parseNumber(cost);

    const next: Record<string, string> = {};
    if (type === 'sowing' && rate !== null && !(rate > 0)) next.seedRate = t('enterValidNumber');
    if (type === 'irrigation' && duration !== null && !(duration > 0)) next.hours = t('enterValidNumber');
    if (costValue !== null && !(costValue >= 0)) next.cost = t('enterValidCost');
    if (type === 'sowing' && seedVariety.trim().length > 60) next.seedVariety = t('varietyTooLong');
    if (note.trim().length > 500) next.note = t('noteTooLong');
    setErrors(next);
    setSaveError('');
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await createActivity(token, seasonId, {
        type,
        date,
        costPkr: costValue,
        note,
        seedVariety,
        seedRate: rate,
        waterSource: source,
        durationHours: duration,
        areaUnit,
      });
      navigation.goBack(); // the season screen reloads its timeline
    } catch (e) {
      if (e instanceof ActivityError && e.message === 'SESSION_INVALID') {
        await signOut();
        return;
      }
      setSaveError(t(errorKey(e)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenTitle titleKey="addOperation" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AppText style={styles.context}>{context}</AppText>

        <OptionPicker
          label={t('operationType')}
          options={[
            { value: 'planting', label: t('tabPlanting') },
            { value: 'irrigation', label: t('tabIrrigation') },
          ]}
          value={tab}
          onChange={(v) => {
            setTab(v);
            setErrors({});
          }}
        />

        <DateField label={t('date')} value={date} onChange={setDate} />

        {tab === 'planting' ? (
          <>
            <OptionPicker
              label={t('activity')}
              options={[
                { value: 'land_preparation', label: t('landPreparation') },
                { value: 'sowing', label: t('sowing') },
              ]}
              value={kind}
              onChange={setKind}
            />
            {kind === 'sowing' && (
              <>
                <AppInput
                  label={t('seedVariety')}
                  value={seedVariety}
                  onChangeText={setSeedVariety}
                  placeholder={t('optional')}
                  error={errors.seedVariety}
                />
                <NumberWithUnit
                  label={t('seedRate')}
                  value={seedRate}
                  onChange={setSeedRate}
                  unit={`${t('unitKg')}/${t(AREA_UNIT_ONE_KEYS[areaUnit])}`}
                  placeholder={t('optional')}
                  error={errors.seedRate}
                />
              </>
            )}
          </>
        ) : (
          <>
            <OptionPicker
              label={t('waterSource')}
              options={[
                { value: 'canal', label: t('canal') },
                { value: 'tubewell', label: t('tubewell') },
                { value: 'other', label: t('otherSource') },
              ]}
              value={source}
              onChange={setSource}
            />
            <NumberWithUnit
              label={t('duration')}
              value={hours}
              onChange={setHours}
              unit={t('hours')}
              placeholder={t('optional')}
              error={errors.hours}
            />
          </>
        )}

        <NumberWithUnit
          label={t('cost')}
          value={cost}
          onChange={setCost}
          unit={t('currencyRs')}
          placeholder="0"
          error={errors.cost}
        />

        <AppInput
          label={t('note')}
          value={note}
          onChangeText={setNote}
          placeholder={t('optional')}
          error={errors.note}
        />

        <View style={styles.spacer} />
        {saveError !== '' && <AppText style={styles.saveError}>⚠ {saveError}</AppText>}
        <AppButton title={saving ? t('saving') : t('saveOperation')} onPress={handleSave} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Figma: number box with the unit written next to it ("50  kg/acre", "0  PKR")
function NumberWithUnit(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  placeholder?: string;
  error?: string;
}) {
  const { isUrdu, rowDirection } = useLanguage();
  return (
    <View style={[styles.numRow, { flexDirection: rowDirection }]}>
      <View style={styles.numInput}>
        <AppInput
          label={props.label}
          value={props.value}
          onChangeText={props.onChange}
          placeholder={props.placeholder}
          keyboardType="decimal-pad"
          error={props.error}
        />
      </View>
      <AppText style={[styles.unit, isUrdu && styles.unitUrdu]}>{props.unit}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg },
  context: { fontSize: 15, color: colors.textSecondary, marginBottom: spacing.md },
  numRow: { alignItems: 'flex-start' },
  numInput: { width: '50%' },
  unit: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textSecondary,
    marginHorizontal: spacing.md,
    marginTop: 45, // centred on the input box, below its label
  },
  unitUrdu: { marginTop: 49 }, // the Urdu label above the box is taller
  spacer: { flex: 1, minHeight: spacing.xl },
  saveError: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
});
