import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Option } from '../lib/catalog';
import { money } from '../lib/pricing';
import { C, Label, type IconName } from './ui';

type Props = {
  label: string;
  value: string;
  options: (Option | string)[];
  onChange: (v: string) => void;
  placeholder?: string;
  icon?: IconName;
  allowNone?: string; // label for a "none" choice
  searchable?: boolean;
  showPrice?: boolean;
  disabled?: boolean;
  hint?: string;
};

const norm = (o: Option | string): Option => (typeof o === 'string' ? { value: o, label: o } : o);

/** A dropdown that opens a large, thumb-friendly sheet. Works the same on iPhone, Android and web. */
export function Select({ label, value, options, onChange, placeholder = 'Choose…', icon, allowNone, searchable, showPrice, disabled, hint }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const insets = useSafeAreaInsets();
  const opts = useMemo(() => options.map(norm), [options]);
  const current = opts.find((o) => o.value === value);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const base = t ? opts.filter((o) => (o.label + ' ' + (o.sub || '') + ' ' + o.value).toLowerCase().includes(t)) : opts;
    return allowNone ? [{ value: '', label: allowNone }, ...base] : base;
  }, [opts, q, allowNone]);

  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <Pressable
        disabled={disabled}
        onPress={() => { setQ(''); setOpen(true); }}
        style={({ pressed }) => [st.field, disabled && { opacity: 0.5 }, pressed && { borderColor: C.accent }]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label || value || placeholder}`}
      >
        {icon ? <Ionicons name={icon} size={18} color={C.navy} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={[st.value, !current && !value && { color: '#9aa9b3' }]} numberOfLines={1}>
            {current?.label || value || (allowNone && !value ? allowNone : placeholder)}
          </Text>
          {current?.sub ? <Text style={st.sub} numberOfLines={1}>{current.sub}</Text> : null}
        </View>
        {showPrice && current?.price != null ? <Text style={st.price}>{money(current.price)}</Text> : null}
        <Ionicons name="chevron-down" size={20} color={C.muted} />
      </Pressable>
      {current?.warn ? <Text style={st.warn}>⚠ {current.warn}</Text> : null}
      {hint ? <Text style={st.hint}>{hint}</Text> : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={st.backdrop} onPress={() => setOpen(false)} />
        <View style={[st.sheet, { paddingBottom: insets.bottom + 8 }]}>
          <View style={st.grab} />
          <View style={st.sheetHead}>
            <Text style={st.sheetTitle}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityLabel="Close">
              <Ionicons name="close-circle" size={28} color={C.muted} />
            </Pressable>
          </View>
          {searchable || opts.length > 12 ? (
            <View style={st.search}>
              <Ionicons name="search" size={18} color={C.muted} />
              <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor="#9aa9b3" style={st.searchInput} autoCapitalize="characters" />
            </View>
          ) : null}
          <FlatList
            data={list}
            keyExtractor={(o) => o.value || '__none'}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={30}
            renderItem={({ item }) => {
              const on = item.value === value;
              return (
                <Pressable onPress={() => { onChange(item.value); setOpen(false); }} style={({ pressed }) => [st.opt, on && st.optOn, pressed && { backgroundColor: '#eef4f8' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[st.optLabel, on && { color: C.navy }]}>{item.label}</Text>
                    {item.sub ? <Text style={st.sub}>{item.sub}</Text> : null}
                    {item.warn ? <Text style={st.warn}>⚠ {item.warn}</Text> : null}
                  </View>
                  {showPrice && item.price != null ? <Text style={st.price}>{money(item.price)}</Text> : null}
                  {on ? <Ionicons name="checkmark-circle" size={22} color={C.good} /> : null}
                </Pressable>
              );
            }}
            ListEmptyComponent={<Text style={[st.hint, { padding: 20, textAlign: 'center' }]}>Nothing matches.</Text>}
          />
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.field, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 54 },
  value: { fontSize: 16, fontWeight: '600', color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginTop: 1 },
  price: { fontSize: 14, fontWeight: '700', color: C.navy, fontVariant: ['tabular-nums'] },
  warn: { fontSize: 13, color: C.bad, fontWeight: '600' },
  hint: { fontSize: 13, color: C.muted },
  backdrop: { flex: 1, backgroundColor: 'rgba(10,24,36,0.45)' },
  sheet: { maxHeight: '78%', backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 12 },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: C.navy },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.field, borderRadius: 12, paddingHorizontal: 12, marginHorizontal: 4, marginBottom: 8, borderWidth: 1.5, borderColor: C.line },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: C.ink },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12 },
  optOn: { backgroundColor: '#eaf3ee' },
  optLabel: { fontSize: 16, fontWeight: '600', color: C.ink },
});
