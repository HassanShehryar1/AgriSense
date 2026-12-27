import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import DateField from '../components/DateField';
import OptionPicker from '../components/OptionPicker';
import ScreenTitle from '../components/ScreenTitle';
import SelectField from '../components/SelectField';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { RootStackParamList } from '../navigation/types';
import { createSeason, SeasonError } from '../services/seasonService';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { COMMON_CROPS, CROP_MAX } from '../types/season';
import type { SeasonType } from '../types/season';
import { CROP_KEYS } from '../utils/crop';
import { defaultSeasonDates } from '../utils/date';

// AG-19 / PID6 "Create season" (FM-04): Rabi/Kharif, crop, variety, start and end dates.
type Props = NativeStackScreenProps<RootStackParamList, 'SeasonForm'>;

const OTHER = '__other__';

function errorKey(e: unknown): StringKey {
  if (e instanceof SeasonError) {
    switch (e.message) {
      case 'OVERLAP':
        return 'seasonOverlap';
      case 'NETWORK_ERROR':
        return 'networkError';
      case 'NOT_FOUND':
        return 'fieldNotFound';
      case 'ACCESS_DENIED':
        return 'onlyOwnerSupervisorSeason';
      case 'VALIDATION':
        return 'checkValues';
    }
  }
  return 'somethingWrong';
}

export default function SeasonFormScreen({ navigation, route }: Props) {
  const { fieldId, fieldLabel } = route.params;
  const { session, signOut } = useSession();
  const { t } = useLanguage();
  const token = session?.token;

  const [seasonType, setSeasonType] = useState<SeasonType>('rabi');
  const [cropChoice, setCropChoice] = useState('');
  const [otherCrop, setOtherCrop] = useState('');
  const [variety, setVariety] = useState('');
  const [dates, setDates] = useState(defaultSeasonDates('rabi'));
  const [datesTouched, setDatesTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cropError, setCropError] = useState('');
  const [varietyError, setVarietyError] = useState('');
  const [dateError, setDateError] = useState('');
  const [saveError, setSaveError] = useState('');

  const cropOptions = [
    ...COMMON_CROPS.map((c) => ({ value: c, label: t(CROP_KEYS[c]) })),
    { value: OTHER, label: t('cropOther') },
  ];

  const changeSeasonType = (type: SeasonType) => {
    setSeasonType(type);
    // Pre-fill the usual dates until the user picks their own
    if (!datesTouched) setDates(defaultSeasonDates(type));
  };

  const changeDate = (key: 'start' | 'end', iso: string) => {
    setDatesTouched(true);
    setDates((d) => ({ ...d, [key]: iso }));
  };

  const handleSave = async () => {
    if (!token) return;
    const crop = (cropChoice === OTHER ? otherCrop : cropChoice).trim();
    const cErr = !crop ? t('enterCrop') : crop.length > CROP_MAX ? t('cropTooLong') : '';
    const vErr = variety.trim().length > CROP_MAX ? t('varietyTooLong') : '';
    const dErr = dates.end < dates.start ? t('endBeforeStart') : '';
    setCropError(cErr);
    setVarietyError(vErr);
    setDateError(dErr);
    setSaveError('');
    if (cErr || vErr || dErr) return;

    setSaving(true);
    try {
      await createSeason(token, fieldId, {
        seasonType,
        crop,
        variety,
        startDate: dates.start,
        endDate: dates.end,
      });
      navigation.goBack(); // the season screen reloads when shown again
    } catch (e) {
      if (e instanceof SeasonError && e.message === 'SESSION_INVALID') {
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
      <ScreenTitle titleKey="newSeason" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AppText style={styles.context}>{fieldLabel}</AppText>

        <OptionPicker
          label={t('season')}
          options={[
            { value: 'rabi', label: t('rabi') },
            { value: 'kharif', label: t('kharif') },
          ]}
          value={seasonType}
          onChange={changeSeasonType}
        />

        <SelectField
          label={t('crop')}
          value={cropChoice}
          options={cropOptions}
          onChange={(v) => {
            setCropChoice(v);
            setCropError('');
          }}
          placeholder={t('selectCrop')}
          error={cropChoice === OTHER ? undefined : cropError}
        />
        {cropChoice === OTHER && (
          <AppInput
            label={t('cropName')}
            value={otherCrop}
            onChangeText={(v) => {
              setOtherCrop(v);
              setCropError('');
            }}
            placeholder={t('cropNamePlaceholder')}
            capitalize="words"
            error={cropError}
          />
        )}

        <AppInput
          label={t('variety')}
          value={variety}
          onChangeText={setVariety}
          placeholder={t('optional')}
          error={varietyError}
        />

        <View style={styles.dateRow}>
          <View style={styles.dateCol}>
            <DateField label={t('startDate')} value={dates.start} onChange={(d) => changeDate('start', d)} />
          </View>
          <View style={styles.dateCol}>
            <DateField
              label={t('endDate')}
              value={dates.end}
              onChange={(d) => changeDate('end', d)}
              error={dateError}
            />
          </View>
        </View>

        <View style={styles.spacer} />
        {saveError !== '' && <AppText style={styles.saveError}>⚠ {saveError}</AppText>}
        <AppButton title={saving ? t('saving') : t('createSeason')} onPress={handleSave} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg },
  context: { fontSize: 15, color: colors.textSecondary, marginBottom: spacing.md },
  dateRow: { flexDirection: 'row', marginHorizontal: -spacing.xs },
  dateCol: { flex: 1, marginHorizontal: spacing.xs },
  spacer: { flex: 1, minHeight: spacing.xl },
  saveError: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
});
