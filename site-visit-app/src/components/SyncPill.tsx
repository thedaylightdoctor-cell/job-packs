import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { syncLabel, useStore } from '../lib/store';
import { C } from './ui';

/** Small "Synced 2 min ago" badge. Tap to sync now. */
export function SyncPill({ dark }: { dark?: boolean }) {
  const { sync, syncNow } = useStore();
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(iv);
  }, []);
  const icon = sync.state === 'syncing' ? 'sync' : sync.state === 'offline' ? 'cloud-offline-outline' : sync.state === 'error' ? 'alert-circle-outline' : sync.pending ? 'cloud-upload-outline' : 'cloud-done-outline';
  const warn = sync.state === 'error';
  const fg = dark ? '#cfe0ec' : warn ? C.bad : C.muted;
  return (
    <Pressable onPress={syncNow} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${syncLabel(sync)}. Tap to sync now.`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={icon} size={15} color={warn ? (dark ? '#ffb4ab' : C.bad) : fg} />
      <Text style={{ color: warn && dark ? '#ffb4ab' : fg, fontSize: 13, fontWeight: '600' }}>{syncLabel(sync)}</Text>
    </Pressable>
  );
}
