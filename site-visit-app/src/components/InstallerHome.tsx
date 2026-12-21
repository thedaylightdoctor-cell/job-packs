import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtDate } from '../lib/documents';
import { statusStyle } from '../lib/status';
import { useStore } from '../lib/store';
import type { Pack } from '../lib/types';
import { SyncPill } from './SyncPill';
import { C } from './ui';

/** Steve and Karl: the job packs Ian has booked them on. No prices anywhere. */
export function InstallerHome() {
  const { ready, packs, user, sync, syncNow } = useStore();
  const insets = useSafeAreaInsets();
  const todo = packs.filter((p) => !p.complete);
  const done = packs.filter((p) => p.complete);
  const data = [...todo, ...done];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[st.hero, { paddingTop: insets.top + 10 }]}>
        <View style={st.heroRow}>
          <View style={st.logoWrap}><Image source={require('../../assets/logo.jpg')} style={{ width: 118, height: 66 }} contentFit="contain" /></View>
          <View style={{ flex: 1 }}>
            <Text style={st.heroTitle}>Job packs</Text>
            <Text style={st.heroSub}>Hello {user.name}</Text>
            <View style={{ marginTop: 4 }}><SyncPill dark /></View>
          </View>
          <Pressable onPress={() => router.push('/settings')} hitSlop={10} style={st.gear} accessibilityLabel="Settings">
            <Ionicons name="settings-outline" size={22} color="#fff" />
          </Pressable>
        </View>
      </View>
      {!ready ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.navy} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(p) => p.job.id}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={sync.state === 'syncing'} onRefresh={syncNow} />}
          ListHeaderComponent={todo.length ? <Text style={st.section}>Booked jobs · {todo.length}</Text> : undefined}
          ListEmptyComponent={
            <View style={st.empty}>
              <Ionicons name="construct-outline" size={44} color={C.muted} />
              <Text style={st.emptyTitle}>No job packs yet</Text>
              <Text style={{ color: C.muted, textAlign: 'center' }}>Jobs appear here when Ian books you on them. Pull down to check again.</Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <>
              {index === todo.length && done.length ? <Text style={[st.section, { marginTop: 8 }]}>Completed · {done.length}</Text> : undefined}
              <PackCard pack={item} />
            </>
          )}
        />
      )}
    </View>
  );
}

function PackCard({ pack }: { pack: Pack }) {
  const j = pack.job;
  const ss = pack.complete ? statusStyle('done') : statusStyle(pack.status);
  return (
    <Pressable onPress={() => router.push(`/pack/${j.id}`)} style={({ pressed }) => [st.card, pressed && { transform: [{ scale: 0.99 }] }, pack.complete && { opacity: 0.75 }]}>
      <View style={st.date}>
        {j.installDate ? (
          <>
            <Text style={st.dateDay}>{new Date(j.installDate + 'T12:00:00').getDate()}</Text>
            <Text style={st.dateMon}>{new Date(j.installDate + 'T12:00:00').toLocaleString('en-GB', { month: 'short' })}</Text>
          </>
        ) : <Ionicons name="calendar-outline" size={24} color={C.navy} />}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={st.name} numberOfLines={1}>{j.customer.name || 'Customer'}</Text>
        <Text style={st.meta} numberOfLines={1}>{[j.customer.address, j.customer.postcode].filter(Boolean).join(', ') || 'No address'}</Text>
        <Text style={st.meta}>
          {j.windows.length} window{j.windows.length === 1 ? '' : 's'} · {j.installDate ? fmtDate(j.installDate) : 'Date to be confirmed'}
          {!pack.synced ? '  ·  not sent yet' : ''}
        </Text>
      </View>
      <View style={[st.pill, { backgroundColor: ss.bg }]}><Text style={[st.pillText, { color: ss.fg }]}>{ss.label}</Text></View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.navy, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoWrap: { backgroundColor: '#fff', borderRadius: 14, padding: 4 },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800' },
  heroSub: { color: '#b9cddc', fontSize: 13 },
  gear: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.navy2, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 13, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: C.line },
  date: { width: 58, height: 62, borderRadius: 14, backgroundColor: C.sunSoft, alignItems: 'center', justifyContent: 'center' },
  dateDay: { fontSize: 22, fontWeight: '800', color: C.navy },
  dateMon: { fontSize: 12, fontWeight: '700', color: C.navy, textTransform: 'uppercase' },
  name: { fontSize: 17, fontWeight: '800', color: C.ink },
  meta: { fontSize: 13, color: C.muted },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  empty: { alignItems: 'center', gap: 8, padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.ink },
});
