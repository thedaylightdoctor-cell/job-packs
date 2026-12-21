import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PhotoGallery } from '../../components/Photos';
import { SyncPill } from '../../components/SyncPill';
import { Button, C, Card, Field, Notice, notify, Toggle } from '../../components/ui';
import { WindowArt } from '../../components/WindowArt';
import { adaptorCode, productInfo, windowCode } from '../../lib/catalog';
import { fmtDate, jobPackHtml, makeAndShare, materials, packFileName } from '../../lib/documents';
import { useStore } from '../../lib/store';

/** An installer's view of one job pack: read-only job details, plus their own notes and photos. */
export default function PackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getPack, updatePack } = useStore();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const pack = getPack(String(id));
  if (!pack) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}><Text style={{ textAlign: 'center' }}>This job pack is no longer shared with you.</Text></View>;
  }
  const j = pack.job;
  const mats = materials(j);
  const address = [j.customer.address, j.customer.postcode].filter(Boolean).join(', ');
  const flags = [
    j.site.inside === 'No' && 'NOT working from inside',
    j.site.inside === 'Check' && 'Check if work from inside is possible',
    j.site.scaffold === 'Needed' && 'SCAFFOLD NEEDED',
    j.site.scaffold === 'Check' && 'Scaffold to be checked',
  ].filter(Boolean) as string[];
  const info = (pairs: [string, string][]) => pairs.filter(([, v]) => v).map(([k, v]) => (
    <View key={k} style={{ gap: 2 }}><Text style={st.k}>{k}</Text><Text style={st.v}>{v}</Text></View>
  ));

  const pdf = async () => {
    try {
      setBusy(true);
      await makeAndShare(await jobPackHtml(j), packFileName(j));
    } catch (e) {
      notify('Could not make the PDF', String((e as Error)?.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: j.customer.name || 'Job pack' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontWeight: '800', color: C.navy }}>{j.installDate ? fmtDate(j.installDate) : 'Install date to be confirmed'}</Text>
          <SyncPill />
        </View>
        {pack.complete ? <Notice kind="good">You have marked this job complete.</Notice> : null}

        <Card title="Customer" icon="person">
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{j.customer.name || 'Customer'}</Text>
          {address ? (
            <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`)} style={st.link}>
              <Ionicons name="navigate" size={18} color={C.accent} />
              <Text style={st.linkText}>{address}</Text>
            </Pressable>
          ) : null}
          {j.customer.phone ? (
            <Pressable onPress={() => Linking.openURL(`tel:${j.customer.phone.replace(/\s/g, '')}`)} style={st.link}>
              <Ionicons name="call" size={18} color={C.accent} />
              <Text style={st.linkText}>{j.customer.phone}</Text>
            </Pressable>
          ) : null}
          {info([['Installers', j.installers], ['Surveyed', [fmtDate(j.visitDate), j.surveyor].filter(Boolean).join(' by ')]])}
        </Card>

        <Card title={`Materials to load · ${j.windows.length} window${j.windows.length === 1 ? '' : 's'}`} icon="cube">
          {mats.length ? mats.map(([c, n]) => (
            <View key={c} style={st.mat}><Text style={st.code}>{c}</Text><Text style={{ fontWeight: '800', color: C.ink }}>× {n}</Text></View>
          )) : <Text style={{ color: C.muted }}>No product codes recorded.</Text>}
        </Card>

        <Card title="Site & access" icon="home">
          {flags.length ? <Notice kind="warn">{flags.join(' · ')}</Notice> : null}
          {info([
            ['Property', j.site.property], ['Roof covering', j.site.roof], ['Roof pitch', j.site.pitch ? j.site.pitch + '°' : ''],
            ['Storeys', j.site.storeys], ['Internal access', j.site.access], ['Access notes', j.site.accessNotes],
            ['Parking', j.site.parking], ['Hazards & pets', j.site.hazards],
            ['Rooms', j.site.clearRooms ? 'Customer asked to clear rooms' : 'Not agreed, check on arrival'],
          ])}
        </Card>

        {j.installerNotes ? <Card title="Notes from Ian" icon="chatbox-ellipses"><Text style={st.v}>{j.installerNotes}</Text></Card> : null}

        {j.windows.map((w, i) => (
          <View key={w.id} style={st.win}>
            <WindowArt size={w.size} opening={productInfo(w.product)?.opening || 'pivot'} height={100} />
            <View style={{ padding: 14, gap: 10 }}>
              <Text style={st.winTitle}>W{i + 1} · {w.room || 'Window ' + (i + 1)}</Text>
              {info([
                ['Existing', [w.existingMake, w.existingType].filter(Boolean).join(' ')],
                ['Opening size', w.width || w.height ? `${w.width || '?'} × ${w.height || '?'} mm` : ''],
                ['New window', windowCode(w) + (w.customerSupplied ? ' (supplied by customer)' : '')],
                ['Flashing', w.flashing], ['Adaptor', adaptorCode(w)], ['Blind', w.blind],
                ['Extras', [w.trim && 'uPVC finishing trim', w.combo && 'Combination flashing', w.scaffold && 'Scaffold needed'].filter(Boolean).join(', ')],
                ['Notes', w.notes],
              ])}
              {w.photos.length ? <PhotoGallery photos={w.photos} readOnly /> : null}
            </View>
          </View>
        ))}

        {j.photos.length ? <Card title="Survey photos" icon="images"><PhotoGallery photos={j.photos} readOnly /></Card> : null}

        <Button title={busy ? 'Making PDF…' : 'Job pack PDF'} icon="document-outline" kind="ghost" onPress={pdf} disabled={busy} />
        {busy ? <ActivityIndicator color={C.navy} /> : null}

        <Card title="Your notes & photos" icon="create" style={{ borderColor: C.sun, borderWidth: 2 }}>
          <Text style={{ color: C.muted }}>Ian sees these on his app as soon as you have signal.</Text>
          <Field label="Notes for Ian" value={pack.notes} onChangeText={(v) => updatePack(j.id, (p) => { p.notes = v; })} multiline placeholder="Anything found on site, extra work, materials used or left over…" />
          <PhotoGallery photos={pack.photos} onChange={(ph) => updatePack(j.id, (p) => { p.photos = ph; })} emptyText="Before and after photos" />
          <Toggle label="Job complete" sub="Turn on when the job is finished. Ian's app marks it Complete." value={pack.complete} onChange={(v) => updatePack(j.id, (p) => { p.complete = v; })} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  k: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  v: { fontSize: 15, color: C.ink, lineHeight: 21 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#eef4f8', borderRadius: 12, padding: 12 },
  linkText: { color: C.accent, fontWeight: '700', fontSize: 15, flex: 1 },
  mat: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#f3f7fa' },
  code: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontWeight: '700', color: C.navy, fontSize: 14 },
  win: { backgroundColor: C.surface, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  winTitle: { fontSize: 17, fontWeight: '800', color: C.ink },
});
