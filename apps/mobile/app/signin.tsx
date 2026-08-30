import { useState } from 'react';
import { View, TextInput, Text, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { Button, Card, Title, Small } from '@/components/ui';

export default function SignIn() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) setError('That email and password do not match an account.');
    else router.replace('/');
  }

  const input = {
    backgroundColor: t.surface,
    borderColor: t.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: t.ink,
    fontSize: 15,
  } as const;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.surface2 }}>
      <View style={{ padding: 16, gap: 12 }}>
        <Card style={{ padding: 16, gap: 12 }}>
          <Title>Sign in</Title>
          <Small>Manage your business from your phone.</Small>

          <View style={{ gap: 4 }}>
            <Text style={{ color: t.ink2, fontSize: 13, fontWeight: '600' }}>Email</Text>
            <TextInput
              style={input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="you@business.com"
              placeholderTextColor={t.ink3}
            />
          </View>

          <View style={{ gap: 4 }}>
            <Text style={{ color: t.ink2, fontSize: 13, fontWeight: '600' }}>Password</Text>
            <TextInput
              style={input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              placeholderTextColor={t.ink3}
            />
          </View>

          {error ? <Text style={{ color: t.danger, fontSize: 13 }}>{error}</Text> : null}
          <Button label="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
        </Card>
      </View>
    </KeyboardAvoidingView>
  );
}
