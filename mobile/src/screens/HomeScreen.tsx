import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import AppText from '../components/AppText';
import FadeIn from '../components/FadeIn';
import SyncNotice from '../components/SyncNotice';
import LanguageToggle from '../components/LanguageToggle';
import { useLanguage } from '../i18n/LanguageContext';
import { menuForRole, ROLE_LABEL_KEYS } from '../navigation/menu';
import type { RootStackParamList } from '../navigation/types';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

type MenuCardProps = {
  title: string;
  soonLabel: string;
  index: number;
  onPress?: () => void;
};

function MenuCard({ title, soonLabel, index, onPress }: MenuCardProps) {
  const { rowDirection, isRTL } = useLanguage();
  const anim = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 350,
      delay: index * 80,
      useNativeDriver: true,
    }).start();
  }, [anim, index]);

  const pressTo = (toValue: number) =>
    Animated.spring(press, {
      toValue,
      useNativeDriver: true,
      speed: 30,
      bounciness: 6,
    }).start();

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        ],
      }}
    >
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        onPressIn={() => pressTo(0.97)}
        onPressOut={() => pressTo(1)}
      >
        <Animated.View
          style={[
            styles.menuCard,
            { flexDirection: rowDirection, transform: [{ scale: press }] },
          ]}
        >
          <AppText style={styles.menuTitle}>{title}</AppText>
          {onPress ? (
            <AppText latin style={styles.chevron}>
              {isRTL ? '‹' : '›'}
            </AppText>
          ) : (
            <AppText style={styles.soon}>{soonLabel}</AppText>
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen({ navigation }: Props) {
  const { session, signOut } = useSession();
  const { t } = useLanguage();
  const user = session?.user;
  const items = user ? menuForRole(user.role) : [];

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <View style={styles.toggle}>
        <LanguageToggle />
        <SyncNotice />
      </View>
      {user && (
        <FadeIn style={styles.header}>
          <AppText style={styles.welcome}>
            {t('welcome')}, {user.fullName}
          </AppText>
          <AppText style={styles.role}>{t(ROLE_LABEL_KEYS[user.role])}</AppText>
        </FadeIn>
      )}

      {user?.role === 'admin' && (
        <AppText style={styles.adminNote}>{t('adminWebOnly')}</AppText>
      )}

      {items.map((item, index) => (
        <MenuCard
          key={item.key}
          index={index}
          title={t(item.titleKey)}
          soonLabel={t('comingSoon')}
          onPress={
            item.route
              ? () => {
                  if (item.route === 'Sprint2Records') {
                    navigation.navigate('Sprint2Records', {
                      tab: item.key === 'inventory' ? 'inventory' : 'dairy',
                    });
                  } else if (item.route === 'Fields') {
                    navigation.navigate('Fields');
                  } else {
                    navigation.navigate('FarmProfile');
                  }
                }
              : undefined
          }
        />
      ))}

      <View style={styles.logout}>
        <AppButton title={t('logout')} variant="outline" onPress={() => signOut()} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg },
  toggle: { marginBottom: spacing.md },
  header: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  welcome: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
  role: { fontSize: 15, fontWeight: '600', color: colors.primary, marginTop: spacing.xs },
  adminNote: { fontSize: 16, color: colors.textSecondary, marginBottom: spacing.md },
  menuCard: {
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  menuTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  chevron: { fontSize: 26, color: colors.textSecondary },
  soon: { fontSize: 13, color: colors.textSecondary },
  logout: { marginTop: spacing.lg },
});