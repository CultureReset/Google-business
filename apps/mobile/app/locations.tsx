import { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { formatCount } from '@gbp/core';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, ListRow, Section, Snackbar } from '@/components/material';
import { Chip, Stars } from '@/components/ui';

export default function Locations() {
  const t = useTheme();
  const { locations, current, setCurrentId } = useSession();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Locations" subtitle={`${locations.length} in this account`} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Section>
          {locations.map((l) => (
            <ListRow
              key={l.id}
              title={l.name}
              subtitle={[l.locality, l.administrative_area].filter(Boolean).join(', ')}
              onPress={() => { setCurrentId(l.id); setMessage(`Switched to ${l.name}.`); }}
              trailing={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  {l.rating_count > 0 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Stars value={l.rating_average} size={11} />
                      <Text style={{ color: t.ink3, fontSize: 11 }}>({formatCount(l.rating_count)})</Text>
                    </View>
                  ) : null}
                  {l.id === current?.id ? <Chip tone="accent">Current</Chip> : null}
                  {l.status !== 'published' ? <Chip tone="warning">{l.status.replace(/_/g, ' ')}</Chip> : null}
                </View>
              }
            />
          ))}
        </Section>
        <View style={{ padding: 16 }}>
          <Text style={{ color: t.ink3, fontSize: 13, lineHeight: 19 }}>
            Adding a business and organising groups is on the web dashboard.
          </Text>
        </View>
      </ScrollView>
      <Snackbar message={message} onDismiss={() => setMessage(null)} />
    </View>
  );
}
