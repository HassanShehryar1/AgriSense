import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import RoleGate from './src/components/RoleGate';
import { LanguageProvider, useLanguage } from './src/i18n/LanguageContext';
import type { RootStackParamList } from './src/navigation/types';
import FarmProfileScreen from './src/screens/FarmProfileScreen';
import HomeScreen from './src/screens/HomeScreen';
import LanguageScreen from './src/screens/LanguageScreen';
import LoginScreen from './src/screens/LoginScreen';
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

function RootNavigator() {
  const { session, loading } = useSession();
  const { setLang } = useLanguage();

  // Use the language saved on the user's account after login / app start
  useEffect(() => {
    if (session) setLang(session.user.preferredLanguage);
  }, [session, setLang]);

  if (loading) {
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
              options={{ title: 'Farm Profile' }}
            />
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