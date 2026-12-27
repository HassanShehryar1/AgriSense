import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import FadeIn from '../components/FadeIn';
import OfflineNotice from '../components/OfflineNotice';
import OptionPicker from '../components/OptionPicker';
import { useLanguage } from '../i18n/LanguageContext';
import { FarmError, getFarm, saveFarm } from '../services/farmService';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import {
  AREA_OPTIONS,
  DEFAULT_FARM_PROFILE,
  MILK_OPTIONS,
  WEIGHT_OPTIONS,
} from '../types/farm';
import type { FarmProfile } from '../types/farm';
import { AREA_LABEL_KEYS, MILK_LABEL_KEYS, WEIGHT_LABEL_KEYS } from '../utils/unitLabels';

type ErrCode = 'NETWORK_ERROR' | 'ACCESS_DENIED' | 'NOT_FOUND' | 'VALIDATION' | 'OTHER';

function codeOf(e: unknown): ErrCode {
  if (e instanceof FarmError) {
    if (e.message === 'NETWORK_ERROR') return 'NETWORK_ERROR';
    if (e.message === 'ACCESS_DENIED') return 'ACCESS_DENIED';
    if (e.message === 'NOT_FOUND') return 'NOT_FOUND';
    if (e.message === 'VALIDATION') return 'VALIDATION';
  }
  return 'OTHER';
}

export default function FarmProfileScreen() {
  const { session, signOut } = useSession();
  const { t } = useLanguage();
  const token = session?.token;

  // Keep the latest signOut without re-running the load effect
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [profile, setProfile] = useState<FarmProfile>(DEFAULT_FARM_PROFILE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ErrCode | ''>('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<ErrCode | ''>('');
  const [nameError, setNameError] = useState('');
  const [placeError, setPlaceError] = useState('');

  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(30)).current;
  const banner = useRef(new Animated.Value(0)).current;

  const messageFor = (code: ErrCode): string => {
    switch (code) {
      case 'NETWORK_ERROR':
        return t('farmNetworkError');
      case 'ACCESS_DENIED':
        return t('farmAccessDenied');
      case 'NOT_FOUND':
        return t('farmNotFound');
      case 'VALIDATION':
        return t('checkValues');
      default:
        return t('somethingWrong');
    }
  };

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      setProfile(await getFarm(token));
    } catch (e) {
      if (e instanceof FarmError && e.message === 'SESSION_INVALID') {
        await signOutRef.current();
        return;
      }
      setLoadError(codeOf(e));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // Fade the form in once the data has loaded
  useEffect(() => {
    if (loading || loadError) return;
    opacity.setValue(0);
    slide.setValue(30);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [loading, loadError, opacity, slide]);

  const update = <K extends keyof FarmProfile>(key: K, value: FarmProfile[K]) =>
    setProfile((prev) => ({ ...prev, [key]: value }));

  const showSavedBanner = () => {
    Animated.sequence([
      Animated.timing(banner, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(banner, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  };

  const handleSave = async () => {
    if (!token) return;
    const name = profile.name.trim();
    const nameMissing = name === '';
    const nameTooLong = name.length > 120;
    const placeTooLong =
      profile.district.length > 80 ||
      profile.tehsil.length > 80 ||
      profile.village.length > 80;

    setNameError(
      nameMissing ? t('enterFarmName') : nameTooLong ? t('farmNameTooLong') : ''
    );
    setPlaceError(placeTooLong ? t('placeTooLong') : '');
    setSaveError('');
    if (nameMissing || nameTooLong || placeTooLong) return;

    setSaving(true);
    try {
      const saved = await saveFarm(token, { ...profile, name });
      setProfile(saved);
      showSavedBanner();
    } catch (e) {
      if (e instanceof FarmError && e.message === 'SESSION_INVALID') {
        await signOutRef.current();
        return;
      }
      setSaveError(codeOf(e));
    } finally {
      setSaving(false);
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
        <AppText style={styles.errorText}>⚠ {messageFor(loadError)}</AppText>
        <View style={styles.retry}>
          <AppButton title={t('tryAgain')} onPress={load} />
        </View>
      </View>
    );
  }

  const areaOptions = AREA_OPTIONS.map((o) => ({
    value: o.value,
    label: t(AREA_LABEL_KEYS[o.value]),
  }));
  const milkOptions = MILK_OPTIONS.map((o) => ({
    value: o.value,
    label: t(MILK_LABEL_KEYS[o.value]),
  }));
  const weightOptions = WEIGHT_OPTIONS.map((o) => ({
    value: o.value,
    label: t(WEIGHT_LABEL_KEYS[o.value]),
  }));

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={[styles.card, { opacity, transform: [{ translateY: slide }] }]}
        >
          <AppText style={styles.heading}>{t('farmProfileTitle')}</AppText>
          <AppText style={styles.subtitle}>{t('farmProfileSubtitle')}</AppText>
          <OfflineNotice />

          <FadeIn delay={100}>
            <AppInput
              label={t('farmName')}
              value={profile.name}
              onChangeText={(v) => update('name', v)}
              capitalize="words"
              error={nameError}
            />
            <AppInput
              label={t('district')}
              value={profile.district}
              onChangeText={(v) => update('district', v)}
              capitalize="words"
            />
            <AppInput
              label={t('tehsil')}
              value={profile.tehsil}
              onChangeText={(v) => update('tehsil', v)}
              capitalize="words"
            />
            <AppInput
              label={t('village')}
              value={profile.village}
              onChangeText={(v) => update('village', v)}
              capitalize="words"
              error={placeError}
            />
          </FadeIn>

          <FadeIn delay={250}>
            <AppText style={styles.section}>{t('preferredUnits')}</AppText>
            <OptionPicker
              label={t('landArea')}
              options={areaOptions}
              value={profile.areaUnit}
              onChange={(v) => update('areaUnit', v)}
            />
            <OptionPicker
              label={t('milk')}
              options={milkOptions}
              value={profile.milkUnit}
              onChange={(v) => update('milkUnit', v)}
            />
            <OptionPicker
              label={t('weight')}
              options={weightOptions}
              value={profile.weightUnit}
              onChange={(v) => update('weightUnit', v)}
            />
          </FadeIn>

          {saveError !== '' && (
            <AppText style={styles.saveError}>⚠ {messageFor(saveError)}</AppText>
          )}

          <AppButton
            title={saving ? t('saving') : t('saveProfile')}
            onPress={handleSave}
            disabled={saving}
          />

          <Animated.View
            style={[
              styles.banner,
              {
                opacity: banner,
                transform: [
                  {
                    translateY: banner.interpolate({
                      inputRange: [0, 1],
                      outputRange: [8, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <AppText style={styles.bannerText}>✓ {t('profileSaved')}</AppText>
          </Animated.View>
        </Animated.View>
      </ScrollView>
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
  errorText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.error,
    textAlign: 'center',
  },
  retry: { width: '100%', marginTop: spacing.lg },
  container: { flexGrow: 1, padding: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  section: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  saveError: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.error,
    marginBottom: spacing.md,
  },
  banner: {
    marginTop: spacing.md,
    backgroundColor: '#E3F4E8',
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  bannerText: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
});