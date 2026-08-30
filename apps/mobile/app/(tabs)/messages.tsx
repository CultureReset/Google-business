import { useCallback, useState } from 'react';
import { View, FlatList, RefreshControl, TextInput, Pressable, Text, KeyboardAvoidingView, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { messages as messagesApi, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { Card, Body, Small, EmptyState, Button } from '@/components/ui';

type Conversation = Awaited<ReturnType<typeof messagesApi.listConversations>>[number];
type Message = Awaited<ReturnType<typeof messagesApi.getMessages>>[number];

export default function Messages() {
  const t = useTheme();
  const { current } = useSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      setConversations(await messagesApi.listConversations(supabase, current.id, 'all'));
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function open(id: string) {
    setOpenId(id);
    setThread(await messagesApi.getMessages(supabase, id));
    await messagesApi.markReadByBusiness(supabase, id);
    void load();
  }

  async function send() {
    if (!openId || !draft.trim()) return;
    const { data } = await supabase.auth.getUser();
    await messagesApi.sendMessage(supabase, openId, draft.trim(), 'business', data.user?.id);
    setDraft('');
    setThread(await messagesApi.getMessages(supabase, openId));
    void load();
  }

  if (openId) {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ padding: 12, backgroundColor: t.surface, borderBottomWidth: 1, borderBottomColor: t.line }}>
          <Button label="‹ All conversations" variant="ghost" onPress={() => setOpenId(null)} />
        </View>
        <FlatList
          data={thread}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 10 }}
          renderItem={({ item }) => {
            const mine = item.sender === 'business' || item.sender === 'auto_reply';
            return (
              <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <View style={{
                  maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9,
                  backgroundColor: mine ? t.accent : t.surface,
                  borderWidth: mine ? 0 : 1, borderColor: t.line,
                }}>
                  {item.sender === 'auto_reply' ? (
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700', marginBottom: 3 }}>AUTOMATIC REPLY</Text>
                  ) : null}
                  <Text style={{ color: mine ? '#fff' : t.ink, fontSize: 15, lineHeight: 20 }}>{item.body}</Text>
                  <Text style={{ color: mine ? 'rgba(255,255,255,0.7)' : t.ink3, fontSize: 11, marginTop: 3 }}>
                    {timeAgo(item.created_at)}
                  </Text>
                </View>
              </View>
            );
          }}
        />
        <View style={{ flexDirection: 'row', gap: 8, padding: 12, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a reply…"
            placeholderTextColor={t.ink3}
            style={{ flex: 1, backgroundColor: t.surface2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: t.ink }}
          />
          <Button label="Send" onPress={send} disabled={!draft.trim()} />
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <FlatList
      data={conversations}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 10 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      ListEmptyComponent={<Card><EmptyState title="No conversations" description="Messages from your profile land here." /></Card>}
      renderItem={({ item }) => (
        <Pressable onPress={() => void open(item.id)}>
          <Card style={{ padding: 14, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: t.ink, fontWeight: '700' }}>{item.customer_name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Small>{timeAgo(item.last_message_at)}</Small>
                {item.unread_for_business > 0 ? (
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.accent }} />
                ) : null}
              </View>
            </View>
            <Small>{item.last_message_preview}</Small>
          </Card>
        </Pressable>
      )}
    />
  );
}
