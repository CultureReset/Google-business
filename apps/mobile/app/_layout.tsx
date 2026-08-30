import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '@/lib/session';
import { useTheme } from '@/lib/theme';

export default function RootLayout() {
  const t = useTheme();
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: t.surface },
            headerTintColor: t.ink,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: t.surface2 },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="signin" options={{ title: 'Sign in', presentation: 'modal' }} />
          {/* Every section behind More draws its own app bar, so the navigator
              does not add a second one. */}
          {[
            'voice',
            'performance', 'photos', 'questions', 'bookings', 'info', 'catalogue',
            'products', 'services', 'menu', 'locations', 'users', 'verification',
            'notifications', 'activity', 'settings',
          ].map((name) => (
            <Stack.Screen key={name} name={name} options={{ headerShown: false }} />
          ))}
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
