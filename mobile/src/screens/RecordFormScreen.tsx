import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import ConfirmSheet from '../components/ConfirmSheet';
import DateField from '../components/DateField';
import OptionPicker from '../components/OptionPicker';
import ScreenTitle from '../components/ScreenTitle';
import SelectField from '../components/SelectField';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { RootStackParamList } from '../navigation/types';
import { listFields } from '../services/fieldService';
import { animalsApi, createHealth, createMovement, groupsApi, shedsApi, stockApi } from '../services/sprint2Service';
import type { Animal, AnimalGroup, AnimalStatus, MovementType, Shed, StockItem } from '../services/sprint2Service';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { todayIso } from '../utils/date';
import { formatQuantity, parseNumber } from '../utils/number';
import { errorKey, isSessionInvalid, linkOptions, STATUS_KEYS } from './records/shared';

// Add/edit forms for the dairy and inventory records (S2-9 to S2-17).
type Props = NativeStackScreenProps<RootStackParamList, 'RecordForm'>;
type Errors = { [field: string]: StringKey | undefined };
type FormProps<T> = { record?: T; done: () => void };

export default function RecordFormScreen({ navigation, route }: Props) {
  const done = () => navigation.goBack(); // the list reloads when it is shown again
  const params = route.params;
  switch (params.kind) {
    case 'shed':
      return <ShedForm record={params.record} done={done} />;
    case 'group':
      return <GroupForm record={params.record} done={done} />;
    case 'animal':
      return <AnimalForm record={params.record} done={done} />;
    case 'stock':
      return <StockForm record={params.record} done={done} />;
    case 'movement':
      return <MovementForm item={params.record} done={done} />;
    case 'health':
      return <HealthForm animal={params.record} done={done} />;
  }
}

const orNull = (text: string) => text.trim() || null;

