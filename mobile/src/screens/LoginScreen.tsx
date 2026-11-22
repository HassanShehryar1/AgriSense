import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import FarmScene from '../components/FarmScene';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return { en: 'Good morning', ur: 'صبح بخیر' };
  if (hour >= 12 && hour < 17) return { en: 'Good afternoon', ur: 'دوپہر بخیر' };
  if (hour >= 17 && hour < 21) return { en: 'Good evening', ur: 'شام بخیر' };
  return { en: 'Welcome back', ur: 'خوش آمدید' };
}

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const greeting = getGreeting();

  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [opacity, slide]);

  const handleLogin = () => {
    const emailMissing = email.trim() === '';
    const passwordMissing = password === '';
    setEmailError(emailMissing ? 'Please enter your email' : '');
    setPasswordError(passwordMissing ? 'Please enter your password' : '');
    if (emailMissing || passwordMissing) return;

    // TODO (S1-7 later): replace with the real login API call from S1-6
    navigation.replace('Home');
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <FarmScene />
        <Animated.View
          style={[styles.card, { opacity, transform: [{ translateY: slide }] }]}
        >
          <Text style={styles.greeting}>
            {greeting.en} · {greeting.ur}
          </Text>
          <Text style={styles.brand}>AgriSense</Text>
          <Text style={styles.subtitle}>Sign in to manage your farm</Text>

          <AppInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={emailError}
          />
          <AppInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            secure
            error={passwordError}
          />
          <AppButton title="Log in" onPress={handleLogin} />
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    marginTop: -40,
    marginBottom: spacing.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  greeting: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  brand: {
    fontSize: 32,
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
});