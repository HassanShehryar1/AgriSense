import { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppText from '../components/AppText';
import FadeIn from '../components/FadeIn';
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
  const { lang, setLang, t } = useLanguage();

  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [opacity, slide]);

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
        <AppText latin style={styles.brand}>
          AgriSense
        </AppText>
        <AppText style={styles.tagline}>{t('tagline')}</AppText>

        <FadeIn delay={150} style={styles.scene}>
          <FarmScene height={150} rounded />
        </FadeIn>

        <AppText latin style={styles.chooseEn}>
          Choose your language
        </AppText>
        <AppText urdu style={styles.chooseUr}>
          اپنی زبان منتخب کریں
        </AppText>

        <FadeIn delay={300}>
          <LanguageCard
            title="English"
            subtitle="Use the app in English"
            selected={lang === 'en'}
            onPress={() => setLang('en')}
          />
        </FadeIn>
        <FadeIn delay={420}>
          <LanguageCard
            urdu
            title="اردو"
            subtitle="ایپ اردو میں استعمال کریں"
            selected={lang === 'ur'}
            onPress={() => setLang('ur')}
          />
        </FadeIn>

        <View style={styles.spacer} />

        <FadeIn delay={540}>
          <AppButton
            title={t('continue')}
            onPress={() => {
              setLang(lang); // also remembers English when it was left selected
              navigation.navigate('Login');
            }}
          />
        </FadeIn>
        <AppText style={styles.caption}>{t('changeLater')}</AppText>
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