/** Page layout, saving, and archive/restore shared by all the forms */
function FormPage(props: {
  titleKey: StringKey;
  title?: string;
  saveKey?: StringKey;
  conflict?: StringKey;
  validate: () => Errors;
  save: (token: string) => Promise<unknown>;
  done: () => void;
  archive?: { name: string; archived: boolean; run: (token: string, archived: boolean) => Promise<unknown> };
  children: (errors: Record<string, string>) => ReactNode;
}) {
  const { session, signOut } = useSession();
  const { t } = useLanguage();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { archive } = props;

  const run = async (action: (token: string) => Promise<unknown>) => {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      await action(session.token);
      props.done();
    } catch (e) {
      if (isSessionInvalid(e)) await signOut();
      else setError(t(errorKey(e, props.conflict)));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const next: Record<string, string> = {};
    for (const [field, key] of Object.entries(props.validate())) if (key) next[field] = t(key);
    setErrors(next);
    setError('');
    if (Object.keys(next).length === 0) run(props.save);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenTitle titleKey={props.titleKey} title={props.title} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {archive?.archived ? (
          // Archived records cannot be changed, only restored
          <>
            <AppText style={styles.context}>{t('alreadyArchived')}</AppText>
            {error ? <AppText style={styles.error}>⚠ {error}</AppText> : null}
            <AppButton title={t(busy ? 'restoring' : 'restore')} onPress={() => run((token) => archive.run(token, false))} disabled={busy} />
          </>
        ) : (
          <>
            {props.children(errors)}
            <View style={styles.spacer} />
            {error && !confirming ? <AppText style={styles.error}>⚠ {error}</AppText> : null}
            <AppButton title={t(busy && !confirming ? 'saving' : props.saveKey ?? 'saveChanges')} onPress={save} disabled={busy} />
            {archive && (
              <View style={styles.archive}>
                <AppButton title={t('archive')} variant="outline" onPress={() => setConfirming(true)} disabled={busy} />
              </View>
            )}
          </>
        )}
      </ScrollView>
      {archive && (
        <ConfirmSheet
          visible={confirming}
          title={t('archiveRecordTitle')}
          body={t('archiveRecordBody').replace('{name}', archive.name)}
          confirmLabel={t('archive')}
          busy={busy}
          error={error}
          onConfirm={() => run((token) => archive.run(token, true))}
          onClose={() => {
            setConfirming(false);
            setError('');
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

/** Sheds and groups for the pickers. `failed` is true if they could not be loaded. */
function useLinks() {
  const { session } = useSession();
  const token = session?.token;
  const [links, setLinks] = useState<{ sheds: Shed[]; groups: AnimalGroup[]; failed: boolean }>({
    sheds: [],
    groups: [],
    failed: false,
  });
  useEffect(() => {
    if (!token) return;
    Promise.all([shedsApi.list(token), groupsApi.list(token)])
      .then(([sheds, groups]) => setLinks({ sheds, groups, failed: false }))
      .catch(() => setLinks((l) => ({ ...l, failed: true })));
  }, [token]);
  return links;
}

function LinkField<T extends { id: string; name: string; archived: boolean }>(props: {
  label: string;
  value: string;
  rows: T[];
  linkedId?: string | null;
  failed: boolean;
  onChange: (id: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <SelectField
      label={props.label}
      value={props.value}
      options={[{ value: '', label: t('none') }, ...linkOptions(props.rows, (r) => r.name, props.linkedId)]}
      onChange={props.onChange}
      error={props.failed ? t('networkError') : undefined}
    />
  );
}

function ShedForm({ record, done }: FormProps<Shed>) {
  const { t } = useLanguage();
  const [name, setName] = useState(record?.name ?? '');
  const [capacity, setCapacity] = useState(record?.capacity ? String(record.capacity) : '');
  const count = parseNumber(capacity);
  return (
    <FormPage
      titleKey={record ? 'editShed' : 'addShed'}
      saveKey={record ? undefined : 'addShed'}
      conflict="nameTaken"
      validate={() => ({
        ...(!name.trim() && { name: 'requiredField' as const }),
        ...(count !== null && !(Number.isInteger(count) && count > 0) && { capacity: 'enterWholeNumber' as const }),
      })}
      save={(token) => shedsApi.save(token, record?.id, { name: name.trim(), capacity: count })}
      done={done}
      archive={record && { name: record.name, archived: record.archived, run: (token, a) => shedsApi.setArchived(token, record.id, a) }}
    >
      {(errors) => (
        <>
          <AppInput label={t('shedName')} value={name} onChangeText={setName} error={errors.name} />
          <AppInput label={t('capacity')} value={capacity} onChangeText={setCapacity} placeholder={t('optional')} keyboardType="number-pad" error={errors.capacity} />
        </>
      )}
    </FormPage>
  );
}

function GroupForm({ record, done }: FormProps<AnimalGroup>) {
  const { t } = useLanguage();
  const links = useLinks();
  const [name, setName] = useState(record?.name ?? '');
  const [shedId, setShedId] = useState(record?.shed_id ?? '');
  const [purpose, setPurpose] = useState(record?.purpose ?? '');
  return (
    <FormPage
      titleKey={record ? 'editGroup' : 'addGroup'}
      saveKey={record ? undefined : 'addGroup'}
      conflict="nameTaken"
      validate={() => (name.trim() ? {} : { name: 'requiredField' })}
      save={(token) => groupsApi.save(token, record?.id, { name: name.trim(), shed_id: shedId || null, purpose: orNull(purpose) })}
      done={done}
      archive={record && { name: record.name, archived: record.archived, run: (token, a) => groupsApi.setArchived(token, record.id, a) }}
    >
      {(errors) => (
        <>
          <AppInput label={t('groupName')} value={name} onChangeText={setName} error={errors.name} />
          <LinkField label={t('shed')} value={shedId} rows={links.sheds} linkedId={record?.shed_id} failed={links.failed} onChange={setShedId} />
          <AppInput label={t('purpose')} value={purpose} onChangeText={setPurpose} placeholder={t('optional')} />
        </>
      )}
    </FormPage>
  );
}

function AnimalForm({ record, done }: FormProps<Animal>) {
  const { t } = useLanguage();
  const links = useLinks();
  const [tag, setTag] = useState(record?.tag_number ?? '');
  const [breed, setBreed] = useState(record?.breed ?? '');
  const [groupId, setGroupId] = useState(record?.group_id ?? '');
  const [shedId, setShedId] = useState(record?.shed_id ?? '');
  const [birthDate, setBirthDate] = useState(record?.birth_date ?? '');
  const [status, setStatus] = useState<AnimalStatus>(record?.status ?? 'active');
  return (
    <FormPage
      titleKey={record ? 'editAnimal' : 'addAnimal'}
      saveKey={record ? undefined : 'addAnimal'}
      conflict="tagTaken"
      validate={() => (tag.trim() ? {} : { tag: 'requiredField' })}
      save={(token) =>
        animalsApi.save(token, record?.id, {
          tag_number: tag.trim(),
          breed: orNull(breed),
          group_id: groupId || null,
          shed_id: shedId || null,
          status,
          birth_date: birthDate || null,
          // Not on this form, but kept when the record already has it
          sex: record?.sex ?? null,
        })
      }
      done={done}
      archive={record && { name: record.tag_number, archived: record.archived, run: (token, a) => animalsApi.setArchived(token, record.id, a) }}
    >
      {(errors) => (
        <>
          <AppInput label={t('tagNumber')} value={tag} onChangeText={setTag} error={errors.tag} />
          <AppInput label={t('breed')} value={breed} onChangeText={setBreed} placeholder={t('optional')} />
          <DateField label={t('birthDate')} value={birthDate} onChange={setBirthDate} placeholder={t('optional')} maxDate={todayIso()} optional />
          <LinkField label={t('group')} value={groupId} rows={links.groups} linkedId={record?.group_id} failed={links.failed} onChange={setGroupId} />
          <LinkField label={t('shed')} value={shedId} rows={links.sheds} linkedId={record?.shed_id} failed={links.failed} onChange={setShedId} />
          <SelectField
            label={t('status')}
            value={status}
            options={(Object.keys(STATUS_KEYS) as AnimalStatus[]).map((value) => ({ value, label: t(STATUS_KEYS[value]) }))}
            onChange={(v) => setStatus(v as AnimalStatus)}
          />
        </>
      )}
    </FormPage>
  );
}

function StockForm({ record, done }: FormProps<StockItem>) {
  const { t } = useLanguage();
  const [name, setName] = useState(record?.name ?? '');
  const [category, setCategory] = useState(record?.category ?? '');
  const [unit, setUnit] = useState(record?.unit ?? 'kg');
  const [opening, setOpening] = useState('');
  const [reorder, setReorder] = useState(record?.reorder_level != null ? formatQuantity(record.reorder_level) : '');
  const openingValue = parseNumber(opening);
  const reorderValue = parseNumber(reorder);
  return (
    <FormPage
      titleKey={record ? 'editStockItem' : 'addStockItem'}
      saveKey={record ? undefined : 'addStockItem'}
      conflict="nameTaken"
      validate={() => ({
        ...(!name.trim() && { name: 'requiredField' as const }),
        ...(!category.trim() && { category: 'requiredField' as const }),
        ...(!unit.trim() && { unit: 'requiredField' as const }),
        ...(openingValue !== null && !(openingValue >= 0) && { opening: 'checkValues' as const }),
        ...(reorderValue !== null && !(reorderValue >= 0) && { reorder: 'checkValues' as const }),
      })}
      save={(token) =>
        stockApi.save(token, record?.id, {
          name: name.trim(),
          category: category.trim(),
          unit: unit.trim(),
          reorder_level: reorderValue,
          ...(record ? {} : { quantity: openingValue ?? 0 }),
        })
      }
      done={done}
      archive={record && { name: record.name, archived: record.archived, run: (token, a) => stockApi.setArchived(token, record.id, a) }}
    >
      {(errors) => (
        <>
          <AppInput label={t('itemName')} value={name} onChangeText={setName} error={errors.name} />
          <AppInput label={t('category')} value={category} onChangeText={setCategory} error={errors.category} />
          <AppInput label={t('unit')} value={unit} onChangeText={setUnit} error={errors.unit} />
          {!record && (
            <AppInput label={t('openingQuantity')} value={opening} onChangeText={setOpening} placeholder="0" keyboardType="decimal-pad" error={errors.opening} />
          )}
          <AppInput label={t('reorderLevel')} value={reorder} onChangeText={setReorder} placeholder={t('optional')} keyboardType="decimal-pad" error={errors.reorder} />
        </>
      )}
    </FormPage>
  );
}

/** Active fields and animals that stock can be issued to */
function useTargets() {
  const { session } = useSession();
  const { t } = useLanguage();
  const token = session?.token;
  const [state, setState] = useState<{ options: { value: string; label: string }[]; failed: boolean; loaded: boolean }>({
    options: [],
    failed: false,
    loaded: false,
  });
  useEffect(() => {
    if (!token) return;
    // Without internet one of the two lists may not be on the phone: still offer the other one
    Promise.all([listFields(token).catch(() => null), animalsApi.list(token).catch(() => null)])
      .then(([fieldRows, animalRows]) => {
        const fields = fieldRows ?? [];
        const animals = animalRows ?? [];
        setState({
          failed: fieldRows === null && animalRows === null,
          loaded: true,
          options: [
            ...fields.map((f) => ({ value: `field:${f.id}`, label: `${t('field')}: ${f.name}` })),
            ...animals.filter((a) => !a.archived).map((a) => ({ value: `animal:${a.id}`, label: `${t('animal')}: ${a.tag_number}` })),
          ],
        });
      });
  }, [token, t]);
  return state;
}

function MovementForm({ item, done }: { item: StockItem; done: () => void }) {
  const { t } = useLanguage();
  const [type, setType] = useState<MovementType>('issue');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const amount = parseNumber(quantity);
  const [usedFor, setUsedFor] = useState(''); // 'field:<id>' or 'animal:<id>'
  const targets = useTargets();
  const needsReason = type === 'waste' || type === 'adjustment';
  return (
    <FormPage
      titleKey="stockMovement"
      title={item.name}
      saveKey="saveMovement"
      validate={() => ({
        // The counted stock can be 0; other movements must be more than 0
        ...(type === 'adjustment'
          ? (amount === null || !(amount >= 0)) && { quantity: 'enterZeroOrMore' as const }
          : (amount === null || !(amount > 0)) && { quantity: 'enterValidNumber' as const }),
        ...((type === 'issue' || type === 'waste') && amount !== null && amount > Number(item.quantity) && { quantity: 'notEnoughStock' as const }),
        ...(type === 'issue' && !usedFor && { usedFor: 'chooseUsedFor' as const }),
        ...(needsReason && !reason.trim() && { reason: 'reasonRequired' as const }),
      })}
      save={(token) => {
        const [kind, id] = type === 'issue' && usedFor ? usedFor.split(':') : [];
        return createMovement(token, {
          item_id: item.id,
          movement_type: type,
          quantity: amount ?? 0,
          reason: orNull(reason),
          reference_type: (kind as 'field' | 'animal') ?? null,
          reference_id: id ?? null,
        });
      }}
      done={done}
    >
      {(errors) => (
        <>
          <AppText style={styles.context}>
            {t('inStock')}: {formatQuantity(item.quantity)} {item.unit}
          </AppText>
          <OptionPicker
            label={t('operationType')}
            options={[
              { value: 'receive', label: t('receive') },
              { value: 'issue', label: t('issue') },
              { value: 'waste', label: t('waste') },
              { value: 'adjustment', label: t('adjustment') },
            ]}
            value={type}
            onChange={setType}
          />
          <AppInput
            label={`${t(type === 'adjustment' ? 'countedQuantity' : 'quantity')} (${item.unit})`}
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            error={errors.quantity}
          />
          {type === 'issue' && (
            <SelectField
              label={t('usedFor')}
              value={usedFor}
              options={targets.options}
              onChange={setUsedFor}
              placeholder={t('select')}
              error={
                targets.failed
                  ? t('networkError')
                  : targets.loaded && targets.options.length === 0
                  ? t('addTargetFirst')
                  : errors.usedFor
              }
            />
          )}
          <AppInput label={t('reason')} value={reason} onChangeText={setReason} placeholder={needsReason ? undefined : t('optional')} error={errors.reason} />
        </>
      )}
    </FormPage>
  );
}

function HealthForm({ animal, done }: { animal: Animal; done: () => void }) {
  const { t } = useLanguage();
  const [event, setEvent] = useState('');
  const [date, setDate] = useState(todayIso());
  const [treatment, setTreatment] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <FormPage
      titleKey="addHealthEvent"
      title={animal.tag_number}
      saveKey="addHealthEvent"
      validate={() => (event.trim() ? {} : { event: 'requiredField' })}
      save={(token) =>
        createHealth(token, {
          animal_id: animal.id,
          event_type: event.trim(),
          event_date: date,
          treatment: orNull(treatment),
          notes: orNull(notes),
        })
      }
      done={done}
    >
      {(errors) => (
        <>
          <AppInput label={t('eventType')} value={event} onChangeText={setEvent} error={errors.event} />
          <DateField label={t('date')} value={date} onChange={setDate} />
          <AppInput label={t('treatment')} value={treatment} onChangeText={setTreatment} placeholder={t('optional')} />
          <AppInput label={t('note')} value={notes} onChangeText={setNotes} placeholder={t('optional')} />
        </>
      )}
    </FormPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg },
  context: { fontSize: 16, color: colors.textSecondary, marginBottom: spacing.md },
  spacer: { flex: 1, minHeight: spacing.md },
  error: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
  archive: { marginTop: spacing.md },
});
