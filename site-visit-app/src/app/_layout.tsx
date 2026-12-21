import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Login, NoAccess } from '../components/Login';
import { C } from '../components/ui';
import { AuthProvider, useAuth } from '../lib/auth';
import { StoreProvider } from '../lib/store';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function Gate() {
  const { ready, session, profile, noProfile, profileError, refreshProfile, signOut } = useAuth();
  if (!ready) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.navy }}><ActivityIndicator color="#fff" /></View>;
  }
  if (!session) return <Login />;
  if (noProfile) return <NoAccess onSignOut={signOut} />;
  if (!profile && profileError) return <NoAccess offline onRetry={refreshProfile} onSignOut={signOut} />;
  if (!profile) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.navy} /></View>;
  }
  return (
    <StoreProvider key={profile.id} user={profile}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.navy },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: C.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="job/[id]/index" options={{ title: 'Site visit' }} />
        <Stack.Screen name="job/[id]/window/[wid]" options={{ title: 'Window' }} />
        <Stack.Screen name="pack/[id]" options={{ title: 'Job pack' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </StoreProvider>
  );
}
