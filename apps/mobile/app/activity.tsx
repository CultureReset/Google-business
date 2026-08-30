import { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { notifications as notificationsApi, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading } from '@/components/material';
import { Avatar, Chip, EmptyState, Card } from '@/components/ui';

export default function Activity() {
  const t = useTheme();
  const { current } = useSession();
  const [items, setItems] = useState<Awaited<ReturnType<typeof notificationsApi.listActivity>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      setItems(await notificationsApi.listActivity(supabase, current.id, 80));
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (loading && items.length === 0) {
    return <View style={{ flex: 1 }}><AppBar title="Activity" onBack={() => router.back()} /><Loading /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Activity log" subtitle="Who changed what" onBack={() => router.back()} />
      <FlatList
        data={items}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
        ListEmptyComponent={<Card><EmptyState title="Nothing yet" /></Card>}
        renderItem={({ item }) => (
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Avatar name={item.actor_label ?? 'System'} size={30} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: t.ink, fontSize: 14 }}>
                <Text style={{ fontWeight: '700' }}>{item.actor_label ?? 'System'}</Text> {item.summary}
              </Text>
              <Text style={{ color: t.ink3, fontSize: 12 }}>{timeAgo(item.created_at)}</Text>
            </View>
            <Chip>{item.entity_type.replace(/_/g, ' ')}</Chip>
          </View>
        )}
      />
    </View>
  );
}
