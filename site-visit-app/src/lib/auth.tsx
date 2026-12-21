import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from './supabase';
import type { Profile } from './types';

const PROFILE_KEY = 'dd.profile.v1';

type AuthCtx = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  /** True once signed in but no role has been set for this account yet. */
  noProfile: boolean;
  /** Signed in, but the role could not be fetched (no signal on first sign-in). */
  profileError: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  changePassword: (pw: string) => Promise<string | null>;
};
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [profileError, setProfileError] = useState(false);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setNoProfile(false);
      return;
    }
    // Use the saved copy straight away so the app works with no signal.
    setProfileError(false);
    const cached = await AsyncStorage.getItem(PROFILE_KEY);
    let haveCached = false;
    if (cached) {
      const p = JSON.parse(cached) as Profile;
      if (p.id === s.user.id) {
        setProfile(p);
        haveCached = true;
      }
    }
    const { data, error } = await supabase.from('profiles').select('id, name, role').eq('id', s.user.id).maybeSingle();
    if (error) {
      if (!haveCached) setProfileError(true); // offline: keep the cached profile
      return;
    }
    if (data) {
      setProfile(data as Profile);
      setNoProfile(false);
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(data));
    } else {
      setProfile(null);
      setNoProfile(true);
    }
  }, []);

  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!live) return;
      setSession(data.session);
      await loadProfile(data.session);
      if (live) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (_event === 'SIGNED_IN' || _event === 'SIGNED_OUT') loadProfile(s);
    });
    // Refresh the login token only while the app is on screen.
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
      app.remove();
    };
  }, [loadProfile]);

  const value = useMemo<AuthCtx>(() => ({
    ready,
    session,
    profile,
    noProfile,
    profileError,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (!error) return null;
      if (/invalid login/i.test(error.message)) return 'That email and password do not match. Please check and try again.';
      if (/network|fetch/i.test(error.message)) return 'No internet connection. You need signal the first time you sign in.';
      return error.message;
    },
    signOut: async () => {
      await AsyncStorage.removeItem(PROFILE_KEY);
      await supabase.auth.signOut({ scope: 'local' });
    },
    refreshProfile: () => loadProfile(session),
    changePassword: async (pw) => {
      if (pw.length < 8) return 'Please use at least 8 characters.';
      const { error } = await supabase.auth.updateUser({ password: pw });
      return error ? error.message : null;
    },
  }), [ready, session, profile, noProfile, profileError, loadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('AuthProvider missing');
  return c;
}
