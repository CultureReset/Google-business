import { useCallback, useState } from 'react';
import { View, FlatList, RefreshControl, TextInput, Text, Pressable, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { posts as postsApi, timeAgo, formatCount } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { Card, Title, Body, Small, Chip, EmptyState, Button } from '@/components/ui';

type Post = Awaited<ReturnType<typeof postsApi.listPosts>>[number];

export default function Posts() {
  const t = useTheme();
  const { current } = useSession();
  const [rows, setRows] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [composing, setComposing] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      setRows(await postsApi.listPosts(supabase, current.id, { limit: 50 }));
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function publish() {
    if (!current || !body.trim()) return;
    setBusy(true);
    try {
      const { data } = await supabase.auth.getUser();
      await postsApi.createPost(supabase, {
        location_id: current.id,
        type: 'update',
        status: 'live',
        body: body.trim(),
        published_at: new Date().toISOString(),
        expires_at: postsApi.defaultExpiry('update'),
        created_by: data.user?.id ?? null,
      });
      setBody('');
      setComposing(false);
      void load();
    } catch (err) {
      Alert.alert('Could not publish', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      ListHeaderComponent={
        <Card style={{ padding: 14, gap: 10 }}>
          {composing ? (
            <>
              <Title>New update</Title>
              <TextInput
                value={body}
                onChangeText={setBody}
                multiline
                maxLength={1500}
                placeholder="What is happening at the business?"
                placeholderTextColor={t.ink3}
                style={{
                  backgroundColor: t.surface2, borderRadius: 10, padding: 12, color: t.ink,
                  minHeight: 96, textAlignVertical: 'top', fontSize: 15,
                }}
              />
              <Small>Updates stop showing after 7 days.</Small>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Button label="Publish" onPress={publish} loading={busy} disabled={!body.trim()} /></View>
                <View style={{ flex: 1 }}><Button label="Cancel" variant="secondary" onPress={() => setComposing(false)} /></View>
              </View>
            </>
          ) : (
            <Button label="Write an update" onPress={() => setComposing(true)} />
          )}
        </Card>
      }
      ListEmptyComponent={<Card><EmptyState title="No posts yet" description="A current post keeps the profile looking active." /></Card>}
      renderItem={({ item }) => (
        <Card style={{ padding: 14, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Chip>{postsApi.POST_TYPE_LABEL[item.type]}</Chip>
            <Chip tone={item.status === 'live' ? 'success' : item.status === 'scheduled' ? 'accent' : 'default'}>{item.status}</Chip>
            <Small>{item.published_at ? timeAgo(item.published_at) : 'not published'}</Small>
          </View>
          {item.title ? <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{item.title}</Text> : null}
          {item.body ? <Body numberOfLines={4}>{item.body}</Body> : null}
          {item.status === 'live' ? (
            <Small>{formatCount(item.view_count)} views · {formatCount(item.click_count)} clicks</Small>
          ) : null}
        </Card>
      )}
    />
  );
}
