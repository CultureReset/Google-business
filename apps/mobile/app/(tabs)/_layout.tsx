import { Redirect, Tabs } from 'expo-router';
import { View, Text, ActivityIndicator } from 'react-native';
import { MOBILE_TABS } from '@gbp/core';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

/**
 * The tab bar is generated from the shared section registry, so the phone and
 * the web sidebar always describe the same product.
 */
const GLYPH: Record<string, string> = {
  home: '⌂',
  chart: '◱',
  star: '★',
  chat: '✉',
  megaphone: '◉',
};

export default function TabsLayout() {
  const t = useTheme();
  const { session, loading } = useSession();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface2 }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }
  if (!session) return <Redirect href="/signin" />;

  const order = MOBILE_TABS.map((s) => (s.id === '' ? 'index' : s.id));

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: t.surface },
        headerTintColor: t.ink,
        headerTitleStyle: { fontWeight: '700' },
        tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.line },
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.ink3,
        sceneStyle: { backgroundColor: t.surface2 },
      }}
    >
      {MOBILE_TABS.map((section) => {
        const name = section.id === '' ? 'index' : section.id;
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title: section.label,
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 18 }}>{GLYPH[section.icon] ?? '•'}</Text>
              ),
            }}
          />
        );
      })}
    </Tabs>
  );
}
