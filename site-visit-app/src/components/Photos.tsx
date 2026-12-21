import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PHOTO_TAGS } from '../lib/catalog';
import { choosePhotos, deletePhotoFiles, signedUrl, takePhoto } from '../lib/photos';
import type { Photo } from '../lib/types';
import { Button, C, Chips, notify } from './ui';

/** Shows a photo from this device, or its online copy when this device does not have it yet. */
export function PhotoImage({ photo, style, fit = 'cover' }: { photo: Photo; style: object; fit?: 'cover' | 'contain' }) {
  const [remote, setRemote] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!photo.uri && photo.path) signedUrl(photo.path).then((u) => { if (live) setRemote(u); });
    return () => { live = false; };
  }, [photo.uri, photo.path]);
  const uri = photo.uri || remote;
  if (!uri) {
    return <View style={[style, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#dde6ec' }]}><Ionicons name="cloud-download-outline" size={22} color={C.muted} /></View>;
  }
  return <Image source={{ uri, cacheKey: photo.id }} style={style} contentFit={fit} />;
}

export function PhotoGallery({ photos, onChange, emptyText = 'No photos yet', readOnly }: { photos: Photo[]; onChange?: (p: Photo[]) => void; emptyText?: string; readOnly?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const insets = useSafeAreaInsets();

  const add = async (fn: typeof takePhoto) => {
    try {
      setBusy(true);
      const r = await fn();
      if (r.error) notify('Photos', r.error);
      if (r.photos.length) onChange?.([...photos, ...r.photos]);
    } catch {
      notify('Photos', 'That photo could not be added. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const cur = open != null ? photos[open] : undefined;
  const update = (patch: Partial<Photo>) => {
    if (open == null) return;
    onChange?.(photos.map((p, i) => (i === open ? { ...p, ...patch } : p)));
  };

  return (
    <View style={{ gap: 12 }}>
      {photos.length ? (
        <View style={st.grid}>
          {photos.map((p, i) => (
            <Pressable key={p.id} onPress={() => setOpen(i)} style={st.thumbWrap} accessibilityLabel={`Photo ${i + 1}${p.caption ? ': ' + p.caption : ''}`}>
              <PhotoImage photo={p} style={st.thumb} />
              {p.caption || !readOnly ? <View style={st.capBar}><Text style={st.cap} numberOfLines={1}>{p.caption || 'Add caption'}</Text></View> : null}
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={st.empty}>
          <Ionicons name="images-outline" size={30} color={C.muted} />
          <Text style={{ color: C.muted }}>{emptyText}</Text>
        </View>
      )}
      {readOnly ? null : <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Take photo" icon="camera" kind="navy" onPress={() => add(takePhoto)} style={{ flex: 1 }} disabled={busy} />
        <Button title="Add from phone" icon="images" kind="ghost" onPress={() => add(choosePhotos)} style={{ flex: 1 }} disabled={busy} />
      </View>}
      {busy ? <ActivityIndicator color={C.navy} /> : null}

      <Modal visible={!!cur} animationType="fade" onRequestClose={() => setOpen(null)}>
        {cur ? (
          <View style={[st.viewer, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
            <View style={st.viewerBar}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Photo {(open ?? 0) + 1} of {photos.length}</Text>
              <Pressable onPress={() => setOpen(null)} hitSlop={12} accessibilityLabel="Done">
                <Text style={{ color: C.sun, fontWeight: '800', fontSize: 17 }}>Done</Text>
              </Pressable>
            </View>
            <PhotoImage photo={cur} style={{ flex: 1 }} fit="contain" />
            {readOnly ? (cur.caption ? <Text style={{ color: '#fff', fontSize: 16, padding: 16 }}>{cur.caption}</Text> : null) : <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={{ gap: 10, padding: 14 }} keyboardShouldPersistTaps="handled">
              <TextInput value={cur.caption} onChangeText={(t) => update({ caption: t })} placeholder="Caption" placeholderTextColor="#8aa0b0" style={st.capInput} />
              <Chips options={PHOTO_TAGS} value={cur.caption} onPick={(t) => update({ caption: t })} />
              <Button
                title="Delete photo"
                icon="trash"
                kind="danger"
                onPress={() => {
                  const p = cur;
                  setOpen(null);
                  deletePhotoFiles([p]);
                  onChange?.(photos.filter((x) => x.id !== p.id));
                }}
              />
            </ScrollView>}
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbWrap: { width: '31.6%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: '#dde6ec' },
  thumb: { width: '100%', height: '100%' },
  capBar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(23,52,74,0.75)', paddingHorizontal: 6, paddingVertical: 3 },
  cap: { color: '#fff', fontSize: 11, fontWeight: '600' },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, borderRadius: 14, padding: 18, alignItems: 'center', gap: 6 },
  viewer: { flex: 1, backgroundColor: '#0b1620' },
  viewerBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  capInput: { backgroundColor: '#1b2b38', color: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
});
