import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PhotoGallery } from '../../../components/Photos';
import { Select } from '../../../components/Select';
import { SyncPill } from '../../../components/SyncPill';
import { Button, C, Card, Chips, confirm, Field, Label, Notice, notify, Row, Segmented, Toggle } from '../../../components/ui';
import { WindowArt } from '../../../components/WindowArt';
import { bookFor, productInfo, ROOFS, windowCode } from '../../../lib/catalog';
import { fmtDate, jobPackHtml, makeAndShare, materials, packFileName, quoteFileName, quoteHtml } from '../../../lib/documents';
import { buildQuote, money, validUntil } from '../../../lib/pricing';
import { STATUSES, statusStyle } from '../../../lib/status';
import { newWindow, today, uid, useStore } from '../../../lib/store';
import type { Job } from '../../../lib/types';

type Tab = 'details' | 'windows' | 'price' | 'send';
const TABS: { key: Tab; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'details', label: 'Details', icon: 'person-circle-outline' },
  { key: 'windows', label: 'Windows', icon: 'grid-outline' },
  { key: 'price', label: 'Price', icon: 'cash-outline' },
  { key: 'send', label: 'Send', icon: 'paper-plane-outline' },
];

export default function JobScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const { getJob, updateJob } = useStore();
  const [tab, setTab] = useState<Tab>(tabParam || 'details');
  const insets = useSafeAreaInsets();
  const job = getJob(String(id));
  if (!job) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text>This job has been deleted.</Text></View>;
  }
  const up = (fn: (j: Job) => void) => updateJob(job.id, fn);
  const ss = statusStyle(job.status);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: job.customer.name || 'New site visit' }} />
      <View style={st.tabs}>
        {TABS.map((t) => {
          const on = t.key === tab;
          const badge = t.key === 'windows' ? job.windows.length : undefined;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={[st.tab, on && st.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Ionicons name={t.icon} size={20} color={on ? C.navy : '#b9cddc'} />
              <Text style={[st.tabText, on && { color: C.navy }]}>{t.label}{badge ? ` ${badge}` : ''}</Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={st.statusRow}>
          <View style={[st.pill, { backgroundColor: ss.bg }]}><Text style={[st.pillText, { color: ss.fg }]}>{ss.label}</Text></View>
          <SyncPill />
        </View>
        {job.example ? <Notice kind="warn">This is an example job so you can try everything. It stays on this device and is never synced. Delete it from the Send tab when you are done.</Notice> : null}
        {job.fromInstallers && tab !== 'send' && (job.fromInstallers.notes || job.fromInstallers.photos.length || job.fromInstallers.completedAt) ? (
          <Pressable onPress={() => setTab('send')}><Notice kind="good" icon="construct">The installers have sent notes or photos back. See the Send tab.</Notice></Pressable>
        ) : null}
        {tab === 'details' && <Details job={job} up={up} />}
        {tab === 'windows' && <Windows job={job} up={up} />}
        {tab === 'price' && <PriceTab job={job} up={up} />}
        {tab === 'send' && <SendTab job={job} up={up} />}
        <TabNav tab={tab} setTab={setTab} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TabNav({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const i = TABS.findIndex((t) => t.key === tab);
  const next = TABS[i + 1];
  if (!next) return null;
  return <Button title={`Next: ${next.label}`} icon="arrow-forward" kind="navy" onPress={() => setTab(next.key)} />;
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Field label={label} value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" hint={value ? fmtDate(value) : 'Not set'} />
      <Chips options={['Today']} onPick={() => onChange(today())} />
    </View>
  );
}

// ---------------- Details ----------------
function Details({ job, up }: { job: Job; up: (fn: (j: Job) => void) => void }) {
  return (
    <>
      <Card title="Customer" icon="person">
        <Field label="Name" value={job.customer.name} onChangeText={(v) => up((j) => { j.customer.name = v; })} placeholder="Full name" autoComplete="name" />
        <Row>
          <Field label="Phone" value={job.customer.phone} onChangeText={(v) => up((j) => { j.customer.phone = v; })} keyboardType="phone-pad" />
          <Field label="Email" value={job.customer.email} onChangeText={(v) => up((j) => { j.customer.email = v; })} keyboardType="email-address" autoCapitalize="none" />
        </Row>
        <Field label="Address" value={job.customer.address} onChangeText={(v) => up((j) => { j.customer.address = v; })} placeholder="House, street, town" />
        <Field label="Postcode" value={job.customer.postcode} onChangeText={(v) => up((j) => { j.customer.postcode = v.toUpperCase(); })} autoCapitalize="characters" />
      </Card>

      <Card title="Visit" icon="calendar">
        <Row>
          <DateField label="Visit date" value={job.visitDate} onChange={(v) => up((j) => { j.visitDate = v; })} />
          <Field label="Surveyed by" value={job.surveyor} onChangeText={(v) => up((j) => { j.surveyor = v; })} />
        </Row>
      </Card>

      <Card title="Roof & access" icon="home">
        <Field label="Property" value={job.site.property} onChangeText={(v) => up((j) => { j.site.property = v; })} placeholder="e.g. Semi-detached, loft conversion" />
        <Chips options={['Detached', 'Semi-detached', 'Terrace', 'Bungalow', 'Flat', 'Loft conversion']} onPick={(v) => up((j) => { j.site.property = j.site.property ? `${j.site.property}, ${v.toLowerCase()}` : v; })} />
        <Select label="Roof covering" icon="layers-outline" value={job.site.roof} options={ROOFS} onChange={(v) => up((j) => { j.site.roof = v; })} hint="Sets the suggested flashing: plain tile EDP, profiled tile EDW, slate EDL." />
        <Row>
          <Field label="Roof pitch °" value={job.site.pitch} onChangeText={(v) => up((j) => { j.site.pitch = v; })} keyboardType="number-pad" />
          <Field label="Storeys" value={job.site.storeys} onChangeText={(v) => up((j) => { j.site.storeys = v; })} keyboardType="number-pad" />
        </Row>
        {Number(job.site.pitch) > 0 && Number(job.site.pitch) < 15 ? <Notice kind="warn">Below 15°: standard windows are not suitable. Consider the GBL low-pitch kit.</Notice> : null}
        <Segmented label="Internal access" options={['Stairs', 'Loft ladder', 'Other']} value={job.site.access} onChange={(v) => up((j) => { j.site.access = v; })} />
        <Field label="Access notes" value={job.site.accessNotes} onChangeText={(v) => up((j) => { j.site.accessNotes = v; })} placeholder="Narrow stairs, low ceilings, furniture…" />
        <Segmented label="Work from inside" options={['Yes', 'No', 'Check']} value={job.site.inside} onChange={(v) => up((j) => { j.site.inside = v; })} />
        <Segmented label="Scaffold" options={['Not needed', 'Needed', 'Check']} value={job.site.scaffold} onChange={(v) => up((j) => { j.site.scaffold = v; })} />
        <Field label="Parking" value={job.site.parking} onChangeText={(v) => up((j) => { j.site.parking = v; })} placeholder="Driveway, permit, road…" />
        <Field label="Hazards & pets" value={job.site.hazards} onChangeText={(v) => up((j) => { j.site.hazards = v; })} multiline placeholder="Asbestos risk, pets, fragile items, conservatory below…" />
        <Toggle label="Customer told to clear rooms" sub="Move furniture and fragile items before we arrive" value={job.site.clearRooms} onChange={(v) => up((j) => { j.site.clearRooms = v; })} />
      </Card>

      <Card title="General photos" icon="camera">
        <PhotoGallery photos={job.photos} onChange={(p) => up((j) => { j.photos = p; })} emptyText="Front of house, roof, access, parking" />
      </Card>
    </>
  );
}

// ---------------- Windows ----------------
function Windows({ job, up }: { job: Job; up: (fn: (j: Job) => void) => void }) {
  const date = job.quoteDate || job.visitDate;
  const add = () => {
    const w = newWindow();
    up((j) => { j.windows.push(w); });
    router.push(`/job/${job.id}/window/${w.id}`);
  };
  return (
    <>
      {job.windows.length === 0 ? (
        <Card>
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 10 }}>
            <Ionicons name="grid-outline" size={40} color={C.muted} />
            <Text style={{ fontSize: 17, fontWeight: '800', color: C.ink }}>No windows yet</Text>
            <Text style={{ color: C.muted, textAlign: 'center' }}>Add each roof window you looked at. You can pick the replacement, flashing and blind from lists.</Text>
          </View>
        </Card>
      ) : null}
      {job.windows.map((w, i) => {
        const code = windowCode(w);
        const p = productInfo(w.product);
        return (
          <Pressable key={w.id} onPress={() => router.push(`/job/${job.id}/window/${w.id}`)} style={({ pressed }) => [st.win, pressed && { opacity: 0.92 }]}>
            <WindowArt size={w.size} opening={p?.opening || 'pivot'} height={110} />
            <View style={{ padding: 14, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={st.num}><Text style={st.numText}>W{i + 1}</Text></View>
                <Text style={st.winTitle} numberOfLines={1}>{w.room || 'Window ' + (i + 1)}</Text>
                <View style={{ flex: 1 }} />
                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </View>
              <Text style={st.winLine}>{[w.existingMake, w.existingType].filter(Boolean).join(' ') || 'Existing window not recorded'} → <Text style={{ fontWeight: '800', color: C.navy }}>{code || 'choose replacement'}</Text></Text>
              <Text style={st.winLine}>{[w.flashing, w.adaptor && w.size ? `ELX ${w.size} 0000` : '', w.blind].filter(Boolean).join(' · ') || 'No flashing chosen yet'}</Text>
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 2 }}>
                <Text style={st.meta}><Ionicons name="camera-outline" size={12} /> {w.photos.length} photo{w.photos.length === 1 ? '' : 's'}</Text>
                {!code ? <Text style={[st.meta, { color: C.bad, fontWeight: '700' }]}>Needs a product</Text> : null}
                {code && !bookFor(date).prices[code] ? <Text style={[st.meta, { color: C.bad }]}>No list price</Text> : null}
              </View>
            </View>
          </Pressable>
        );
      })}
      <Button title="Add a window" icon="add-circle" onPress={add} />
    </>
  );
}

// ---------------- Price ----------------
function PriceTab({ job, up }: { job: Job; up: (fn: (j: Job) => void) => void }) {
  const { settings } = useStore();
  const date = job.quoteDate || job.visitDate;
  const book = bookFor(date);
  const q = buildQuote(job, settings, book.name);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [exDesc, setExDesc] = useState('');
  const [exAmt, setExAmt] = useState('');

  const startEdit = (key: string, v: number | null) => { setEditing(key); setDraft(v != null ? String(v) : ''); };
  const saveEdit = (key: string, raw: string = draft) => {
    const n = raw.trim() === '' ? null : Number(raw.replace(/[£,]/g, ''));
    if (n != null && isNaN(n)) { notify('Price', 'Please enter a number, for example 504 or 504.50'); return; }
    up((j) => {
      if (key === 'install') { j.installOverride = n == null ? '' : String(n); return; }
      const [wid, code] = key.split(':');
      const w = j.windows.find((x) => x.id === wid);
      if (w && code) { if (n == null) delete w.prices[code]; else w.prices[code] = n; }
      const e = j.extras.find((x) => x.id === key);
      if (e && n != null) e.amount = n;
    });
    setEditing(null);
  };

  return (
    <>
      <Card title="Price list" icon="pricetags">
        <DateField label="Quote date" value={job.quoteDate} onChange={(v) => up((j) => { j.quoteDate = v; })} />
        <Notice kind="info">Using <Text style={{ fontWeight: '800' }}>{book.name}</Text> list prices (ex VAT). Quotes dated from 1 January 2027 use the February 2027 file. Valid until {validUntil(job.quoteDate)}.</Notice>
      </Card>

      <Card title="Quote lines" icon="list" right={<Text style={{ color: C.muted, fontSize: 12 }}>Tap a price to change it</Text>}>
        {q.lines.length === 0 ? <Text style={{ color: C.muted }}>Add windows first. Prices fill in from the price list automatically.</Text> : null}
        {q.lines.map((l) => (
          <View key={l.key} style={st.line}>
            <View style={{ flex: 1, gap: 2 }}>
              {l.code ? <Text style={st.code}>{l.code}</Text> : null}
              <Text style={st.lineDesc}>{l.description}</Text>
              {l.overridden && l.listUnit != null ? <Text style={st.meta}>List price {money(l.listUnit)}</Text> : null}
              {l.warn ? <Text style={{ color: C.bad, fontSize: 13, fontWeight: '600' }}>⚠ {l.warn}</Text> : null}
            </View>
            {editing === l.key ? (
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <TextInput value={draft} onChangeText={setDraft} keyboardType="decimal-pad" autoFocus style={st.priceInput} placeholder="List" onSubmitEditing={() => saveEdit(l.key)} />
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {l.kind !== 'extra' ? <Pressable onPress={() => saveEdit(l.key, '')}><Text style={st.link}>Reset</Text></Pressable> : null}
                  <Pressable onPress={() => saveEdit(l.key)}><Text style={[st.link, { color: C.good }]}>Save</Text></Pressable>
                </View>
              </View>
            ) : (
              <Pressable onPress={() => (l.kind === 'trim' ? null : startEdit(l.key, l.unit))} style={[st.priceBtn, l.unit == null && { backgroundColor: C.badSoft }, l.overridden && { backgroundColor: C.sunSoft }]}>
                <Text style={[st.price, l.unit == null && { color: C.bad }]}>{l.unit == null ? 'Add price' : money(l.unit)}</Text>
              </Pressable>
            )}
            {l.kind === 'extra' ? (
              <Pressable onPress={() => up((j) => { j.extras = j.extras.filter((e) => e.id !== l.key); })} hitSlop={10} accessibilityLabel="Remove extra">
                <Ionicons name="close-circle" size={22} color={C.muted} />
              </Pressable>
            ) : null}
          </View>
        ))}
      </Card>

      <Card title="Add an extra" icon="add-circle">
        <Chips options={['Scaffold uplift', 'Internal trim', 'Making good', 'Disposal']} onPick={setExDesc} value={exDesc} />
        <Row>
          <Field label="Description" value={exDesc} onChangeText={setExDesc} placeholder="What is it?" />
          <Field label="£ ex VAT" value={exAmt} onChangeText={setExAmt} keyboardType="decimal-pad" placeholder="0.00" />
        </Row>
        <Button title="Add to quote" icon="add" kind="ghost" disabled={!exDesc || !exAmt || isNaN(Number(exAmt))} onPress={() => {
          const amount = Number(exAmt);
          up((j) => { j.extras.push({ id: uid(), description: exDesc, amount }); });
          setExDesc(''); setExAmt('');
        }} />
      </Card>

      <View style={st.totals}>
        <TotalRow label="Subtotal ex VAT" value={money(q.subtotal)} />
        <TotalRow label={`VAT ${Math.round(settings.vatRate * 100)}%`} value={money(q.vat)} />
        <View style={{ height: 1, backgroundColor: '#2f5677', marginVertical: 6 }} />
        <TotalRow label="Total inc VAT" value={money(q.total)} big />
        <Text style={{ color: '#b9cddc', fontSize: 12, marginTop: 6 }}>Installation: £{settings.installFirst} first window + £{settings.installEach} each extra window. Change rates in Settings.</Text>
      </View>
      {q.missing.length ? <Notice kind="bad">{q.missing.length} item{q.missing.length === 1 ? ' has' : 's have'} no price. The quote will be marked PROVISIONAL until you add one.</Notice> : null}
    </>
  );
}

function TotalRow({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <Text style={{ color: big ? '#fff' : '#cfe0ec', fontSize: big ? 18 : 15, fontWeight: big ? '800' : '600' }}>{label}</Text>
      <Text style={{ color: big ? C.sun : '#fff', fontSize: big ? 26 : 16, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

// ---------------- Send ----------------
function SendTab({ job, up }: { job: Job; up: (fn: (j: Job) => void) => void }) {
  const { settings, deleteJob, duplicateJob, profiles } = useStore();
  const [busy, setBusy] = useState<'quote' | 'pack' | null>(null);
  const installers = profiles.filter((p) => p.role === 'installer');
  const fb = job.fromInstallers;
  const toggleInstaller = (pid: string) => up((j) => {
    const cur = j.assigned ?? [];
    j.assigned = cur.includes(pid) ? cur.filter((x) => x !== pid) : [...cur, pid];
    j.installers = installers.filter((p) => j.assigned!.includes(p.id)).map((p) => p.name).join(' & ');
  });
  const date = job.quoteDate || job.visitDate;
  const q = buildQuote(job, settings, bookFor(date).name);
  const mats = materials(job);
  const noProduct = job.windows.filter((w) => !windowCode(w)).length;

  const run = async (kind: 'quote' | 'pack') => {
    try {
      setBusy(kind);
      if (kind === 'quote') {
        await makeAndShare(quoteHtml(job, settings, bookFor(date).name), quoteFileName(job));
        if (job.status === 'survey') up((j) => { j.status = 'quoted'; });
      } else {
        await makeAndShare(await jobPackHtml(job), packFileName(job));
      }
    } catch (e) {
      notify('Could not make the PDF', String((e as Error)?.message || e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Card title="Customer quotation" icon="document-text">
        <Row>
          <Field label="Quote number" value={job.quoteNo} onChangeText={(v) => up((j) => { j.quoteNo = v.trim(); })} placeholder="e.g. 3084" autoCapitalize="characters" />
          <Select label="Revision" value={job.revision} options={['R00', 'R01', 'R02', 'R03', 'R04', 'R05']} onChange={(v) => up((j) => { j.revision = v; })} />
        </Row>
        <Text style={st.meta}>Take the next number from your Quotation Register. The app does not number quotes itself.</Text>
        <Field label="Job notes for the quote" value={job.quoteNotes} onChangeText={(v) => up((j) => { j.quoteNotes = v; })} multiline placeholder="Job-specific inclusions or exclusions, e.g. subject to a site visit to check access" />
        <View style={st.sum}>
          <Text style={st.meta}>{job.windows.length} window{job.windows.length === 1 ? '' : 's'} · valid until {validUntil(job.quoteDate)}</Text>
          <Text style={{ fontSize: 26, fontWeight: '800', color: C.navy }}>{money(q.total)} <Text style={{ fontSize: 14, color: C.muted, fontWeight: '600' }}>inc VAT</Text></Text>
        </View>
        {noProduct ? <Notice kind="warn">{noProduct} window{noProduct === 1 ? ' has' : 's have'} no replacement chosen yet.</Notice> : null}
        {q.missing.length ? <Notice kind="bad">Some prices are missing, so the quote will say PROVISIONAL.</Notice> : null}
        <Notice kind="info">The customer sees each product but only three prices: Subtotal ex VAT, VAT and Total inc VAT.</Notice>
        <Button title={busy === 'quote' ? 'Making quote…' : 'Make quote PDF & share'} icon="share-outline" onPress={() => run('quote')} disabled={!!busy || !job.windows.length} />
      </Card>

      <Card title="Installer job pack" icon="construct">
        <Label>Materials to load</Label>
        {mats.length ? mats.map(([c, n]) => (
          <View key={c} style={st.mat}><Text style={st.code}>{c}</Text><Text style={{ fontWeight: '800', color: C.ink }}>× {n}</Text></View>
        )) : <Text style={st.meta}>Add product codes on the Windows tab.</Text>}
        <DateField label="Install date" value={job.installDate} onChange={(v) => up((j) => { j.installDate = v; })} />
        <Label>Share the job pack with</Label>
        {installers.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {installers.map((p) => {
              const on = (job.assigned ?? []).includes(p.id);
              return (
                <Pressable key={p.id} onPress={() => toggleInstaller(p.id)} style={[st.who, on && st.whoOn]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                  <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={on ? '#fff' : C.muted} />
                  <Text style={{ fontWeight: '700', fontSize: 15, color: on ? '#fff' : C.ink }}>{p.name}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : <Text style={st.meta}>No installer accounts yet. They appear here once they are set up online.</Text>}
        {(job.assigned ?? []).length ? (
          job.status === 'booked' || job.status === 'done'
            ? <Notice kind="good">Shared: the job pack is on their phones (no prices).</Notice>
            : <Notice kind="info">They will see this job pack once the status below is set to Booked.</Notice>
        ) : null}
        <Field label="Installers (names on the PDF)" value={job.installers} onChangeText={(v) => up((j) => { j.installers = v; })} placeholder="Names" />
        <Field label="Notes for installers" value={job.installerNotes} onChangeText={(v) => up((j) => { j.installerNotes = v; })} multiline placeholder="Key safe, parking, customer preferences, where to put waste…" />
        <Notice kind="good">Job packs never include prices.</Notice>
        <Button title={busy === 'pack' ? 'Making job pack…' : 'Make job pack PDF & share'} icon="share-social-outline" kind="navy" onPress={() => run('pack')} disabled={!!busy} />
      </Card>
      {busy ? <ActivityIndicator color={C.navy} /> : null}

      {fb && (fb.notes || fb.photos.length || fb.completedAt) ? (
        <Card title="From the installers" icon="construct" style={{ borderColor: C.good, borderWidth: 2 }}>
          {fb.completedAt ? <Notice kind="good">Marked complete{fb.completedBy ? ` by ${fb.completedBy}` : ''} on {new Date(fb.completedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.</Notice> : null}
          {fb.notes ? <Text style={{ fontSize: 15, color: C.ink, lineHeight: 21 }}>{fb.notes}</Text> : null}
          {fb.photos.length ? <PhotoGallery photos={fb.photos} readOnly /> : null}
        </Card>
      ) : null}

      <Card title="Status" icon="flag">
        <Select label="Job status" value={job.status} options={STATUSES.map((s) => ({ value: s.key, label: s.label }))} onChange={(v) => up((j) => { j.status = v as Job['status']; })} />
      </Card>

      <Card title="This job" icon="ellipsis-horizontal-circle">
        <Button title="Copy as a new job" icon="copy-outline" kind="ghost" onPress={() => { const c = duplicateJob(job.id); if (c) router.replace(`/job/${c.id}`); }} />
        <Button title="Delete this job" icon="trash-outline" kind="danger" onPress={() => confirm('Delete this job?', 'The job and its photos will be removed from all your devices and from the installers. This cannot be undone.', 'Delete', () => { deleteJob(job.id); router.back(); })} />
      </Card>
      <View style={{ alignItems: 'center', opacity: 0.6, paddingTop: 4 }}>
        <Image source={require('../../../../assets/logo.jpg')} style={{ width: 120, height: 67 }} contentFit="contain" />
      </View>
    </>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: C.navy, paddingHorizontal: 8, paddingBottom: 8, gap: 6 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, gap: 2 },
  tabOn: { backgroundColor: C.sun },
  tabText: { color: '#b9cddc', fontWeight: '800', fontSize: 12 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  win: { backgroundColor: C.surface, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  num: { backgroundColor: C.navy, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 },
  numText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  winTitle: { fontSize: 17, fontWeight: '800', color: C.ink, flexShrink: 1 },
  winLine: { fontSize: 14, color: C.ink },
  meta: { fontSize: 13, color: C.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#edf2f5' },
  code: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontWeight: '700', color: C.navy, fontSize: 14 },
  lineDesc: { fontSize: 14, color: C.ink },
  priceBtn: { backgroundColor: '#eef4f8', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, minWidth: 92, alignItems: 'flex-end' },
  price: { fontSize: 15, fontWeight: '800', color: C.navy, fontVariant: ['tabular-nums'] },
  priceInput: { borderWidth: 1.5, borderColor: C.accent, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, width: 110, fontSize: 16, textAlign: 'right', backgroundColor: '#fff' },
  link: { color: C.accent, fontWeight: '800', fontSize: 14 },
  totals: { backgroundColor: C.navy, borderRadius: 18, padding: 16, gap: 6 },
  sum: { backgroundColor: '#eef4f8', borderRadius: 14, padding: 14, gap: 2 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.field },
  whoOn: { backgroundColor: C.good, borderColor: C.good },
  mat: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#f3f7fa' },
});
