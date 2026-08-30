import { View, Text, ScrollView, Linking } from 'react-native';
import { router } from 'expo-router';
import { ROLE_LABEL } from '@gbp/core';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, ListRow, Section } from '@/components/material';

const WEB = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://127.0.0.1:3000';

export default function Settings() {
  const t = useTheme();
  const { current, session, signOut } = useSession();

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Settings" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Section title="This business">
          <ListRow title="Name" subtitle={current?.name} />
          <ListRow title="Status" subtitle={current?.status.replace(/_/g, ' ')} />
          <ListRow
            title="View the public profile"
            subtitle="Open how customers see you"
            onPress={() => current && void Linking.openURL(`${WEB}/place/${current.slug}`)}
          />
        </Section>

        <Section title="You">
          <ListRow title="Signed in as" subtitle={session?.user.email ?? ''} />
          <ListRow title="Notifications" subtitle="What reaches this phone" onPress={() => router.push('/notifications')} />
        </Section>

        <Section title="Everything else">
          <ListRow
            title="Open the web dashboard"
            subtitle="Ownership, users, verification and the long forms"
            onPress={() => void Linking.openURL(`${WEB}/dashboard`)}
          />
        </Section>

        <Section>
          <ListRow title="Sign out" danger onPress={() => void signOut()} />
        </Section>

        <View style={{ padding: 16 }}>
          <Text style={{ color: t.ink3, fontSize: 12 }}>
            Transferring ownership and removing a listing are deliberately web-only: they are not things
            to do by accident on a phone.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
