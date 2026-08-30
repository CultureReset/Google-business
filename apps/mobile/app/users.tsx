import { useCallback, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { members as membersApi, ROLE_LABEL, ROLE_DESCRIPTION, type MemberRole } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Loading, ListRow, Section } from '@/components/material';
import { Avatar, Chip } from '@/components/ui';

const ROLES: MemberRole[] = ['primary_owner', 'owner', 'manager', 'site_manager'];

export default function Users() {
  const t = useTheme();
  const { current } = useSession();
  const [members, setMembers] = useState<Awaited<ReturnType<typeof membersApi.listAccountMembers>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      setMembers(await membersApi.listAccountMembers(supabase, current.account_id));
    } finally {
      setLoading(false);
    }
  }, [current?.account_id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (loading && members.length === 0) {
    return <View style={{ flex: 1 }}><AppBar title="Users" onBack={() => router.back()} /><Loading /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Users & permissions" subtitle={`${members.length} with access`} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      >
        <Section title="People">
          {members.map((m) => (
            <ListRow
              key={m.id}
              title={m.profiles?.display_name ?? 'Someone'}
              subtitle={m.profiles?.email ?? ''}
              leading={<Avatar name={m.profiles?.display_name ?? '?'} size={28} />}
              trailing={<Chip>{ROLE_LABEL[m.role]}</Chip>}
            />
          ))}
        </Section>

        <Section title="What each role can do">
          {ROLES.map((r) => (
            <View key={r} style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
              <Text style={{ color: t.ink, fontSize: 14, fontWeight: '700' }}>{ROLE_LABEL[r]}</Text>
              <Text style={{ color: t.ink3, fontSize: 13, marginTop: 2, lineHeight: 19 }}>{ROLE_DESCRIPTION[r]}</Text>
            </View>
          ))}
        </Section>

        <View style={{ padding: 16 }}>
          <Text style={{ color: t.ink3, fontSize: 13, lineHeight: 19 }}>
            Inviting people and changing roles is on the web dashboard — granting access is worth the
            extra deliberation of a bigger screen.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
