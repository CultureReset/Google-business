import { useCallback, useState } from 'react';
import { View, FlatList, RefreshControl, TextInput, Pressable, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { reviews as reviewsApi, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { Card, Body, Small, Chip, Stars, EmptyState, Button } from '@/components/ui';

type Review = Awaited<ReturnType<typeof reviewsApi.listReviews>>['reviews'][number];

const FILTERS = [
  { id: 'unreplied', label: 'Needs a reply' },
  { id: 'all', label: 'All' },
  { id: 'replied', label: 'Replied' },
] as const;

export default function Reviews() {
  const t = useTheme();
  const { current } = useSession();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('unreplied');
  const [rows, setRows] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const { reviews } = await reviewsApi.listReviews(supabase, current.id, { filter, limit: 50 });
      setRows(reviews);
    } finally {
      setLoading(false);
    }
  }, [current?.id, filter]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', gap: 6, padding: 12, backgroundColor: t.surface, borderBottomWidth: 1, borderBottomColor: t.line }}>
        {FILTERS.map((f) => (
          <Pressable key={f.id} onPress={() => setFilter(f.id)} style={{ flex: 1 }}>
            <View style={{
              paddingVertical: 7, borderRadius: 8, alignItems: 'center',
              backgroundColor: filter === f.id ? t.accentSoft : t.surface2,
            }}>
              <Text style={{ color: filter === f.id ? t.accentInk : t.ink2, fontSize: 13, fontWeight: '600' }}>{f.label}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
        ListEmptyComponent={
          <Card><EmptyState title={filter === 'unreplied' ? 'Nothing waiting on you' : 'No reviews'} /></Card>
        }
        renderItem={({ item }) => <ReviewCard review={item} locationId={current!.id} onReplied={load} />}
      />
    </View>
  );
}

function ReviewCard({ review, locationId, onReplied }: { review: Review; locationId: string; onReplied: () => void }) {
  const t = useTheme();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reply = review.review_replies;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error('Signed out.');
      await reviewsApi.replyToReview(supabase, review.id, locationId, draft.trim(), data.user.id);
      setDraft('');
      onReplied();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send that.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ padding: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Text style={{ color: t.ink, fontWeight: '700' }}>{review.author_name}</Text>
        <Stars value={review.rating} />
        <Small>{timeAgo(review.created_at)}</Small>
        {!reply ? <Chip tone="warning">Needs a reply</Chip> : null}
      </View>

      {review.body ? <Body>{review.body}</Body> : null}

      {reply ? (
        <View style={{ backgroundColor: t.surface2, borderRadius: 10, padding: 10, gap: 4 }}>
          <Small muted={false}>YOUR REPLY · {timeAgo(reply.created_at)}</Small>
          <Body style={{ fontSize: 14 }}>{reply.body}</Body>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Reply publicly as the business"
            placeholderTextColor={t.ink3}
            multiline
            style={{
              backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, borderRadius: 10,
              padding: 10, color: t.ink, minHeight: 72, textAlignVertical: 'top', fontSize: 14,
            }}
          />
          {error ? <Text style={{ color: t.danger, fontSize: 12 }}>{error}</Text> : null}
          <Button label="Post reply" onPress={send} loading={busy} disabled={!draft.trim()} />
        </View>
      )}
    </Card>
  );
}
