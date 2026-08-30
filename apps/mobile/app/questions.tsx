import { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, TextInput } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { qa, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, Segmented, Snackbar, Touchable } from '@/components/material';
import { Card, Chip, EmptyState, Avatar } from '@/components/ui';

type Question = Awaited<ReturnType<typeof qa.listQuestions>>[number];

export default function Questions() {
  const t = useTheme();
  const { current, session } = useSession();
  const [items, setItems] = useState<Question[]>([]);
  const [filter, setFilter] = useState<'unanswered' | 'all'>('unanswered');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const rows = await qa.listQuestions(supabase, current.id, 100);
      setItems(rows);
      // Opening on a filter with nothing in it reads as "there is nothing here",
      // which is wrong when there are questions — just none needing an answer.
      const needsYou = rows.filter((q) => !q.answers.some((a) => a.is_owner_answer)).length;
      if (needsYou === 0 && rows.length > 0) setFilter('all');
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const shown = filter === 'unanswered'
    ? items.filter((q) => !q.answers.some((a) => a.is_owner_answer))
    : items;

  if (loading && items.length === 0) {
    return <View style={{ flex: 1 }}><AppBar title="Q&A" onBack={() => router.back()} /><Loading /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Questions & answers" subtitle={current?.name} onBack={() => router.back()} />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'unanswered', label: `Needs you (${items.filter((q) => !q.answers.some((a) => a.is_owner_answer)).length})` },
          { id: 'all', label: `All (${items.length})` },
        ]}
      />

      <FlatList
        data={shown}
        keyExtractor={(q) => q.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
        ListEmptyComponent={
          <Card><EmptyState title={filter === 'unanswered' ? 'Nothing waiting' : 'No questions yet'} description="Questions customers ask on your profile land here." /></Card>
        }
        renderItem={({ item }) => (
          <QuestionCard
            question={item}
            userId={session?.user.id}
            onAnswered={(text) => { setMessage(text); void load(); }}
          />
        )}
      />

      <Snackbar message={message} onDismiss={() => setMessage(null)} />
    </View>
  );
}

function QuestionCard({
  question, userId, onAnswered,
}: {
  question: Question; userId?: string; onAnswered: (message: string) => void;
}) {
  const t = useTheme();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const ownerAnswered = question.answers.some((a) => a.is_owner_answer);

  async function send() {
    if (!userId || !draft.trim()) return;
    setBusy(true);
    try {
      await qa.answerQuestion(supabase, question.id, userId, 'Owner', draft.trim(), true);
      setDraft('');
      onAnswered('Answer posted.');
    } catch (error) {
      onAnswered(error instanceof Error ? error.message : 'Could not post that.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Avatar name={question.author_name} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: t.ink2, fontSize: 12 }}>
            {question.author_name} asked {timeAgo(question.created_at)}
            {question.upvotes > 0 ? ` · ${question.upvotes} want to know` : ''}
          </Text>
          <Text style={{ color: t.ink, fontSize: 15, marginTop: 3, lineHeight: 21 }}>{question.body}</Text>
        </View>
      </View>

      {question.answers.length > 0 ? (
        <View style={{ borderLeftWidth: 2, borderLeftColor: t.line, paddingLeft: 12, gap: 8 }}>
          {question.answers
            .slice()
            .sort((a, b) => Number(b.is_owner_answer) - Number(a.is_owner_answer))
            .map((a) => (
              <View key={a.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: t.ink, fontSize: 13, fontWeight: '700' }}>{a.author_name}</Text>
                  {a.is_owner_answer ? <Chip tone="accent">Owner</Chip> : null}
                  <Text style={{ color: t.ink3, fontSize: 11 }}>{timeAgo(a.created_at)}</Text>
                </View>
                <Text style={{ color: t.ink, fontSize: 14, marginTop: 2, lineHeight: 20 }}>{a.body}</Text>
              </View>
            ))}
        </View>
      ) : null}

      {!ownerAnswered ? (
        <View style={{ gap: 8 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            placeholder="Answer as the business"
            placeholderTextColor={t.ink3}
            style={{
              backgroundColor: t.surface2, borderRadius: 10, padding: 10,
              color: t.ink, minHeight: 64, textAlignVertical: 'top', fontSize: 14,
            }}
          />
          <Touchable
            onPress={send}
            disabled={busy || !draft.trim()}
            style={{ alignSelf: 'flex-start', backgroundColor: t.accent, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{busy ? 'Posting…' : 'Post answer'}</Text>
          </Touchable>
        </View>
      ) : null}
    </Card>
  );
}
