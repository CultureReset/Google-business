import { useCallback, useState } from 'react';
import { ScrollView, View, RefreshControl, Pressable, Text } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import {
  insights, reviews as reviewsApi, messages as messagesApi, qa, bookings as bookingsApi,
  formatCount, formatDelta, percentChange, getOpenState,
} from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { Card, Title, Body, Small, Chip, StatTile, EmptyState, Sparkline, Button } from '@/components/ui';

export default function Home() {
  const t = useTheme();
  const { current, locations, setCurrentId, signOut } = useSession();
  const [state, setState] = useState<{
    loading: boolean;
    views: number; prevViews: number;
    actions: number; prevActions: number;
    daily: { date: string; value: number }[];
    unreplied: number; unread: number; unanswered: number; pending: number;
    open: { isOpen: boolean; label: string } | null;
  }>({ loading: true, views: 0, prevViews: 0, actions: 0, prevActions: 0, daily: [], unreplied: 0, unread: 0, unanswered: 0, pending: 0, open: null });

  const load = useCallback(async () => {
    if (!current) return;
    setState((s) => ({ ...s, loading: true }));
    const range = insights.dateRange(28);
    const prev = shiftRange(range.from, range.to, -28);
    try {
      const [metrics, prevMetrics, unreplied, unread, unanswered, pending, hours] = await Promise.all([
        insights.getMetrics(supabase, current.id, range.from, range.to),
        insights.getMetrics(supabase, current.id, prev.from, prev.to),
        reviewsApi.countUnrepliedReviews(supabase, current.id),
        messagesApi.countUnreadForBusiness(supabase, current.id),
        qa.countUnanswered(supabase, current.id),
        bookingsApi.countPendingBookings(supabase, current.id),
        supabase.from('locations').select('timezone, business_hours(*), special_hours(*)').eq('id', current.id).single(),
      ]);

      const open = hours.data
        ? getOpenState(hours.data.business_hours, hours.data.special_hours, hours.data.timezone)
        : null;

      setState({
        loading: false,
        views: insights.total(metrics, insights.IMPRESSION_METRICS),
        prevViews: insights.total(prevMetrics, insights.IMPRESSION_METRICS),
        actions: insights.total(metrics, insights.ACTION_METRICS),
        prevActions: insights.total(prevMetrics, insights.ACTION_METRICS),
        daily: insights.daily(metrics, insights.IMPRESSION_METRICS),
        unreplied, unread, unanswered, pending,
        open: open ? { isOpen: open.isOpen, label: open.label } : null,
      });
    } catch {
      setState((s) => ({ ...s, loading: false }));
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!current) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 16 }}>
        <Card style={{ padding: 8 }}>
          <EmptyState title="No business yet" description="Add a business on the web to manage it here." />
          <View style={{ padding: 12 }}><Button label="Sign out" variant="secondary" onPress={() => void signOut()} /></View>
        </Card>
      </View>
    );
  }

  const tasks = [
    state.unreplied > 0 && { label: `${state.unreplied} ${state.unreplied === 1 ? 'review needs' : 'reviews need'} a reply`, to: '/reviews' as const },
    state.unread > 0 && { label: `${state.unread} unread ${state.unread === 1 ? 'message' : 'messages'}`, to: '/messages' as const },
    state.pending > 0 && { label: `${state.pending} booking ${state.pending === 1 ? 'request' : 'requests'}`, to: '/reviews' as const },
    state.unanswered > 0 && { label: `${state.unanswered} unanswered ${state.unanswered === 1 ? 'question' : 'questions'}`, to: '/reviews' as const },
  ].filter(Boolean) as { label: string; to: '/reviews' | '/messages' }[];

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={() => void load()} tintColor={t.accent} />}
    >
      <Card style={{ padding: 14, gap: 6 }}>
        <Title>{current.name}</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {state.open ? (
            <Chip tone={state.open.isOpen ? 'success' : 'default'}>{state.open.isOpen ? 'Open' : 'Closed'}</Chip>
          ) : null}
          <Small>{state.open?.label}</Small>
        </View>
        {locations.length > 1 ? (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {locations.map((l) => (
              <Pressable key={l.id} onPress={() => setCurrentId(l.id)}>
                <View style={{
                  paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
                  backgroundColor: l.id === current.id ? t.accentSoft : t.surface2,
                }}>
                  <Text style={{ color: l.id === current.id ? t.accentInk : t.ink2, fontSize: 12, fontWeight: '600' }}>
                    {l.name.replace(/^.*— /, '')}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Card>

      {/* The fastest way in. Somebody behind a counter has one hand free, so
          this sits above everything that needs reading. */}
      <Pressable onPress={() => router.push('/voice' as never)} accessibilityRole="button">
        <View style={{
          backgroundColor: t.accent, borderRadius: 14, padding: 16,
          flexDirection: 'row', alignItems: 'center', gap: 14,
        }}>
          <View style={{
            width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.18)',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Text style={{ fontSize: 21 }}>🎙</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Just say it</Text>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 }}>
              “We shut at three on Christmas Eve”
            </Text>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 18 }}>›</Text>
        </View>
      </Pressable>

      <Card>
        <View style={{ padding: 14, borderBottomWidth: tasks.length ? 1 : 0, borderBottomColor: t.line }}>
          <Title>Needs you today</Title>
        </View>
        {tasks.length === 0 ? (
          <EmptyState title="Nothing waiting" description="Every review is answered and the inbox is clear." />
        ) : (
          tasks.map((task, i) => (
            <Pressable key={task.label} onPress={() => router.push(task.to)}>
              <View style={{
                paddingHorizontal: 14, paddingVertical: 12,
                borderBottomWidth: i === tasks.length - 1 ? 0 : 1, borderBottomColor: t.line,
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <Body>{task.label}</Body>
                <Text style={{ color: t.ink3 }}>›</Text>
              </View>
            </Pressable>
          ))
        )}
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <StatTile label="Views" value={formatCount(state.views, true)} delta={formatDelta(percentChange(state.views, state.prevViews))} />
        <StatTile label="Actions" value={formatCount(state.actions, true)} delta={formatDelta(percentChange(state.actions, state.prevActions))} />
      </View>

      <Card style={{ padding: 14, gap: 10 }}>
        <View>
          <Title>Views</Title>
          <Small>Last 28 days</Small>
        </View>
        <Sparkline points={state.daily.map((d) => d.value)} color={t.series[0]} />
      </Card>

      <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
    </ScrollView>
  );
}

function shiftRange(from: string, to: string, days: number) {
  const shift = (d: string) => {
    const date = new Date(`${d}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };
  return { from: shift(from), to: shift(to) };
}
