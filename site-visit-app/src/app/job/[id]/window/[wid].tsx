import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PhotoGallery } from '../../../../components/Photos';
import { Select } from '../../../../components/Select';
import { Button, C, Card, Chips, confirm, Field, Label, Notice, Row, Toggle } from '../../../../components/ui';
import { SizePicker, WindowArt } from '../../../../components/WindowArt';
import {
  adaptorCode, BLIND_TYPES, blindOptions, COMMON_SIZES, flashingFamily, flashingOptions, isDiscontinued, MAKES, OLD_VELUX, oldType,
  priceOf, PRODUCTS, productInfo, ROOMS, sizeLabel, sizesFor, suggestFlashing, variantsFor, windowCode,
} from '../../../../lib/catalog';
import { money } from '../../../../lib/pricing';
import { useStore } from '../../../../lib/store';
import type { Job, WindowItem } from '../../../../lib/types';

export default function WindowScreen() {
  const { id, wid } = useLocalSearchParams<{ id: string; wid: string }>();
  const { getJob, updateJob } = useStore();
  const insets = useSafeAreaInsets();
  const job = getJob(String(id));
  const idx = job ? job.windows.findIndex((w) => w.id === wid) : -1;
  const w = job && idx >= 0 ? job.windows[idx] : undefined;
  if (!job || !w) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text>This window has been removed.</Text></View>;
  }
  const date = job.quoteDate || job.visitDate;

  /** Update this window, then re-pick dependent codes so the choices always fit together. */
  const set = (patch: Partial<WindowItem>, opts: { reflash?: boolean } = {}) =>
    updateJob(job.id, (j: Job) => {
      const t = j.windows.find((x) => x.id === w.id);
      if (!t) return;
      const before = { size: t.size, product: t.product, flashing: t.flashing };
      Object.assign(t, patch);
      // keep the variant valid for the product + size
      if (t.product && t.size) {
        const vs = variantsFor(t.product, t.size, date);
        if (!vs.find((v) => v.value === t.variant)) t.variant = vs[0]?.value || '';
      } else {
        t.variant = '';
      }
      const sizeChanged = before.size !== t.size || before.product !== t.product;
      if (sizeChanged || opts.reflash) {
        const auto = !before.flashing || before.flashing === suggestFlashingFor(j, { ...t, ...before });
        if (auto || sizeChanged) t.flashing = suggestFlashing(j, t, date);
        if (t.blind && sizeChanged) {
          const type = t.blind.split(' ')[0];
          const opts2 = blindOptions(type, t.size, date);
          const suffix = t.blind.split(' ')[2];
          t.blind = opts2.find((o) => o.label === suffix)?.value || opts2[0]?.value || '';
        }
      }
    });
  const suggestFlashingFor = (j: Job, x: WindowItem) => suggestFlashing(j, x, date);

  const ot = oldType(w);
  const nonVelux = w.existingMake !== 'VELUX';
  const p = productInfo(w.product);
  const code = windowCode(w);
  const variants = w.product && w.size ? variantsFor(w.product, w.size, date) : [];
  const allSizes = w.product ? sizesFor(w.product, date) : [];
  const blindType = w.blind ? w.blind.split(' ')[0] : '';
  const fam = flashingFamily(job, w);
  const winPrice = code ? priceOf(code, date) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: `W${idx + 1} ${w.room || 'Window'}` }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <WindowArt size={w.size} opening={p?.opening || 'pivot'} height={170} />
        <View style={st.summary}>
          <Text style={st.sumCode}>{code || 'Choose a replacement below'}</Text>
          {winPrice != null ? <Text style={st.sumPrice}>{money(winPrice)} <Text style={{ fontSize: 12, color: C.muted }}>list ex VAT</Text></Text> : null}
        </View>

        <Card title="Where" icon="location">
          <Field label="Room / location" value={w.room} onChangeText={(v) => set({ room: v })} placeholder="e.g. Bedroom 2, front" />
          <Chips options={ROOMS} value={w.room} onPick={(v) => set({ room: v })} />
        </Card>

        <Card title="Existing window" icon="search">
          <Select label="Make" value={w.existingMake} options={MAKES} onChange={(v) => set({ existingMake: v, existingType: v === 'VELUX' ? w.existingType : '', adaptor: v !== 'VELUX' ? true : w.adaptor }, { reflash: true })} icon="business-outline" />
          {nonVelux ? (
            <>
              <Field label="Model / size on the plate" value={w.existingType} onChangeText={(v) => set({ existingType: v })} placeholder="e.g. Keylite 01, Roto 5/9" autoCapitalize="characters" />
              <Notice kind="info">Non-VELUX: measure frame and reveals. Fit a same-size VELUX with a size-matched ELX adaptor to keep the internal reveal, plus the right roof flashing.</Notice>
            </>
          ) : (
            <Select
              label="VELUX type on the ID plate"
              value={w.existingType}
              options={OLD_VELUX.map((o) => ({ value: o.value, label: o.value, sub: `Replace with ${sizeLabel(o.size)}${o.note ? ' · ' + o.note : ''}` }))}
              onChange={(v) => {
                const o = OLD_VELUX.find((x) => x.value === v);
                set({ existingType: v, size: o ? o.size : w.size, trim: o?.ggl5 ? true : w.trim }, { reflash: true });
              }}
              searchable
              placeholder="Choose the old window"
              icon="pricetag-outline"
            />
          )}
          {ot ? (
            <Notice kind={ot.ggl5 ? 'warn' : 'good'}>
              Replacement size: <Text style={{ fontWeight: '800' }}>{sizeLabel(ot.size)}</Text>{ot.note ? `. ${ot.note}.` : '.'}
              {ot.pre2000 ? ' Pre-2000 window: use EW (tiles) or EL (slate) replacement flashing unless an ELX adaptor is fitted. No insulation collar.' : ''}
            </Notice>
          ) : null}
          <Row>
            <Field label="Width mm" value={w.width} onChangeText={(v) => set({ width: v })} keyboardType="number-pad" />
            <Field label="Height mm" value={w.height} onChangeText={(v) => set({ height: v })} keyboardType="number-pad" />
            <Field label="Pitch °" value={w.pitch} onChangeText={(v) => set({ pitch: v })} keyboardType="number-pad" />
          </Row>
        </Card>

        <Card title="New VELUX window" icon="sunny">
          <Label>Window type</Label>
          <View style={{ gap: 8 }}>
            {PRODUCTS.map((pr) => {
              const on = pr.code === w.product;
              return (
                <Pressable key={pr.code} onPress={() => set({ product: pr.code })} style={[st.prod, on && st.prodOn]}>
                  <Ionicons name={pr.opening === 'pivot' ? 'sync-circle-outline' : 'arrow-up-circle-outline'} size={26} color={on ? '#fff' : C.navy} />
                  <View style={{ flex: 1 }}>
                    <Text style={[st.prodTitle, on && { color: '#fff' }]}>{pr.title}</Text>
                    <Text style={[st.prodSub, on && { color: '#cfe0ec' }]}>{pr.sub}</Text>
                  </View>
                  {on ? <Ionicons name="checkmark-circle" size={24} color={C.sun} /> : null}
                </Pressable>
              );
            })}
          </View>
          <Label>Size</Label>
          <SizePicker value={w.size} onChange={(v) => set({ size: v })} suggested={ot?.size} />
          <Select label="Other sizes" value={COMMON_SIZES.includes(w.size) ? '' : w.size} options={allSizes.map((sz) => ({ value: sz, label: sizeLabel(sz) }))} onChange={(v) => set({ size: v })} placeholder="All sizes for this window" searchable />
          <Select
            label="Glazing / finish"
            value={w.variant}
            options={variants}
            onChange={(v) => set({ variant: v })}
            disabled={!variants.length}
            placeholder={w.size ? 'No codes for this size' : 'Pick a size first'}
            showPrice
            searchable
            hint="0070 is the standard double glazing. 0068 Better Comfort. 0069 / 3069 laminated."
          />
          <Toggle label="Window supplied by customer" sub="Install is still charged, the window is not" value={w.customerSupplied} onChange={(v) => set({ customerSupplied: v })} />
        </Card>

        <Card title="Flashing & adaptor" icon="layers">
          {w.product === 'GBL' ? <Notice kind="good">The GBL low-pitch kit includes its flashing. No extra flashing needed.</Notice> : null}
          <Select
            label="Flashing"
            value={w.flashing}
            options={flashingOptions(w.size, date)}
            onChange={(v) => set({ flashing: v })}
            allowNone="No flashing"
            disabled={!w.size}
            showPrice
            searchable
            hint={w.size && fam ? `Suggested for ${job.site.roof.toLowerCase()}: ${fam}. EDP plain tile · EDW profiled tile · EDL slate · EW/EL replacement kits.` : 'Pick a size first'}
          />
          <Toggle
            label={`ELX adaptor${w.size ? ` (ELX ${w.size} 0000)` : ''}`}
            sub="Keeps the internal reveal when replacing Keylite, Roto, Fakro or older windows"
            value={w.adaptor}
            onChange={(v) => set({ adaptor: v }, { reflash: true })}
          />
          {w.adaptor && w.size && priceOf(adaptorCode(w), date) != null ? <Text style={st.meta}>ELX {w.size} 0000 · {money(priceOf(adaptorCode(w), date)!)} list</Text> : null}
          <Toggle label="uPVC finishing trim" sub="GGL-5 to FK06: covers the 40 mm reveal gap. Added to the quote." value={w.trim} onChange={(v) => set({ trim: v })} />
          <Toggle label="Combination flashing" sub="Coupled windows need dedicated combination flashing" value={w.combo} onChange={(v) => set({ combo: v })} />
          <Toggle label="Needs scaffold" value={w.scaffold} onChange={(v) => set({ scaffold: v })} />
        </Card>

        <Card title="Blind" icon="moon">
          <Select
            label="Blind type"
            value={blindType}
            options={BLIND_TYPES}
            allowNone="No blind"
            onChange={(t) => {
              if (!t) return set({ blind: '' });
              const o = blindOptions(t, w.size, date);
              set({ blind: o[0]?.value || '' });
            }}
            disabled={!w.size}
          />
          {blindType ? (
            <Select label="Colour / version" value={w.blind} options={blindOptions(blindType, w.size, date)} onChange={(v) => set({ blind: v })} showPrice searchable />
          ) : (
            <Text style={st.meta}>No blinds unless the customer asks. Internal blinds only alongside window work.</Text>
          )}
          {w.blind && isDiscontinued(w.blind) ? <Notice kind="bad">This blind is discontinued from 1 February 2027. Order before then or choose another colour.</Notice> : null}
        </Card>

        <Card title="Photos" icon="camera">
          <PhotoGallery photos={w.photos} onChange={(ph) => set({ photos: ph })} emptyText="ID plate, inside, outside, reveals" />
        </Card>

        <Card title="Notes" icon="create">
          <Field label="Notes for this window" value={w.notes} onChangeText={(v) => set({ notes: v })} multiline placeholder="Lining, structure, damp, blinds to keep…" />
        </Card>

        <Button title="Done" icon="checkmark" kind="navy" onPress={() => router.back()} />
        <Button
          title="Remove this window"
          icon="trash-outline"
          kind="danger"
          onPress={() => confirm('Remove this window?', 'Its photos and details will be deleted.', 'Remove', () => {
            updateJob(job.id, (j) => { j.windows = j.windows.filter((x) => x.id !== w.id); });
            router.back();
          })}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.line },
  sumCode: { fontSize: 18, fontWeight: '800', color: C.navy, flexShrink: 1 },
  sumPrice: { fontSize: 17, fontWeight: '800', color: C.ink },
  prod: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: C.field, borderWidth: 1.5, borderColor: C.line },
  prodOn: { backgroundColor: C.navy, borderColor: C.navy },
  prodTitle: { fontSize: 16, fontWeight: '800', color: C.ink },
  prodSub: { fontSize: 13, color: C.muted },
  meta: { fontSize: 13, color: C.muted },
});
