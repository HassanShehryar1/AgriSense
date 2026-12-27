import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppText from '../components/AppText';
import ScreenTitle from '../components/ScreenTitle';
import { useLanguage } from '../i18n/LanguageContext';
import type { StringKey } from '../i18n/strings';
import type { RootStackParamList } from '../navigation/types';
import { confirmReset, requestReset } from '../services/passwordResetService';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { checkReset } from '../utils/passwordReset';

// AG-37 / AU-06: forgot password in two steps.
// 1. Ask for a code. 2. Enter the code and a new password.
// Figma has no frame for this, so it follows PID2 · Login.
type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;
type Errors = Partial<Record<'identity' | 'code' | 'password' | 'repeat', StringKey>>;

function errorKey(e: unknown): StringKey {
  const code = e instanceof Error ? e.message : '';
  if (code === 'INVALID_CODE') return 'resetCodeInvalid';
  if (code === 'NETWORK_ERROR') return 'networkError';
  return 'somethingWrong';
}

export default function ForgotPasswordScreen({ navigation, route }: Props) {
  const { t, tf } = useLanguage();
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [identity, setIdentity] = useState(route.params?.identity ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<StringKey | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  const text = (key?: StringKey) => (key ? t(key) : undefined);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFormError(null);
    try {
      await action();
    } catch (e) {
      setFormError(errorKey(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (again: boolean) => {
    setResent(false);
    if (identity.trim() === '') {
      setErrors({ identity: 'enterIdentifier' });
      return;
    }
    setErrors({});
    run(async () => {
      setDevCode(await requestReset(identity));
      setCode('');
      setResent(again);
      setStep('confirm');
    });
  };

  const savePassword = () => {
    const next = checkReset(code, password, repeat);
    setErrors(next);
    setResent(false);
    setFormError(null);
    if (Object.keys(next).length > 0) return;
    run(async () => {
      await confirmReset(identity, code, password);
      navigation.popTo('Login', { passwordChanged: true });
    });
  };

  const changeAccount = () => {
    setStep('request');
    setErrors({});
    setFormError(null);
    setResent(false);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenTitle titleKey={step === 'request' ? 'resetTitle' : 'newPasswordTitle'} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {step === 'request' ? (
          <>
            <AppText style={styles.hint}>{t('resetHint')}</AppText>
            <AppInput
              label={t('phoneOrEmail')}
              value={identity}
              onChangeText={setIdentity}
              placeholder="03XX XXXXXXX"
              keyboardType="email-address"
              error={text(errors.identity)}
            />
            {formError && <AppText style={styles.error}>⚠ {t(formError)}</AppText>}
            <AppButton title={t(busy ? 'sending' : 'sendCode')} onPress={() => sendCode(false)} disabled={busy} />
          </>
        ) : (
          <>
            <AppText style={styles.hint}>{t('codeSentHint')}</AppText>
            {devCode && (
              <View style={styles.notice}>
                <AppText style={styles.noticeText}>{tf('testCode', { code: devCode })}</AppText>
              </View>
            )}
            <AppInput
              label={t('resetCode')}
              value={code}
              onChangeText={setCode}
              placeholder="000000"
              keyboardType="number-pad"
              error={text(errors.code)}
            />
            <AppInput
              label={t('newPassword')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('atLeast8')}
              secure
              error={text(errors.password)}
            />
            <AppInput
              label={t('repeatPassword')}
              value={repeat}
              onChangeText={setRepeat}
              secure
              error={text(errors.repeat)}
            />
            {formError && <AppText style={styles.error}>⚠ {t(formError)}</AppText>}
            {resent && <AppText style={styles.done}>✓ {t('newCodeSent')}</AppText>}
            <AppButton title={t(busy ? 'saving' : 'savePassword')} onPress={savePassword} disabled={busy} />
            <View style={styles.links}>
              <Pressable style={styles.link} onPress={() => sendCode(true)} disabled={busy} accessibilityRole="button">
                <AppText style={styles.linkText}>{t('sendNewCode')}</AppText>
              </Pressable>
              <Pressable style={styles.link} onPress={changeAccount} disabled={busy} accessibilityRole="button">
                <AppText style={styles.linkText}>{t('changeAccount')}</AppText>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg },
  hint: { fontSize: 16, lineHeight: 23, color: colors.textSecondary, marginBottom: spacing.md },
  notice: {
    backgroundColor: '#FCEFD8', // Field Ledger amber notice, as in Figma
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: { fontSize: 15, fontWeight: '600', color: '#A85A00' },
  error: { fontSize: 15, fontWeight: '600', color: colors.error, marginBottom: spacing.md },
  done: { fontSize: 15, fontWeight: '600', color: colors.primary, marginBottom: spacing.md },
  links: { marginTop: spacing.md },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: '700', color: colors.primary, textAlign: 'center' },
});
