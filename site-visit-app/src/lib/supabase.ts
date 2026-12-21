import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// The publishable key is meant to be built into the app. What each person can read or change
// is enforced by the database rules in supabase/schema.sql, not by keeping this key secret.
export const SUPABASE_URL = 'https://dmqtxqoqmiycrmamzhjg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_RiLRuGGXY7A_GZCylFRu9g_FYQpoYgN';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const PHOTO_BUCKET = 'photos';
