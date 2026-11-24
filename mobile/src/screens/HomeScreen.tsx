import { View, Text, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppButton from '../components/AppButton';
import type { RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export default function HomeScreen({ navigation }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Home Screen</Text>
      <Text style={styles.note}>Role-based menus come in S1-11</Text>
      <View style={styles.button}>
        <AppButton
          title="Farm profile"
          onPress={() => navigation.navigate('FarmProfile')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 8 },
  note: { marginBottom: spacing.lg },
  button: { width: '100%' },
});