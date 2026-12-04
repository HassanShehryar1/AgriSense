import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { useSession } from '../session/SessionContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import type { UserRole } from '../types/auth';

type Props = { roles: UserRole[]; children: ReactNode };

export default function RoleGate({ roles, children }: Props) {
  const { session } = useSession();
  const { t } = useLanguage();
  const role = session?.user.role;

  if (role && roles.includes(role)) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>⛔ {t('accessDenied')}</Text>
      <Text style={styles.body}>{t('accessDeniedBody')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.error },
  body: {
    fontSize: 16,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});