import { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { notifications as notificationsApi, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, Snackbar, Touchable } from '@/components/material';
import { Card, Chip, EmptyState } from '@/components/ui';

export default function Notifications() {
  const t = useTheme();
  const { session } = useSession();
  const [items, setItems] = useState<Awaited<ReturnType<typeof notificationsApi.listNotifications>>>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      setItems(await notificationsApi.listNotifications(supabase, session.user.id, 60));
    } finally {
      setLoading(false);
    }
  }, [session?.user.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const unread = items.filter((n) => !n.read_at).length;

  if (loading && items.length === 0) {
    return <View style={{ flex: 1 }}><AppBar title="Notifications" onBack={() => router.back()} /><Loading /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : 'Up to date'}
        onBack={() => router.back()}
        actions={
          unread > 0 ? (
            <Touchable
              style={{ paddingHorizontal: 12, paddingVertical: 10 }}
              onPress={async () => {
                if (!session) return;
                await notificationsApi.markAllRead(supabase, session.user.id);
                setMessage('Marked all as read.');
                void load();
              }}
            >
              <Text style={{ color: t.accent, fontWeight: '700', fontSize: 13 }}>Read all</Text>
            </Touchable>
          ) : null
        }
      />

      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
        ListEmptyComponent={<Card><EmptyState title="Nothing yet" description="New reviews, messages and bookings show up here." /></Card>}
        renderItem={({ item }) => (
          <Card style={{ padding: 14, gap: 4, borderColor: item.read_at ? t.line : t.accent }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15, flex: 1 }}>{item.title}</Text>
              {!item.read_at ? <Chip tone="accent">New</Chip> : null}
            </View>
            {item.body ? <Text style={{ color: t.ink2, fontSize: 14, lineHeight: 20 }}>{item.body}</Text> : null}
            <Text style={{ color: t.ink3, fontSize: 12 }}>{timeAgo(item.created_at)}</Text>
          </Card>
        )}
      />

      <Snackbar message={message} onDismiss={() => setMessage(null)} />
    </View>
  );
}
