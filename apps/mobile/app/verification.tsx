import { useCallback, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { locations as locationsApi, timeAgo } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, ListRow, Section } from '@/components/material';
import { Chip } from '@/components/ui';

export default function Verification() {
  const t = useTheme();
  const { current } = useSession();
  const [status, setStatus] = useState<string>('unverified');
  const [attempts, setAttempts] = useState<Awaited<ReturnType<typeof locationsApi.listVerifications>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const [{ data }, history] = await Promise.all([
        supabase.from('locations').select('verification_status, verified_at').eq('id', current.id).single(),
        locationsApi.listVerifications(supabase, current.id),
      ]);
      setStatus(data?.verification_status ?? 'unverified');
      setAttempts(history);
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (loading) {
    return <View style={{ flex: 1 }}><AppBar title="Verification" onBack={() => router.back()} /><Loading /></View>;
  }

  const verified = status === 'verified';

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Verification" subtitle={current?.name} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      >
        <Section>
          <View style={{ padding: 16, gap: 6 }}>
            <Chip tone={verified ? 'success' : 'warning'}>{status.replace(/_/g, ' ')}</Chip>
            <Text style={{ color: t.ink2, fontSize: 14, lineHeight: 20 }}>
              {verified
                ? 'This listing is verified, so it can use messaging and bookings and ranks normally.'
                : 'Unverified listings sit lower in results and cannot use some features. Video verification is the quickest, and the camera is right here.'}
            </Text>
          </View>
        </Section>

        {attempts.length > 0 ? (
          <Section title="History">
            {attempts.map((a) => (
              <ListRow
                key={a.id}
                title={a.method.replace(/_/g, ' ')}
                subtitle={`${a.sent_to ? `Sent to ${a.sent_to} · ` : ''}${timeAgo(a.created_at)}`}
                trailing={<Chip tone={a.status === 'verified' ? 'success' : a.status === 'failed' ? 'danger' : 'warning'}>{a.status}</Chip>}
              />
            ))}
          </Section>
        ) : null}

        <View style={{ padding: 16 }}>
          <Text style={{ color: t.ink3, fontSize: 13, lineHeight: 19 }}>
            Starting a verification is on the web dashboard, where the method choices and what each one
            needs can be laid out properly.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
