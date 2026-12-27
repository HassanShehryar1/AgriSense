import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import {
  NotoNastaliqUrdu_400Regular,
  NotoNastaliqUrdu_700Bold,
} from '@expo-google-fonts/noto-nastaliq-urdu';
import RoleGate from './src/components/RoleGate';
import { LanguageProvider, useLanguage } from './src/i18n/LanguageContext';
import type { RootStackParamList } from './src/navigation/types';
import AddOperationScreen from './src/screens/AddOperationScreen';
import FarmProfileScreen from './src/screens/FarmProfileScreen';
import FieldFormScreen from './src/screens/FieldFormScreen';
import FieldSeasonScreen from './src/screens/FieldSeasonScreen';
import FieldsScreen from './src/screens/FieldsScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import HarvestScreen from './src/screens/HarvestScreen';
import RecordFormScreen from './src/screens/RecordFormScreen';
import SeasonFormScreen from './src/screens/SeasonFormScreen';
import StockHistoryScreen from './src/screens/StockHistoryScreen';
import Sprint2RecordsScreen from './src/screens/Sprint2RecordsScreen';
import HomeScreen from './src/screens/HomeScreen';
import LanguageScreen from './src/screens/LanguageScreen';
import LoginScreen from './src/screens/LoginScreen';
import SyncScreen from './src/screens/SyncScreen';
import { SessionProvider, useSession } from './src/session/SessionContext';
import { colors } from './src/theme/colors';

const Stack = createNativeStackNavigator<RootStackParamList>();

function GuardedFarmProfile() {
  return (
    <RoleGate roles={['owner']}>
      <FarmProfileScreen />
    </RoleGate>
  );
}

// Workers can see fields; only owner and supervisor can add or edit them (FM-02).
// The server checks this too (AG-16).
function GuardedFields(props: NativeStackScreenProps<RootStackParamList, 'Fields'>) {
  return (
    <RoleGate roles={['owner', 'supervisor', 'worker']}>
      <FieldsScreen {...props} />
    </RoleGate>
  );
}

function GuardedFieldForm(props: NativeStackScreenProps<RootStackParamList, 'FieldForm'>) {
  return (
    <RoleGate roles={['owner', 'supervisor']}>
      <FieldFormScreen {...props} />
    </RoleGate>
  );
}

function GuardedFieldSeason(props: NativeStackScreenProps<RootStackParamList, 'FieldSeason'>) {
  return (
    <RoleGate roles={['owner', 'supervisor', 'worker']}>
      <FieldSeasonScreen {...props} />
    </RoleGate>
  );
}

// Only owner and supervisor create seasons (FM-04). The server checks this too (AG-18).
function GuardedSeasonForm(props: NativeStackScreenProps<RootStackParamList, 'SeasonForm'>) {
  return (
    <RoleGate roles={['owner', 'supervisor']}>
      <SeasonFormScreen {...props} />
    </RoleGate>
  );
}

// Only owner and supervisor record operations (CR-01, CR-02). The server checks this too (AG-21).
function GuardedAddOperation(props: NativeStackScreenProps<RootStackParamList, 'AddOperation'>) {
  return (
    <RoleGate roles={['owner', 'supervisor']}>
      <AddOperationScreen {...props} />
    </RoleGate>
  );
}

// Only owner and supervisor record harvests (CR-06). The server checks this too (AG-21).
function GuardedHarvest(props: NativeStackScreenProps<RootStackParamList, 'Harvest'>) {
  return (
    <RoleGate roles={['owner', 'supervisor']}>
      <HarvestScreen {...props} />
    </RoleGate>
  );
}

// Only owner and supervisor change dairy and stock records. The server checks this too.
function GuardedRecordForm(props: NativeStackScreenProps<RootStackParamList, 'RecordForm'>) {
  return (
    <RoleGate roles={['owner', 'supervisor']}>
      <RecordFormScreen {...props} />
    </RoleGate>
  );
}

// Figma screens draw their own big title, so the bar only shows the back arrow
const plainHeader = {
  title: '',
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.textPrimary,
} as const;

function RootNavigator() {
  const { session, loading } = useSession();
  const { setAccountLang, t } = useLanguage();
  const [fontsLoaded, fontError] = useFonts({
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_700Bold,
  });

  // The account's language is used only if the user has not picked one on this phone
  useEffect(() => {
    if (session) setAccountLang(session.user.preferredLanguage);
  }, [session, setAccountLang]);

  if (loading || (!fontsLoaded && !fontError)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          animation: 'fade',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {session ? (
          <>
            <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'AgriSense' }} />
            <Stack.Screen
              name="FarmProfile"
              component={GuardedFarmProfile}
              options={{ title: t('farmProfileTitle') }}
            />
            <Stack.Screen name="Sync" component={SyncScreen} options={plainHeader} />
            <Stack.Screen name="Fields" component={GuardedFields} options={plainHeader} />
            <Stack.Screen name="FieldForm" component={GuardedFieldForm} options={plainHeader} />
            <Stack.Screen name="FieldSeason" component={GuardedFieldSeason} options={plainHeader} />
            <Stack.Screen name="SeasonForm" component={GuardedSeasonForm} options={plainHeader} />
            <Stack.Screen name="AddOperation" component={GuardedAddOperation} options={plainHeader} />
            <Stack.Screen name="Harvest" component={GuardedHarvest} options={plainHeader} />
            <Stack.Screen name="Sprint2Records" component={Sprint2RecordsScreen} options={plainHeader} />
            <Stack.Screen name="StockHistory" component={StockHistoryScreen} options={plainHeader} />
            <Stack.Screen name="RecordForm" component={GuardedRecordForm} options={plainHeader} />
          </>
        ) : (
          <>
            <Stack.Screen
              name="Language"
              component={LanguageScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={plainHeader} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </LanguageProvider>
  );
}