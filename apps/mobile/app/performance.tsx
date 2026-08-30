import { useCallback, useState } from 'react';
import { ScrollView, View, RefreshControl, Pressable, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { insights, formatCount, formatDelta, percentChange } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { Card, Title, Small, StatTile, Sparkline, EmptyState } from '@/components/ui';
import { AppBar } from '@/components/material';

export default function Performance() {
  const t = useTheme();
  const { current } = useSession();
  const [days, setDays] = useState(28);
  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState<insights.MetricPoint[]>([]);
  const [prevMetrics, setPrev] = useState<insights.MetricPoint[]>([]);
  const [terms, setTerms] = useState<{ term: string; impressions: number }[]>([]);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    const range = insights.dateRange(days);
    const shift = (d: string, n: number) => {
      const date = new Date(`${d}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + n);
      return date.toISOString().slice(0, 10);
    };
    try {
      const [m, p, s] = await Promise.all([
        insights.getMetrics(supabase, current.id, range.from, range.to),
        insights.getMetrics(supabase, current.id, shift(range.from, -days), shift(range.to, -days)),
        insights.getSearchTerms(supabase, current.id),
      ]);
      setMetrics(m); setPrev(p); setTerms(s);
    } finally {
      setLoading(false);
    }
  }, [current?.id, days]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!current) return <EmptyState title="No business selected" />;


  const total = (k: Parameters<typeof insights.total>[1]) => insights.total(metrics, k);
  const delta = (k: Parameters<typeof insights.total>[1]) =>
    formatDelta(percentChange(insights.total(metrics, k), insights.total(prevMetrics, k)));

  const views = total(insights.IMPRESSION_METRICS);
  const maxTerm = Math.max(1, ...terms.map((x) => x.impressions));

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
    <AppBar title="Performance" subtitle={current.name} onBack={() => router.back()} />
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
    >
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {insights.RANGE_PRESETS.map((r) => (
          <Pressable key={r.days} onPress={() => setDays(r.days)} style={{ flex: 1 }}>
            <View style={{
              paddingVertical: 8, borderRadius: 8, alignItems: 'center',
              backgroundColor: days === r.days ? t.accent : t.surface,
              borderWidth: 1, borderColor: days === r.days ? t.accent : t.line,
            }}>
              <Text style={{ color: days === r.days ? '#fff' : t.ink2, fontWeight: '700', fontSize: 13 }}>{r.days}d</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Card style={{ padding: 14, gap: 8 }}>
        <Small muted={false}>TOTAL VIEWS · LAST {days} DAYS</Small>
        <Text style={{ color: t.ink, fontSize: 40, fontWeight: '700' }}>{formatCount(views)}</Text>
        <Sparkline points={insights.daily(metrics, insights.IMPRESSION_METRICS).map((d) => d.value)} color={t.series[0]} height={56} />
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <StatTile label="Website" value={formatCount(total('website_clicks'))} delta={delta('website_clicks')} />
        <StatTile label="Directions" value={formatCount(total('direction_requests'))} delta={delta('direction_requests')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <StatTile label="Calls" value={formatCount(total('call_clicks'))} delta={delta('call_clicks')} />
        <StatTile label="Bookings" value={formatCount(total('bookings'))} delta={delta('bookings')} />
      </View>

      <Card style={{ padding: 14, gap: 10 }}>
        <View>
          <Title>Top search terms</Title>
          <Small>What people typed to find you</Small>
        </View>
        {terms.length === 0 ? (
          <Small>Not enough data yet.</Small>
        ) : (
          terms.slice(0, 8).map((s) => (
            <View key={s.term} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: t.ink, fontSize: 14, flex: 1 }} numberOfLines={1}>{s.term}</Text>
                <Text style={{ color: t.ink, fontSize: 14, fontWeight: '700' }}>{formatCount(s.impressions)}</Text>
              </View>
              <View style={{ height: 6, backgroundColor: t.surface3, borderRadius: 3, overflow: 'hidden' }}>
                <View style={{ width: `${(s.impressions / maxTerm) * 100}%`, height: '100%', backgroundColor: t.series[0] }} />
              </View>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
    </View>
  );
}
