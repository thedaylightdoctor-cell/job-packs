import { Image } from 'expo-image';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { Button, C, Card, Field, Notice } from './ui';

export function Login() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setError(null);
    const e = await signIn(email, password);
    setBusy(false);
    if (e) setError(e);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={[st.hero, { paddingTop: insets.top + 30 }]}>
          <View style={st.logo}><Image source={require('../../assets/logo.jpg')} style={{ width: 180, height: 100 }} contentFit="contain" /></View>
          <Text style={st.title}>Site visits</Text>
          <Text style={st.sub}>Sign in to see your jobs and job packs</Text>
        </View>
        <View style={{ padding: 16, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <Card title="Sign in" icon="lock-closed">
            <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={go} />
            {error ? <Notice kind="bad">{error}</Notice> : null}
            <Button title={busy ? 'Signing in…' : 'Sign in'} icon="log-in-outline" onPress={go} disabled={busy || !email || !password} />
            {busy ? <ActivityIndicator color={C.navy} /> : null}
          </Card>
          <Text style={{ color: C.muted, textAlign: 'center' }}>No account yet? Ask Ian to set one up for you.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function NoAccess({ onSignOut, offline, onRetry }: { onSignOut: () => void; offline?: boolean; onRetry?: () => void }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14, backgroundColor: C.bg }}>
      {offline
        ? <Notice kind="warn">Could not reach the server to finish signing in. Check you have signal, then try again.</Notice>
        : <Notice kind="warn">You are signed in, but this account has not been given access yet. Ask Ian to add you as an installer, then open the app again.</Notice>}
      {onRetry ? <Button title="Try again" icon="refresh" onPress={onRetry} /> : null}
      <Button title="Sign out" icon="log-out-outline" kind="ghost" onPress={onSignOut} />
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.navy, alignItems: 'center', paddingBottom: 30, gap: 6, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  logo: { backgroundColor: '#fff', borderRadius: 18, padding: 8, marginBottom: 8 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800' },
  sub: { color: '#b9cddc', fontSize: 15 },
});
