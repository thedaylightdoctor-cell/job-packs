import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';

export const C = {
  navy: '#17344a',
  navy2: '#21496a',
  sun: '#f2b632',
  sunSoft: '#fff4d6',
  bg: '#eef3f6',
  surface: '#ffffff',
  ink: '#1f2e38',
  muted: '#5a6c78',
  line: '#dbe4ea',
  field: '#f6f9fb',
  accent: '#2a6f9e',
  good: '#22805a',
  goodSoft: '#e2f3ea',
  warn: '#a86a00',
  bad: '#b3362c',
  badSoft: '#fbe6e4',
};

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Card({ title, icon, right, children, style }: { title?: string; icon?: IconName; right?: React.ReactNode; children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[s.card, style]}>
      {title ? (
        <View style={s.cardHead}>
          {icon ? <View style={s.cardIcon}><Ionicons name={icon} size={16} color={C.navy} /></View> : null}
          <Text style={s.cardTitle}>{title}</Text>
          <View style={{ flex: 1 }} />
          {right}
        </View>
      ) : null}
      <View style={{ gap: 14 }}>{children}</View>
    </View>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string; style?: ViewStyle }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor="#9aa9b3" {...rest} style={[s.input, rest.multiline && { minHeight: 84, textAlignVertical: 'top' }]} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Row({ children, gap = 12 }: { children: React.ReactNode; gap?: number }) {
  return <View style={{ flexDirection: 'row', gap }}>{React.Children.map(children, (c) => (c ? <View style={{ flex: 1 }}>{c}</View> : null))}</View>;
}

export function Segmented({ label, options, value, onChange }: { label?: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Label>{label}</Label> : null}
      <View style={s.seg}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Pressable key={o} onPress={() => onChange(o)} style={[s.segBtn, on && s.segOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[s.segText, on && { color: '#fff' }]}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Chips({ options, onPick, value }: { options: string[]; onPick: (v: string) => void; value?: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onPick(o)} style={[s.chip, value === o && s.chipOn]}>
          <Text style={[s.chipText, value === o && { color: '#fff' }]}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={s.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        {sub ? <Text style={s.hint}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.good, false: '#c9d4dc' }} thumbColor="#fff" />
    </Pressable>
  );
}

type BtnKind = 'primary' | 'navy' | 'ghost' | 'danger';
export function Button({ title, icon, onPress, kind = 'primary', disabled, style }: { title: string; icon?: IconName; onPress: () => void; kind?: BtnKind; disabled?: boolean; style?: ViewStyle }) {
  const bg = { primary: C.sun, navy: C.navy, ghost: C.surface, danger: C.surface }[kind];
  const fg = { primary: C.navy, navy: '#fff', ghost: C.navy, danger: C.bad }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, kind === 'ghost' && { borderWidth: 1.5, borderColor: C.line }, kind === 'danger' && { borderWidth: 1.5, borderColor: C.badSoft }, style]}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Notice({ kind = 'info', children, icon }: { kind?: 'info' | 'warn' | 'bad' | 'good'; children: React.ReactNode; icon?: IconName }) {
  const map = { info: ['#e7f0f7', C.accent, 'information-circle'], warn: [C.sunSoft, C.warn, 'alert-circle'], bad: [C.badSoft, C.bad, 'warning'], good: [C.goodSoft, C.good, 'checkmark-circle'] } as const;
  const [bg, fg, ic] = map[kind];
  return (
    <View style={[s.notice, { backgroundColor: bg }]}>
      <Ionicons name={icon || (ic as IconName)} size={18} color={fg} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: C.ink, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export function confirm(title: string, message: string, okText: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: okText, style: 'destructive', onPress: onOk }]);
}

export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    globalThis.alert?.(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: 18, padding: 16, gap: 14, borderWidth: 1, borderColor: C.line, shadowColor: '#17344a', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: C.sunSoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: C.navy },
  label: { fontSize: 13, fontWeight: '700', color: C.muted },
  hint: { fontSize: 13, color: C.muted, lineHeight: 18 },
  input: { backgroundColor: C.field, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink, minHeight: 50 },
  seg: { flexDirection: 'row', backgroundColor: C.field, borderRadius: 12, borderWidth: 1.5, borderColor: C.line, padding: 3, gap: 3 },
  segBtn: { flex: 1, paddingVertical: 11, borderRadius: 9, alignItems: 'center' },
  segOn: { backgroundColor: C.navy },
  segText: { fontWeight: '700', color: C.ink, fontSize: 14 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: C.field, borderWidth: 1.5, borderColor: C.line },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipText: { fontSize: 14, fontWeight: '600', color: C.ink },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  toggleLabel: { fontSize: 15, fontWeight: '600', color: C.ink },
  btn: { minHeight: 54, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontSize: 16, fontWeight: '800' },
  notice: { flexDirection: 'row', gap: 10, borderRadius: 12, padding: 12 },
});
