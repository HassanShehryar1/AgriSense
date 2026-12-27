import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import ConfirmSheet from '../components/ConfirmSheet';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { RootStackParamList } from '../navigation/types';
import { getFarm } from '../services/farmService';
import { archiveField, createField, FieldError, getField, updateField } from '../services/fieldService';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import type { AreaUnit } from '../types/farm';
import { FIELD_AREA_MAX, FIELD_NAME_MAX } from '../types/field';
import { AREA_UNIT_KEYS, formatArea } from '../utils/area';

// AG-17 / PID5 states "Add field" and "Edit field" (FM-02).
// The area unit is not chosen here: it comes from the farm profile (FM-01).
// Edit mode also has "Archive field" (AG-20 / FM-05), as in Figma PID5 · Edit field.
type Props = NativeStackScreenProps<RootStackParamList, 'FieldForm'>;

function errorKey(e: unknown): StringKey {
  if (e instanceof FieldError) {
    switch (e.message) {
      case 'NETWORK_ERROR':
        return 'networkError';
      case 'NAME_TAKEN':
        return 'fieldNameTaken';
      case 'NOT_FOUND':
        return 'fieldNotFound';
      case 'ACCESS_DENIED':
        return 'onlyOwnerSupervisorEdit';
      case 'VALIDATION':
        return 'checkValues';
      case 'ARCHIVED':
        return 'alreadyArchived';
    }
  }
  return 'somethingWrong';
}

export default function FieldFormScreen({ navigation, route }: Props) {
  const fieldId = route.params?.fieldId;
  const isEdit = Boolean(fieldId);
  const { session, signOut } = useSession();
  const { t, isUrdu, rowDirection } = useLanguage();
  const token = session?.token;

  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [unit, setUnit] = useState<AreaUnit>('acre');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [nameError, setNameError] = useState('');
  const [areaError, setAreaError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState('');
  const [savedName, setSavedName] = useState('');

  const handleError = useCallback(async (e: unknown): Promise<string | null> => {
    if (e instanceof FieldError && e.message === 'SESSION_INVALID') {
      await signOutRef.current();
      return null;
    }
    return t(errorKey(e));
  }, [t]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      if (fieldId) {
        const field = await getField(token, fieldId);
        setName(field.name);
        setSavedName(field.name);
        setArea(formatArea(field.area));
        setUnit(field.areaUnit);
      } else {
        setUnit((await getFarm(token)).areaUnit);
      }
    } catch (e) {
      const msg = await handleError(e);
      if (msg) setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [token, fieldId, handleError]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!token) return;
    const cleanName = name.trim();
    const value = Number(area.replace(',', '.').trim());

    const nErr =
      cleanName === ''
        ? t('enterFieldName')
        : cleanName.length > FIELD_NAME_MAX
        ? t('fieldNameTooLong')
        : '';
    const aErr =
      area.trim() === '' || !Number.isFinite(value) || value <= 0
        ? t('enterValidArea')
        : value > FIELD_AREA_MAX
        ? t('areaTooLarge')
        : '';
    setNameError(nErr);
    setAreaError(aErr);
    setSaveError('');
    if (nErr || aErr) return;

    setSaving(true);
    try {
      const input = { name: cleanName, area: value };
      if (fieldId) await updateField(token, fieldId, input);
      else await createField(token, input);
      navigation.goBack(); // the list reloads when it is shown again
    } catch (e) {
      const msg = await handleError(e);
      if (msg) setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!token || !fieldId) return;
    setArchiving(true);
    setArchiveError('');
    try {
      await archiveField(token, fieldId);
      setConfirmOpen(false);
      navigation.popTo('Fields'); // back to the list, which no longer shows the field
    } catch (e) {
      const msg = await handleError(e);
      if (msg) setArchiveError(msg);
    } finally {
      setArchiving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.center}>
        <AppText style={styles.errorText}>⚠ {loadError}</AppText>
        <View style={styles.retry}>
          <AppButton title={t('tryAgain')} onPress={load} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenTitle titleKey={isEdit ? 'editField' : 'addField'} />

      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AppInput
          label={t('fieldName')}
          value={name}
          onChangeText={setName}
          placeholder={t('fieldNamePlaceholder')}
          capitalize="words"
          error={nameError}
        />

        <View style={[styles.areaRow, { flexDirection: rowDirection }]}>
          <View style={styles.areaInput}>
            <AppInput
              label={t('area')}
              value={area}
              onChangeText={setArea}
              placeholder="0"
              keyboardType="decimal-pad"
              error={areaError}
            />
          </View>
          <AppText style={[styles.unit, isUrdu && styles.unitUrdu]}>{t(AREA_UNIT_KEYS[unit])}</AppText>
        </View>
        <AppText style={styles.hint}>{t('unitFromProfile')}</AppText>

        {isEdit && (
          <View style={styles.notice}>
            <AppText style={styles.noticeText}>{t('archiveFieldNotice')}</AppText>
          </View>
        )}

        <View style={styles.spacer} />

        {isEdit && (
          <View style={styles.archiveButton}>
            <AppButton
              title={t('archiveField')}
              variant="outline"
              onPress={() => {
                setArchiveError('');
                setConfirmOpen(true);
              }}
              disabled={saving}
            />
          </View>
        )}

        {saveError !== '' && <AppText style={styles.saveError}>⚠ {saveError}</AppText>}
        <AppButton
          title={saving ? t('saving') : t(isEdit ? 'saveChanges' : 'saveField')}
          onPress={handleSave}
          disabled={saving}
        />
      </ScrollView>

      <ConfirmSheet
        visible={confirmOpen}
        title={t('archiveFieldTitle')}
        body={t('archiveFieldBody').replace('{name}', savedName)}
        confirmLabel={t('archiveField')}
        busy={archiving}
        error={archiveError}
        onConfirm={handleArchive}
        onClose={() => setConfirmOpen(false)}
      />
    </KeyboardAvoidingView>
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
  container: { flexGrow: 1, padding: spacing.lg },
  areaRow: { alignItems: 'flex-start' },
  areaInput: { width: '45%' },
  unit: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textSecondary,
    marginHorizontal: spacing.md,
    marginTop: 45, // centred on the input box, below its label
  },
  unitUrdu: { marginTop: 49 }, // the Urdu label above the box is taller
  hint: { fontSize: 14, color: colors.textSecondary, marginTop: -spacing.sm },
  notice: {
    backgroundColor: '#FCEFD8', // Field Ledger amber notice, as in Figma
    borderRadius: 12,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  noticeText: { fontSize: 15, fontWeight: '600', color: '#A85A00', lineHeight: 21 },
  archiveButton: { marginBottom: spacing.md },
  spacer: { flex: 1, minHeight: spacing.xl },
  saveError: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.error,
    marginBottom: spacing.md,
  },
});
