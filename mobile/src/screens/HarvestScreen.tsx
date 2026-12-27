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
import { radius, spacing } from '../theme/spacing';
import type { Disposition } from '../types/activity';
import type { WeightUnit } from '../types/farm';
import { AREA_UNIT_ONE_KEYS, WEIGHT_UNIT_KEYS } from '../utils/activity';
import { todayIso } from '../utils/date';
import { parseDecimal, yieldPerArea } from '../utils/yieldCalc';

// AG-23 / PID8 "Harvest entry" (CR-06): date, quantity in the farm's weight
// unit, moisture, sold/stored/both, and yield per area worked out live.
type Props = NativeStackScreenProps<RootStackParamList, 'Harvest'>;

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

export default function HarvestScreen({ navigation, route }: Props) {
  const { seasonId, context, fieldArea, areaUnit } = route.params;
  const { session, signOut } = useSession();
  const { t, isUrdu, rowDirection } = useLanguage();
  const token = session?.token;

  const [date, setDate] = useState(todayIso());
  const [quantity, setQuantity] = useState('');
  const [moisture, setMoisture] = useState('');
  const [disposition, setDisposition] = useState<Disposition>('stored'); // Figma default
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [quantityError, setQuantityError] = useState('');
  const [moistureError, setMoistureError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Quantity is in the farm's weight unit (kg or maund), set in the farm profile
  useEffect(() => {
    if (!token) return;
    getFarm(token)
      .then((farm) => setWeightUnit(farm.weightUnit))
      .catch(() => {}); // keep 'kg' if the profile cannot be loaded
  }, [token]);

  const weightLabel = t(WEIGHT_UNIT_KEYS[weightUnit]);
  const areaLabel = t(AREA_UNIT_ONE_KEYS[areaUnit]);
  const liveYield = yieldPerArea(parseDecimal(quantity), fieldArea);

  const handleSave = async () => {
    if (!token) return;
    const q = parseDecimal(quantity);
    const m = parseDecimal(moisture);
    const qErr = q === null || !(q > 0) ? t('enterQuantity') : '';
    const mErr = m !== null && !(m >= 0 && m <= 100) ? t('moistureRange') : '';
    setQuantityError(qErr);
    setMoistureError(mErr);
    setSaveError('');
    if (qErr || mErr) return;

    setSaving(true);
    try {
      await createActivity(token, seasonId, {
        type: 'harvest',
        date,
        quantity: q,
        moisturePercent: m,
        disposition,
        weightUnit,
      });
      navigation.goBack(); // the season screen reloads its timeline and yield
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
      <ScreenTitle titleKey="harvestEntry" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AppText style={styles.context}>{context}</AppText>

        <DateField label={t('harvestDate')} value={date} onChange={setDate} />

        <View style={[styles.row, { flexDirection: rowDirection }]}>
          <View style={styles.quantityCol}>
            <View style={[styles.numRow, { flexDirection: rowDirection }]}>
              <View style={styles.flex1}>
                <AppInput
                  label={t('quantity')}
                  value={quantity}
                  onChangeText={(v) => {
                    setQuantity(v);
                    setQuantityError('');
                  }}
                  placeholder="0"
                  keyboardType="decimal-pad"
                  error={quantityError}
                />
              </View>
              <AppText style={[styles.unit, isUrdu && styles.unitUrdu]}>{weightLabel}</AppText>
            </View>
          </View>
          <View style={styles.moistureCol}>
            <View style={[styles.numRow, { flexDirection: rowDirection }]}>
              <View style={styles.flex1}>
                <AppInput
                  label={t('moisture')}
                  value={moisture}
                  onChangeText={setMoisture}
                  placeholder={t('optional')}
                  keyboardType="decimal-pad"
                  error={moistureError}
                />
              </View>
              <AppText style={[styles.unit, isUrdu && styles.unitUrdu]}>%</AppText>
            </View>
          </View>
        </View>

        <OptionPicker
          label={t('whatHappens')}
          options={[
            { value: 'sold', label: t('sold') },
            { value: 'stored', label: t('stored') },
            { value: 'both', label: t('both') },
          ]}
          value={disposition}
          onChange={setDisposition}
        />

        {/* Figma "Yield per acre" card: updates as the quantity is typed */}
        <View style={styles.yieldCard} accessibilityLiveRegion="polite">
          <AppText style={styles.yieldLabel}>
            {t('yieldPer')} {areaLabel}
          </AppText>
          <AppText style={styles.yieldValue}>
            {liveYield === null ? '—' : liveYield} {weightLabel}/{areaLabel}
          </AppText>
          <AppText style={styles.yieldHint}>{t('yieldHint')}</AppText>
        </View>

        <View style={styles.spacer} />
        {saveError !== '' && <AppText style={styles.saveError}>⚠ {saveError}</AppText>}
        <AppButton title={saving ? t('saving') : t('saveHarvest')} onPress={handleSave} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  flex1: { flex: 1 },
  container: { flexGrow: 1, padding: spacing.lg },
  context: { fontSize: 15, color: colors.textSecondary, marginBottom: spacing.md },
  row: { marginHorizontal: -spacing.xs },
  quantityCol: { flex: 1, marginHorizontal: spacing.xs },
  moistureCol: { flex: 1, marginHorizontal: spacing.xs },
  numRow: { alignItems: 'flex-start' },
  unit: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    marginHorizontal: spacing.sm,
    marginTop: 45, // centred on the input box, below its label
  },
  unitUrdu: { marginTop: 49 }, // the Urdu label above the box is taller
  yieldCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  yieldLabel: { fontSize: 15, color: colors.textSecondary },
  yieldValue: { fontSize: 28, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.xs },
  yieldHint: { fontSize: 14, color: colors.textSecondary, marginTop: spacing.sm },
  spacer: { flex: 1, minHeight: spacing.xl },
  saveError: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
});
