import { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import FarmScene from '../components/FarmScene';
import LanguageCard from '../components/LanguageCard';
import Logo from '../components/Logo';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

export default function LanguageScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { lang, setLang, t, isUrdu } = useLanguage();

  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [opacity, slide]);

  const rtl = isUrdu ? styles.rtl : undefined;

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.md,
        },
      ]}
    >
      <Animated.View
        style={[styles.content, { opacity, transform: [{ translateY: slide }] }]}
      >
        <Logo />
        <Text style={styles.brand}>AgriSense</Text>
        <Text style={[styles.tagline, rtl]}>{t('tagline')}</Text>

        <View style={styles.scene}>
          <FarmScene height={150} rounded />
        </View>

        <Text style={styles.chooseEn}>Choose your language</Text>
        <Text style={styles.chooseUr}>اپنی زبان منتخب کریں</Text>

        <LanguageCard
          title="English"
          subtitle="Use the app in English"
          selected={lang === 'en'}
          onPress={() => setLang('en')}
        />
        <LanguageCard
          title="اردو"
          subtitle="ایپ اردو میں استعمال کریں"
          selected={lang === 'ur'}
          onPress={() => setLang('ur')}
        />

        <View style={styles.spacer} />

        <AppButton title={t('continue')} onPress={() => navigation.navigate('Login')} />
        <Text style={styles.caption}>{t('changeLater')}</Text>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, paddingHorizontal: spacing.lg },
  content: { flex: 1 },
  brand: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.lg,
  },
  tagline: {
    fontSize: 17,
    lineHeight: 24,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  scene: { marginVertical: spacing.lg },
  chooseEn: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  chooseUr: {
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  spacer: { flex: 1, minHeight: spacing.lg },
  caption: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});