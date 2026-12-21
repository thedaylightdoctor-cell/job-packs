import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SyncPill } from '../components/SyncPill';
import { Button, C, Card, confirm, Field, Notice, Row } from '../components/ui';
import { useAuth } from '../lib/auth';
import { COMPANY } from '../lib/documents';
import { installCharge, money } from '../lib/pricing';
import { syncLabel, useStore } from '../lib/store';
import { DEFAULT_SETTINGS } from '../lib/types';
import { router } from 'expo-router';

function Account() {
  const { session, signOut, changePassword } = useAuth();
  const [pw, setPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { user, sync, syncNow, clearLocal } = useStore();
  const out = async () => {
    await clearLocal();
    await signOut();
  };
  return (
    <Card title="Account" icon="person-circle">
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: C.ink }}>{user.name}</Text>
        <Text style={{ color: C.muted }}>{session?.user.email} · {user.role === 'admin' ? 'Admin: all jobs and prices' : 'Installer: job packs only'}</Text>
      </View>
      <SyncPill />
      {sync.state === 'error' && sync.message ? <Notice kind="bad">{sync.message}</Notice> : null}
      <Row>
        <Button title="Sync now" icon="sync" kind="ghost" onPress={syncNow} />
        <Button
          title="Sign out"
          icon="log-out-outline"
          kind="danger"
          onPress={() => confirm(
            'Sign out?',
            sync.pending
              ? `${syncLabel(sync)}. If you sign out now those changes will be lost. Get signal and sync first if you can.`
              : 'Your jobs stay safe online. Sign in again to get them back.',
            'Sign out',
            out,
          )}
        />
      </Row>
      <Field label="New password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" placeholder="At least 8 characters" />
      {pwMsg ? <Notice kind={pwMsg.ok ? 'good' : 'bad'}>{pwMsg.text}</Notice> : null}
      <Button
        title="Change password"
        icon="key-outline"
        kind="ghost"
        disabled={!pw}
        onPress={async () => {
          const e = await changePassword(pw);
          setPwMsg(e ? { ok: false, text: e } : { ok: true, text: 'Password changed. Use the new one next time you sign in.' });
          if (!e) setPw('');
        }}
      />
    </Card>
  );
}

export default function SettingsScreen() {
  const { user } = useStore();
  if (user.role !== 'admin') {
    return (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Account />
        <Notice kind="info">Job packs come from Ian’s app. They never include prices. Your notes, photos and “Job complete” go back to Ian when you have signal.</Notice>
      </ScrollView>
    );
  }
  return <AdminSettings />;
}

function AdminSettings() {
  const { settings, saveSettings, addExample } = useStore();
  const [f, setF] = useState({
    surveyor: settings.surveyor,
    installFirst: String(settings.installFirst),
    installEach: String(settings.installEach),
    trimPrice: String(settings.trimPrice),
    vat: String(Math.round(settings.vatRate * 100)),
  });
  const num = (v: string, d: number) => (v.trim() === '' || isNaN(Number(v)) ? d : Number(v));
  const preview = { ...settings, installFirst: num(f.installFirst, 500), installEach: num(f.installEach, 300) };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Account />
      <Card title="You" icon="person">
        <Field label="Default surveyor" value={f.surveyor} onChangeText={(v) => setF({ ...f, surveyor: v })} />
      </Card>
      <Card title="Customer prices (ex VAT)" icon="cash">
        <Row>
          <Field label="Install: first window £" value={f.installFirst} onChangeText={(v) => setF({ ...f, installFirst: v })} keyboardType="decimal-pad" />
          <Field label="Each extra window £" value={f.installEach} onChangeText={(v) => setF({ ...f, installEach: v })} keyboardType="decimal-pad" />
        </Row>
        <Text style={{ color: C.muted }}>
          1 window {money(installCharge(1, preview))} · 2 windows {money(installCharge(2, preview))} · 3 windows {money(installCharge(3, preview))}
        </Text>
        <Row>
          <Field label="uPVC trim per window £" value={f.trimPrice} onChangeText={(v) => setF({ ...f, trimPrice: v })} keyboardType="decimal-pad" />
          <Field label="VAT %" value={f.vat} onChangeText={(v) => setF({ ...f, vat: v })} keyboardType="decimal-pad" />
        </Row>
        <Notice kind="info">Materials are charged at full VELUX list price from the built-in price files. You can change any single price on the Price tab of a job.</Notice>
      </Card>
      <Button
        title="Save settings"
        icon="checkmark"
        onPress={() => {
          saveSettings({
            surveyor: f.surveyor || DEFAULT_SETTINGS.surveyor,
            installFirst: num(f.installFirst, DEFAULT_SETTINGS.installFirst),
            installEach: num(f.installEach, DEFAULT_SETTINGS.installEach),
            trimPrice: num(f.trimPrice, DEFAULT_SETTINGS.trimPrice),
            vatRate: num(f.vat, 20) / 100,
          });
          router.back();
        }}
      />
      <Card title="Company details on quotes" icon="business">
        <View style={{ gap: 4 }}>
          {[COMPANY.name, COMPANY.address, `${COMPANY.phone} · ${COMPANY.mobile}`, COMPANY.email, COMPANY.web, `Company No. ${COMPANY.companyNo} · VAT No. ${COMPANY.vatNo}`].map((l) => (
            <Text key={l} style={{ color: C.ink }}>{l}</Text>
          ))}
        </View>
      </Card>
      <Card title="Practice job" icon="school">
        <Text style={{ color: C.ink, marginBottom: 12 }}>Adds the example job (2 windows, marked TEST ONLY) so you can try every screen, the quote and the job pack. It is never synced. Delete it from its Send tab when you are done.</Text>
        <Button
          title="Add example job"
          icon="add-circle"
          kind="ghost"
          onPress={() => {
            const j = addExample();
            router.replace(`/job/${j.id}`);
          }}
        />
      </Card>
      <Card title="Price files" icon="pricetags">
        <Text style={{ color: C.ink }}>VELUX Product Master File V-GB February 2027 (quotes dated from 1 January 2027) and V-GB July 2026 (earlier quotes). List prices only; no trade discounts or costs are stored in this app.</Text>
      </Card>
    </ScrollView>
  );
}
