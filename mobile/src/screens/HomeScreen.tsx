import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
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
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 350,
      delay: index * 80,
      useNativeDriver: true,
    }).start();
  }, [anim, index]);

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        ],
      }}
    >
      <Pressable style={styles.menuCard} onPress={onPress} disabled={!onPress}>
        <Text style={styles.menuTitle}>{title}</Text>
        {!onPress && <Text style={styles.soon}>{soonLabel}</Text>}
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
      {user && (
        <View style={styles.header}>
          <Text style={styles.welcome}>
            {t('welcome')}, {user.fullName}
          </Text>
          <Text style={styles.role}>{t(ROLE_LABEL_KEYS[user.role])}</Text>
        </View>
      )}

      {user?.role === 'admin' && (
        <Text style={styles.adminNote}>{t('adminWebOnly')}</Text>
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
    flexDirection: 'row',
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
  soon: { fontSize: 13, color: colors.textSecondary },
  logout: { marginTop: spacing.lg },
});