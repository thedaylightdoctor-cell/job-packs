import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { COMMON_SIZES, dims } from '../lib/catalog';
import { C } from './ui';

/** A roof window drawn to scale on a tiled roof. Centre-pivot shows the top handle bar; top-hung shows the hinge. */
export function WindowArt({ size, opening, height = 150 }: { size: string; opening: 'pivot' | 'tophung'; height?: number }) {
  const d = dims(size) || { w: 78, h: 118 };
  const W = 300, H = 170;
  const scale = 0.62;
  const ww = d.w * scale, wh = d.h * scale;
  const x = W / 2 - ww / 2, y = H / 2 - wh / 2 + 6;
  const tiles: React.ReactNode[] = [];
  for (let r = 0; r < 9; r++) {
    const ty = r * 20;
    tiles.push(<Line key={'r' + r} x1={0} y1={ty} x2={W} y2={ty} stroke="#9c4a33" strokeWidth={1.2} opacity={0.5} />);
    for (let c = 0; c < 12; c++) {
      const tx = c * 28 + (r % 2 ? 14 : 0);
      tiles.push(<Line key={`c${r}-${c}`} x1={tx} y1={ty} x2={tx} y2={ty + 20} stroke="#9c4a33" strokeWidth={1} opacity={0.35} />);
    }
  }
  return (
    <View style={{ borderRadius: 16, overflow: 'hidden', height, backgroundColor: '#c8674a' }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="roof" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#d9805f" />
            <Stop offset="1" stopColor="#b8563b" />
          </LinearGradient>
          <LinearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#bfe3fb" />
            <Stop offset="0.55" stopColor="#7fb9e2" />
            <Stop offset="1" stopColor="#4f8fc0" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#roof)" />
        <G>{tiles}</G>
        {/* flashing */}
        <Rect x={x - 9} y={y - 9} width={ww + 18} height={wh + 22} rx={3} fill="#3b4650" />
        {/* frame and sash */}
        <Rect x={x - 3} y={y - 3} width={ww + 6} height={wh + 6} rx={2} fill="#f6f8fa" />
        <Rect x={x + 3} y={y + 3} width={ww - 6} height={wh - 6} fill="url(#sky)" />
        <Polygon points={`${x + 3},${y + wh * 0.55} ${x + ww * 0.55},${y + 3} ${x + ww * 0.75},${y + 3} ${x + 3},${y + wh * 0.8}`} fill="#ffffff" opacity={0.25} />
        {opening === 'pivot' ? (
          <Rect x={x + ww * 0.2} y={y - 1} width={ww * 0.6} height={5} rx={2.5} fill={C.navy} />
        ) : (
          <G>
            <Rect x={x - 3} y={y - 5} width={ww + 6} height={4} fill={C.navy} />
            <Rect x={x + ww * 0.35} y={y + wh - 6} width={ww * 0.3} height={5} rx={2.5} fill={C.navy} />
          </G>
        )}
        {/* apron */}
        <Path d={`M ${x - 12} ${y + wh + 12} L ${x + ww + 12} ${y + wh + 12} L ${x + ww + 18} ${y + wh + 20} L ${x - 18} ${y + wh + 20} Z`} fill="#2f3941" />
      </Svg>
      <View style={st.badge}>
        <Text style={st.badgeText}>{size || 'Size?'}</Text>
        {dims(size) ? <Text style={st.badgeSub}>{d.w} × {d.h} cm</Text> : null}
      </View>
    </View>
  );
}

/** The ten everyday sizes as tappable tiles, each with a to-scale window shape. */
export function SizePicker({ value, onChange, suggested }: { value: string; onChange: (s: string) => void; suggested?: string }) {
  return (
    <View style={st.grid}>
      {COMMON_SIZES.map((sz) => {
        const d = dims(sz)!;
        const on = sz === value;
        const sug = sz === suggested && !on;
        return (
          <Pressable key={sz} onPress={() => onChange(sz)} style={[st.tile, on && st.tileOn, sug && st.tileSug]} accessibilityRole="button" accessibilityState={{ selected: on }}>
            <View style={{ height: 42, justifyContent: 'flex-end', alignItems: 'center' }}>
              <View style={{ width: d.w * 0.24, height: d.h * 0.25, borderWidth: 2.5, borderColor: on ? '#fff' : C.navy, borderRadius: 2, backgroundColor: on ? 'rgba(255,255,255,0.18)' : '#d8ebf7' }} />
            </View>
            <Text style={[st.tileCode, on && { color: '#fff' }]}>{sz}</Text>
            <Text style={[st.tileDim, on && { color: '#dfe9f0' }]}>{d.w}×{d.h}</Text>
            {sug ? <Text style={st.sugText}>Suggested</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  badge: { position: 'absolute', left: 10, top: 10, backgroundColor: 'rgba(23,52,74,0.88)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  badgeSub: { color: '#cfe0ec', fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '18.5%', minWidth: 60, flexGrow: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: C.field, borderWidth: 1.5, borderColor: C.line },
  tileOn: { backgroundColor: C.navy, borderColor: C.navy },
  tileSug: { borderColor: C.sun, borderWidth: 2.5 },
  tileCode: { fontWeight: '800', color: C.ink, fontSize: 14, marginTop: 4 },
  tileDim: { fontSize: 11, color: C.muted },
  sugText: { fontSize: 10, fontWeight: '800', color: C.warn, marginTop: 2 },
});
