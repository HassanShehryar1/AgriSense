import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import OptionPicker from '../components/OptionPicker';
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

function messageFor(e: unknown): string {
  if (e instanceof FarmError) {
    switch (e.message) {
      case 'NETWORK_ERROR':
        return 'Could not connect. Check your internet and try again.';
      case 'ACCESS_DENIED':
        return 'Only the farm owner can change the farm profile.';
      case 'NOT_FOUND':
        return 'No farm is linked to your account.';
      case 'VALIDATION':
        return 'Please check the values and try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}

export default function FarmProfileScreen() {
  const { session, signOut } = useSession();
  const token = session?.token;

  // Keep the latest signOut without re-running the load effect
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const [profile, setProfile] = useState<FarmProfile>(DEFAULT_FARM_PROFILE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [nameError, setNameError] = useState('');
  const [placeError, setPlaceError] = useState('');

  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(30)).current;
  const banner = useRef(new Animated.Value(0)).current;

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
      setLoadError(messageFor(e));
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
      nameMissing
        ? 'Please enter your farm name'
        : nameTooLong
        ? 'Farm name must be 120 characters or fewer'
        : ''
    );
    setPlaceError(
      placeTooLong ? 'District, tehsil and village must be 80 characters or fewer' : ''
    );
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
      setSaveError(messageFor(e));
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
        <Text style={styles.errorText}>⚠ {loadError}</Text>
        <View style={styles.retry}>
          <AppButton title="Try again" onPress={load} />
        </View>
      </View>
    );
  }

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
          <Text style={styles.heading}>Farm profile</Text>
          <Text style={styles.subtitle}>Tell us about your farm</Text>

          <AppInput
            label="Farm name"
            value={profile.name}
            onChangeText={(t) => update('name', t)}
            capitalize="words"
            error={nameError}
          />
          <AppInput
            label="District"
            value={profile.district}
            onChangeText={(t) => update('district', t)}
            capitalize="words"
          />
          <AppInput
            label="Tehsil"
            value={profile.tehsil}
            onChangeText={(t) => update('tehsil', t)}
            capitalize="words"
          />
          <AppInput
            label="Village"
            value={profile.village}
            onChangeText={(t) => update('village', t)}
            capitalize="words"
            error={placeError}
          />

          <Text style={styles.section}>Preferred units</Text>
          <OptionPicker
            label="Land area"
            options={AREA_OPTIONS}
            value={profile.areaUnit}
            onChange={(v) => update('areaUnit', v)}
          />
          <OptionPicker
            label="Milk"
            options={MILK_OPTIONS}
            value={profile.milkUnit}
            onChange={(v) => update('milkUnit', v)}
          />
          <OptionPicker
            label="Weight"
            options={WEIGHT_OPTIONS}
            value={profile.weightUnit}
            onChange={(v) => update('weightUnit', v)}
          />

          {saveError !== '' && <Text style={styles.saveError}>⚠ {saveError}</Text>}

          <AppButton
            title={saving ? 'Saving...' : 'Save profile'}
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
            <Text style={styles.bannerText}>✓ Profile saved</Text>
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