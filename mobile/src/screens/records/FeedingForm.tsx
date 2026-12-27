import { useState } from 'react';
import { StyleSheet } from 'react-native';
import AppButton from '../../components/AppButton';
import AppInput from '../../components/AppInput';
import AppText from '../../components/AppText';
import DateField from '../../components/DateField';
import OptionPicker from '../../components/OptionPicker';
import SelectField from '../../components/SelectField';
import { useLanguage } from '../../i18n/LanguageContext';
import { createFeeding } from '../../services/sprint2Service';
import { useSession } from '../../session/SessionContext';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { todayIso } from '../../utils/date';
import { parseNumber } from '../../utils/number';
import { errorKey, isSessionInvalid, linkOptions } from './shared';
import type { Records } from './shared';

// PID12 Feeding (DM-03). The user picks the group or animal; nothing is picked for them.
export default function FeedingForm({ records }: { records: Records }) {
  const { session, signOut } = useSession();
  const { t } = useLanguage();
  const [target, setTarget] = useState<'group' | 'animal'>('group');
  const [groupId, setGroupId] = useState('');
  const [animalId, setAnimalId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [feedType, setFeedType] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState('');

  const groups = linkOptions(records.groups, (g) => g.name);
  const animals = linkOptions(records.animals, (a) => a.tag_number);
  const chosenId = target === 'group' ? groupId : animalId;

  const save = async () => {
    if (!session) return;
    const kg = parseNumber(quantity);
    const next: Record<string, string> = {};
    if (!chosenId) next.target = t('requiredChoice');
    if (!feedType.trim()) next.feedType = t('requiredField');
    if (kg === null || !(kg > 0)) next.quantity = t('enterValidNumber');
    setErrors(next);
    setSaveError('');
    setSaved('');
    if (kg === null || Object.keys(next).length) return;

    setSaving(true);
    try {
      await createFeeding(session.token, {
        group_id: target === 'group' ? groupId : null,
        animal_id: target === 'animal' ? animalId : null,
        feed_type: feedType.trim(),
        quantity_kg: kg,
        feeding_date: date,
        issue_note: note.trim() || null,
      });
      const name = [...groups, ...animals].find((o) => o.value === chosenId)?.label ?? '';
      setSaved(t('feedingSaved').replace('{name}', name));
      setFeedType('');
      setQuantity('');
      setNote('');
    } catch (e) {
      if (isSessionInvalid(e)) await signOut();
      else setSaveError(t(errorKey(e)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <OptionPicker
        label={t('feedFor')}
        options={[
          { value: 'group', label: t('aGroup') },
          { value: 'animal', label: t('oneAnimal') },
        ]}
        value={target}
        onChange={(v) => {
          setTarget(v);
          setErrors({});
        }}
      />
      {target === 'group' ? (
        <SelectField label={t('group')} value={groupId} options={groups} onChange={setGroupId} placeholder={t('select')} error={errors.target} />
      ) : (
        <SelectField label={t('animal')} value={animalId} options={animals} onChange={setAnimalId} placeholder={t('select')} error={errors.target} />
      )}
      <DateField label={t('date')} value={date} onChange={setDate} />
      <AppInput label={t('feedType')} value={feedType} onChangeText={setFeedType} error={errors.feedType} />
      <AppInput label={t('quantityKg')} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" error={errors.quantity} />
      <AppInput label={t('feedingIssue')} value={note} onChangeText={setNote} placeholder={t('optional')} />
      {saveError ? <AppText style={styles.error}>⚠ {saveError}</AppText> : null}
      {saved ? <AppText style={styles.saved}>✓ {saved}</AppText> : null}
      <AppButton title={saving ? t('saving') : t('saveFeeding')} onPress={save} disabled={saving} />
    </>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
  saved: { fontSize: 15, fontWeight: '600', color: colors.primary, marginBottom: spacing.md },
});
