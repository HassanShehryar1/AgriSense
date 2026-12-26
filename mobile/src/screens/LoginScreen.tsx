import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import FadeIn from '../components/FadeIn';
import FarmScene from '../components/FarmScene';
import { useLanguage } from '../i18n/LanguageContext';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { setLang, t, isUrdu } = useLanguage();
  const { signIn, expired } = useSession();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [identifierError, setIdentifierError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(24)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [opacity, slide]);

  // A short left-right shake so a failed login is easy to notice
  const runShake = () => {
    Animated.sequence([
      Animated.timing(shake, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleLogin = async () => {
    const identifierMissing = identifier.trim() === '';
    const passwordMissing = password === '';
    setIdentifierError(identifierMissing ? t('enterIdentifier') : '');
    setPasswordError(passwordMissing ? t('enterPassword') : '');
    setFormError('');
    if (identifierMissing || passwordMissing) {
      runShake();
      return;
    }

    setSubmitting(true);
    try {
      // On success the app switches to Home by itself (see App.tsx)
      await signIn(identifier, password);
    } catch (e) {
      const invalid = e instanceof Error && e.message === 'INVALID_CREDENTIALS';
      setFormError(invalid ? t('invalidCredentials') : t('networkError'));
      runShake();
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
          <Pressable
            style={styles.pill}
            onPress={() => setLang(isUrdu ? 'en' : 'ur')}
            accessibilityRole="button"
            accessibilityLabel="Change language"
          >
            <AppText latin style={[styles.pillText, isUrdu && styles.pillInactive]}>
              EN
            </AppText>
            <AppText latin style={styles.pillDivider}>
              {' | '}
            </AppText>
            <AppText urdu style={[styles.pillText, !isUrdu && styles.pillInactive]}>
              اردو
            </AppText>
          </Pressable>
          <AppText latin style={styles.title}>
            Log in
          </AppText>
          <AppText urdu style={styles.titleUrdu}>
            لاگ ان کریں
          </AppText>
        </View>

        <Animated.View
          style={[styles.body, { opacity, transform: [{ translateY: slide }] }]}
        >
          {expired && (
            <FadeIn style={styles.notice}>
              <AppText style={styles.noticeText}>⏱ {t('sessionExpired')}</AppText>
            </FadeIn>
          )}

          <FadeIn delay={100}>
            <AppText style={styles.hint}>{t('loginHint')}</AppText>
          </FadeIn>

          <FadeIn delay={200}>
            <AppInput
              label={t('phoneOrEmail')}
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="03XX XXXXXXX"
              keyboardType="email-address"
              rtl={isUrdu}
              error={identifierError}
            />
            <AppInput
              label={t('password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('passwordPlaceholder')}
              secure
              rtl={isUrdu}
              error={passwordError}
            />
          </FadeIn>

          <Pressable
            style={[styles.forgot, isUrdu && styles.forgotRtl]}
            onPress={() => Alert.alert(t('forgot'), t('forgotInfo'))}
            hitSlop={10}
          >
            <AppText style={styles.forgotText}>{t('forgot')}</AppText>
          </Pressable>

          {formError !== '' && (
            <Animated.View style={{ transform: [{ translateX: shake }] }}>
              <AppText style={styles.formError}>⚠ {formError}</AppText>
            </Animated.View>
          )}

          <FadeIn delay={320}>
            <AppButton
              title={submitting ? t('loggingIn') : t('loginButton')}
              onPress={handleLogin}
              disabled={submitting}
            />
          </FadeIn>

          <FadeIn delay={440}>
            <View style={styles.card}>
              <AppText style={styles.cardTitle}>{t('newHereTitle')}</AppText>
              <AppText style={styles.cardBody}>{t('newHereBody')}</AppText>
            </View>
          </FadeIn>

          <FadeIn delay={560} style={styles.scene}>
            <FarmScene height={150} rounded />
          </FadeIn>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pill: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.lg,
  },
  pillText: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  pillInactive: { opacity: 0.45 },
  pillDivider: { fontSize: 15, color: colors.textSecondary },
  title: { fontSize: 34, fontWeight: '800', color: colors.textPrimary },
  titleUrdu: { fontSize: 20, color: colors.textPrimary, marginTop: 2 },
  body: { padding: spacing.lg },
  notice: {
    backgroundColor: '#FFF4E0',
    borderWidth: 1,
    borderColor: '#F0D9A8',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: { fontSize: 15, fontWeight: '600', color: '#7A5200' },
  hint: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  forgot: { alignSelf: 'flex-end', marginBottom: spacing.lg },
  forgotRtl: { alignSelf: 'flex-start' },
  forgotText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  formError: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.error,
    marginBottom: spacing.md,
  },
  card: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  cardBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  scene: { marginTop: spacing.xl },
});