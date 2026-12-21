import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InstallerHome } from '../components/InstallerHome';
import { PhotoImage } from '../components/Photos';
import { SyncPill } from '../components/SyncPill';
import { C } from '../components/ui';
import { buildQuote, money } from '../lib/pricing';
import { useStore } from '../lib/store';
import { STATUSES, statusStyle } from '../lib/status';
import type { Job, Status } from '../lib/types';

export default function Home() {
  const { user } = useStore();
  return user.role === 'admin' ? <Jobs /> : <InstallerHome />;
}

function Jobs() {
  const { ready, jobs, createJob, settings } = useStore();
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [q, setQ] = useState('');
  const insets = useSafeAreaInsets();

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return jobs
      .filter((j) => filter === 'all' || j.status === filter)
      .filter((j) => !t || [j.customer.name, j.customer.address, j.customer.postcode, j.quoteNo].join(' ').toLowerCase().includes(t))
      .sort((a, b) => b.updated - a.updated);
  }, [jobs, filter, q]);

  const start = () => {
    const j = createJob();
    router.push(`/job/${j.id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[st.hero, { paddingTop: insets.top + 10 }]}>
        <View style={st.heroRow}>
          <View style={st.logoWrap}><Image source={require('../../assets/logo.jpg')} style={{ width: 118, height: 66 }} contentFit="contain" /></View>
          <View style={{ flex: 1 }}>
            <Text style={st.heroTitle}>Site visits</Text>
            <Text style={st.heroSub}>Survey, price, quote and job pack</Text>
            <View style={{ marginTop: 4 }}><SyncPill dark /></View>
          </View>
          <Pressable onPress={() => router.push('/settings')} hitSlop={10} style={st.gear} accessibilityLabel="Settings">
            <Ionicons name="settings-outline" size={22} color="#fff" />
          </Pressable>
        </View>
        <View style={st.search}>
          <Ionicons name="search" size={18} color="#9db3c4" />
          <TextInput value={q} onChangeText={setQ} placeholder="Search name, address, postcode, quote no." placeholderTextColor="#9db3c4" style={st.searchInput} />
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ key: 'all', label: 'All' }, ...STATUSES]}
          keyExtractor={(i) => i.key}
          contentContainerStyle={{ gap: 8, paddingVertical: 12 }}
          renderItem={({ item }) => {
            const on = filter === item.key;
            const n = item.key === 'all' ? jobs.length : jobs.filter((j) => j.status === item.key).length;
            return (
              <Pressable onPress={() => setFilter(item.key as Status | 'all')} style={[st.filter, on && st.filterOn]}>
                <Text style={[st.filterText, on && { color: C.navy }]}>{item.label} · {n}</Text>
              </Pressable>
            );
          }}
        />
      </View>

      {!ready ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.navy} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(j) => j.id}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}
          ListEmptyComponent={
            <View style={st.empty}>
              <Ionicons name="home-outline" size={44} color={C.muted} />
              <Text style={st.emptyTitle}>{jobs.length ? 'No jobs match' : 'No site visits yet'}</Text>
              <Text style={{ color: C.muted, textAlign: 'center' }}>Tap “New site visit” to start your first survey.</Text>
            </View>
          }
          renderItem={({ item }) => <JobCard job={item} total={buildQuote(item, settings, '').total} />}
        />
      )}

      <View style={[st.dock, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable onPress={start} style={({ pressed }) => [st.fab, pressed && { opacity: 0.9 }]} accessibilityRole="button">
          <Ionicons name="add-circle" size={26} color={C.navy} />
          <Text style={st.fabText}>New site visit</Text>
        </Pressable>
      </View>
    </View>
  );
}

function JobCard({ job, total }: { job: Job; total: number }) {
  const ss = statusStyle(job.status);
  const nPhotos = job.photos.length + job.windows.reduce((n, w) => n + w.photos.length, 0);
  const first = job.windows.flatMap((w) => w.photos)[0] || job.photos[0];
  return (
    <Pressable onPress={() => router.push(`/job/${job.id}`)} style={({ pressed }) => [st.card, pressed && { transform: [{ scale: 0.99 }] }]}>
      <View style={st.thumb}>
        {first ? <PhotoImage photo={first} style={{ width: '100%', height: '100%' }} /> : <Ionicons name="business-outline" size={26} color={C.navy} />}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        {job.example ? <Text style={st.example}>EXAMPLE · SAFE TO DELETE</Text> : null}
        <Text style={st.name} numberOfLines={1}>{job.customer.name || 'New customer'}</Text>
        <Text style={st.meta} numberOfLines={1}>{[job.customer.address.split(',').slice(-1)[0]?.trim(), job.customer.postcode].filter(Boolean).join(' · ') || 'No address yet'}</Text>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 2, flexWrap: 'wrap' }}>
          <Text style={st.meta}><Ionicons name="grid-outline" size={12} /> {job.windows.length} window{job.windows.length === 1 ? '' : 's'}</Text>
          <Text style={st.meta}><Ionicons name="camera-outline" size={12} /> {nPhotos}</Text>
          {total > 0 ? <Text style={[st.meta, { fontWeight: '700', color: C.navy }]}>{money(total)}</Text> : null}
          {job.quoteNo ? <Text style={st.meta}>#{job.quoteNo}</Text> : null}
        </View>
      </View>
      <View style={[st.pill, { backgroundColor: ss.bg }]}><Text style={[st.pillText, { color: ss.fg }]}>{ss.label}</Text></View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.navy, paddingHorizontal: 16, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoWrap: { backgroundColor: '#fff', borderRadius: 14, padding: 4 },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800' },
  heroSub: { color: '#b9cddc', fontSize: 13 },
  gear: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.navy2, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.navy2, borderRadius: 14, paddingHorizontal: 12, marginTop: 14 },
  searchInput: { flex: 1, color: '#fff', fontSize: 16, paddingVertical: 12 },
  filter: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.navy2 },
  filterOn: { backgroundColor: C.sun },
  filterText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: C.line },
  thumb: { width: 62, height: 62, borderRadius: 14, backgroundColor: C.sunSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  example: { fontSize: 10, fontWeight: '800', color: C.warn, letterSpacing: 0.6 },
  name: { fontSize: 17, fontWeight: '800', color: C.ink },
  meta: { fontSize: 13, color: C.muted },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  empty: { alignItems: 'center', gap: 8, padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.ink },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, backgroundColor: 'rgba(238,243,246,0.94)' },
  fab: { backgroundColor: C.sun, borderRadius: 16, minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  fabText: { fontSize: 18, fontWeight: '800', color: C.navy },
});
