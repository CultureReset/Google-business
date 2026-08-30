import { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { bookings as bookingsApi, formatDateTime, formatPhone, formatPrice } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, Segmented, Snackbar, Touchable, useConfirm } from '@/components/material';
import { Card, Chip, EmptyState } from '@/components/ui';

type Booking = Awaited<ReturnType<typeof bookingsApi.listBookings>>[number];

export default function Bookings() {
  const t = useTheme();
  const { current } = useSession();
  const { confirm, element } = useConfirm();
  const [items, setItems] = useState<Booking[]>([]);
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const rows = await bookingsApi.listBookings(supabase, current.id);
      setItems(rows);
      // Same reason as Q&A: land on the tab that has something on it.
      const upcoming = rows.filter((b) => new Date(b.starts_at).getTime() >= Date.now()).length;
      if (upcoming === 0 && rows.length > 0) setWhen('past');
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const now = Date.now();
  const shown = items.filter((b) =>
    when === 'upcoming' ? new Date(b.starts_at).getTime() >= now : new Date(b.starts_at).getTime() < now,
  );

  async function setStatus(id: string, status: string, done: string) {
    try {
      await bookingsApi.setBookingStatus(supabase, id, status as never);
      setMessage(done);
      void load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update that.');
    }
  }

  if (loading && items.length === 0) {
    return <View style={{ flex: 1 }}><AppBar title="Bookings" onBack={() => router.back()} /><Loading /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Bookings" subtitle={current?.name} onBack={() => router.back()} />
      <Segmented
        value={when}
        onChange={setWhen}
        options={[
          { id: 'upcoming', label: `Upcoming (${items.filter((b) => new Date(b.starts_at).getTime() >= now).length})` },
          { id: 'past', label: 'Past' },
        ]}
      />

      <FlatList
        data={shown}
        keyExtractor={(b) => b.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
        ListEmptyComponent={<Card><EmptyState title={when === 'upcoming' ? 'Nothing booked' : 'No past bookings'} /></Card>}
        renderItem={({ item }) => (
          <Card style={{ padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: t.ink, fontSize: 15, fontWeight: '700' }}>
                  {formatDateTime(item.starts_at, item.timezone)}
                </Text>
                <Text style={{ color: t.ink, fontSize: 14, marginTop: 2 }}>{item.customer_name}</Text>
                <Text style={{ color: t.ink3, fontSize: 13 }}>
                  {item.services?.name ?? 'Appointment'}
                  {item.booking_resources?.name ? ` · ${item.booking_resources.name}` : ''}
                </Text>
                {item.customer_phone ? (
                  <Text style={{ color: t.ink3, fontSize: 13 }}>{formatPhone(item.customer_phone)}</Text>
                ) : null}
                {item.notes ? <Text style={{ color: t.ink2, fontSize: 13, marginTop: 4 }}>“{item.notes}”</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                {item.price_cents ? (
                  <Text style={{ color: t.ink, fontWeight: '700' }}>{formatPrice(item.price_cents, item.currency)}</Text>
                ) : null}
                <Chip tone={tone(item.status)}>{bookingsApi.BOOKING_STATUS_LABEL[item.status]}</Chip>
              </View>
            </View>

            {item.status === 'requested' ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Action label="Confirm" primary onPress={() => void setStatus(item.id, 'confirmed', 'Booking confirmed.')} />
                <Action
                  label="Decline"
                  danger
                  onPress={() => confirm('Decline this booking?', () => void setStatus(item.id, 'cancelled_by_business', 'Booking declined.'))}
                />
              </View>
            ) : null}
            {item.status === 'confirmed' && new Date(item.starts_at).getTime() < now ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Action label="Mark done" onPress={() => void setStatus(item.id, 'completed', 'Marked as done.')} />
                <Action label="No-show" onPress={() => void setStatus(item.id, 'no_show', 'Marked as a no-show.')} />
              </View>
            ) : null}
          </Card>
        )}
      />

      {element}
      <Snackbar message={message} onDismiss={() => setMessage(null)} />
    </View>
  );
}

function Action({ label, onPress, primary, danger }: { label: string; onPress: () => void; primary?: boolean; danger?: boolean }) {
  const t = useTheme();
  return (
    <Touchable
      onPress={onPress}
      style={{
        flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10,
        backgroundColor: primary ? t.accent : 'transparent',
        borderWidth: primary ? 0 : 1, borderColor: t.line,
      }}
    >
      <Text style={{ color: primary ? '#fff' : danger ? t.danger : t.ink, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Touchable>
  );
}

function tone(status: string): 'default' | 'accent' | 'success' | 'warning' | 'danger' {
  if (status === 'confirmed') return 'success';
  if (status === 'requested') return 'warning';
  if (status === 'completed') return 'accent';
  if (status === 'no_show' || status.startsWith('cancelled')) return 'danger';
  return 'default';
}
