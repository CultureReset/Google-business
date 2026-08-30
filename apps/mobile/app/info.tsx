import { useCallback, useState } from 'react';
import { View, Text, ScrollView, TextInput, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  locations as locationsApi, listing, DAYS, DAY_LABEL, formatPeriod,
  getOpenState, type BusinessHour,
} from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, ListRow, Section, Snackbar, BottomSheet, Touchable } from '@/components/material';
import { Chip, Button } from '@/components/ui';

/**
 * Business information on a phone: the fields a merchant actually needs to fix
 * while standing in the shop -- the description, the phone number, today's
 * hours, and whether they are open at all. The long tail stays on the web.
 */
export default function Info() {
  const t = useTheme();
  const { current } = useSession();
  const [location, setLocation] = useState<Record<string, unknown> | null>(null);
  const [hours, setHours] = useState<BusinessHour[]>([]);
  const [specials, setSpecials] = useState<Awaited<ReturnType<typeof listing.listSpecialHours>>>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<null | 'name' | 'description' | 'phone' | 'website'>(null);
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const [{ data }, special] = await Promise.all([
        supabase.from('locations').select('*, business_hours(*)').eq('id', current.id).single(),
        listing.listSpecialHours(supabase, current.id),
      ]);
      setLocation(data as never);
      setHours(((data as { business_hours?: BusinessHour[] })?.business_hours ?? []).filter((h) => h.kind === 'regular'));
      setSpecials(special);
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (loading && !location) {
    return <View style={{ flex: 1 }}><AppBar title="Business information" onBack={() => router.back()} /><Loading /></View>;
  }
  if (!location || !current) return null;

  const field = (key: string) => (location[key] as string | null) ?? '';
  const openState = getOpenState(hours, specials, String(location.timezone ?? 'UTC'));
  const closure = listing.closureState(location as never);

  async function save(key: string, value: string) {
    setEditing(null);
    try {
      await locationsApi.updateLocation(supabase, current!.id, { [key]: value.trim() || null } as never);
      setMessage('Saved.');
      void load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save that.');
    }
  }

  const EDITABLE: Record<string, { column: string; title: string; multiline?: boolean }> = {
    name: { column: 'name', title: 'Business name' },
    description: { column: 'description', title: 'Description', multiline: true },
    phone: { column: 'primary_phone', title: 'Phone number' },
    website: { column: 'website_url', title: 'Website' },
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Business information" subtitle={current.name} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      >
        <Section title="Right now">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 }}>
            <Chip tone={openState.isOpen ? 'success' : 'default'}>{openState.isOpen ? 'Open' : 'Closed'}</Chip>
            <Text style={{ color: t.ink2, fontSize: 14, flex: 1 }}>{openState.label}</Text>
            {closure !== 'open' ? <Chip tone="warning">{listing.CLOSURE_LABEL[closure]}</Chip> : null}
          </View>
        </Section>

        <Section title="The basics">
          <ListRow title="Name" subtitle={field('name')} onPress={() => { setDraft(field('name')); setEditing('name'); }} />
          <ListRow
            title="Description"
            subtitle={field('description') || 'Not set — this is what shows as “From the business”'}
            onPress={() => { setDraft(field('description')); setEditing('description'); }}
          />
          <ListRow title="Phone" subtitle={field('primary_phone') || 'Not set'} onPress={() => { setDraft(field('primary_phone')); setEditing('phone'); }} />
          <ListRow title="Website" subtitle={field('website_url') || 'Not set'} onPress={() => { setDraft(field('website_url')); setEditing('website'); }} />
        </Section>

        <Section title="Opening hours">
          {DAYS.map((day) => {
            const periods = hours.filter((h) => h.day === day).sort((a, b) => a.open_time.localeCompare(b.open_time));
            return (
              <View key={day} style={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10 }}>
                <Text style={{ color: t.ink, fontSize: 14, width: 110, fontWeight: day === new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase() ? '700' : '400' }}>
                  {DAY_LABEL[day]}
                </Text>
                <Text style={{ color: periods.length ? t.ink : t.ink3, fontSize: 14, flex: 1, textAlign: 'right' }}>
                  {periods.length === 0 ? 'Closed' : periods.map((p) => formatPeriod(p.open_time, p.close_time)).join(', ')}
                </Text>
              </View>
            );
          })}
          <View style={{ padding: 16, paddingTop: 8 }}>
            <Text style={{ color: t.ink3, fontSize: 13 }}>
              Editing the weekly schedule, special hours and attributes is on the web — it is fiddly on a phone.
            </Text>
          </View>
        </Section>

        <Section title="Address">
          <View style={{ padding: 16, gap: 4 }}>
            <Text style={{ color: t.ink, fontSize: 14 }}>{field('address_line1') || 'Not set'}</Text>
            <Text style={{ color: t.ink2, fontSize: 14 }}>
              {[field('locality'), field('administrative_area'), field('postal_code')].filter(Boolean).join(', ')}
            </Text>
          </View>
        </Section>
      </ScrollView>

      <BottomSheet
        visible={editing !== null}
        title={editing ? EDITABLE[editing]!.title : ''}
        onClose={() => setEditing(null)}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          multiline={editing ? EDITABLE[editing]?.multiline : false}
          autoFocus
          style={{
            backgroundColor: t.surface2, borderRadius: 10, padding: 12, color: t.ink, fontSize: 15,
            minHeight: editing && EDITABLE[editing]?.multiline ? 120 : 48,
            textAlignVertical: editing && EDITABLE[editing]?.multiline ? 'top' : 'center',
          }}
        />
        <View style={{ marginTop: 12 }}>
          <Button label="Save" onPress={() => editing && save(EDITABLE[editing]!.column, draft)} />
        </View>
      </BottomSheet>

      <Snackbar message={message} onDismiss={() => setMessage(null)} />
    </View>
  );
}
