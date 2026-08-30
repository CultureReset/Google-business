import { useCallback, useState } from 'react';
import { ScrollView, View, Text, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  MOBILE_MORE_SECTIONS, SECTION_GROUPS, can, ROLE_LABEL,
  reviews as reviewsApi, messages as messagesApi, qa, bookings as bookingsApi,
  notifications as notificationsApi, locations as locationsApi,
} from '@gbp/core';
import type { MemberRole } from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, ListRow, Section, Touchable, BottomSheet } from '@/components/material';
import { Avatar } from '@/components/ui';

/** Every section that is not a tab, plus the business switcher and sign-out. */
export default function More() {
  const t = useTheme();
  const { current, locations, setCurrentId, signOut, session } = useSession();
  const [role, setRole] = useState<MemberRole | null>(null);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const [switching, setSwitching] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    try {
      const [effectiveRole, unrepliedReviews, unreadMessages, unansweredQuestions, pendingBookings, edits] =
        await Promise.all([
          locationsApi.getEffectiveRole(supabase, current.id),
          reviewsApi.countUnrepliedReviews(supabase, current.id),
          messagesApi.countUnreadForBusiness(supabase, current.id),
          qa.countUnanswered(supabase, current.id),
          bookingsApi.countPendingBookings(supabase, current.id),
          notificationsApi.listSuggestedEdits(supabase, current.id),
        ]);
      setRole(effectiveRole);
      setBadges({
        unanswered_questions: unansweredQuestions,
        pending_bookings: pendingBookings,
        suggested_edits: edits.length,
        unreplied_reviews: unrepliedReviews,
        unread_messages: unreadMessages,
      });
    } finally {
      setLoading(false);
    }
  }, [current?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // Only offer what this person's role actually allows.
  const visible = MOBILE_MORE_SECTIONS.filter((s) => can(role, s.capability));

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="More" subtitle={current?.name} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={t.accent} />}
      >
        <Section>
          <Touchable onPress={() => setSwitching(true)} accessibilityLabel="Switch business">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
              <Avatar name={current?.name ?? '?'} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ color: t.ink, fontSize: 16, fontWeight: '700' }}>{current?.name}</Text>
                <Text style={{ color: t.ink3, fontSize: 13 }}>
                  {role ? ROLE_LABEL[role] : ''}{locations.length > 1 ? ` · ${locations.length} businesses` : ''}
                </Text>
              </View>
              {locations.length > 1 ? <Text style={{ color: t.accent, fontWeight: '600', fontSize: 13 }}>Switch</Text> : null}
            </View>
          </Touchable>
        </Section>

        {SECTION_GROUPS.map((group) => {
          const items = visible.filter((s) => s.group === group.id);
          if (items.length === 0) return null;
          return (
            <Section key={group.id} title={group.label}>
              {items.map((s) => (
                <ListRow
                  key={s.id}
                  title={s.label}
                  subtitle={s.blurb}
                  badge={s.badgeKey ? badges[s.badgeKey] : undefined}
                  onPress={() => router.push(`/${s.id}` as never)}
                />
              ))}
            </Section>
          );
        })}

        <Section title="Hands free">
          <ListRow
            title="Say what you need"
            subtitle="Change hours, reply, or ask how things are going — out loud"
            onPress={() => router.push('/voice' as never)}
          />
        </Section>

        <Section title="Account">
          <ListRow title="Signed in as" subtitle={session?.user.email ?? ''} />
          <ListRow title="Sign out" danger onPress={() => void signOut()} />
        </Section>
      </ScrollView>

      <BottomSheet visible={switching} title="Switch business" onClose={() => setSwitching(false)}>
        {locations.map((l) => (
          <ListRow
            key={l.id}
            title={l.name}
            subtitle={[l.locality, l.administrative_area].filter(Boolean).join(', ')}
            trailing={l.id === current?.id ? <Text style={{ color: t.accent, fontSize: 18 }}>✓</Text> : undefined}
            onPress={() => { setCurrentId(l.id); setSwitching(false); }}
          />
        ))}
      </BottomSheet>
    </View>
  );
}
