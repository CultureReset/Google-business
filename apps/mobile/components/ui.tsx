import { View, Text, Pressable, ActivityIndicator, type TextProps, type ViewStyle, type TextStyle } from 'react-native';
import type { ReactNode } from 'react';
import { useTheme } from '@/lib/theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: 14, borderWidth: 1, borderColor: t.line }, style]}>
      {children}
    </View>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const t = useTheme();
  return <Text style={[{ color: t.ink, fontSize: 17, fontWeight: '700' }, style]}>{children}</Text>;
}

export function Body({ children, muted, style, ...rest }: { children: ReactNode; muted?: boolean; style?: TextStyle } & Omit<TextProps, 'style'>) {
  const t = useTheme();
  return (
    <Text style={[{ color: muted ? t.ink3 : t.ink, fontSize: 15, lineHeight: 21 }, style]} {...rest}>
      {children}
    </Text>
  );
}

export function Small({ children, muted = true, style }: { children: ReactNode; muted?: boolean; style?: TextStyle }) {
  const t = useTheme();
  return <Text style={[{ color: muted ? t.ink3 : t.ink2, fontSize: 12 }, style]}>{children}</Text>;
}

export function Chip({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger' }) {
  const t = useTheme();
  const map = {
    default: [t.surface2, t.ink2],
    accent: [t.accentSoft, t.accentInk],
    success: [t.successSoft, t.success],
    warning: [t.warningSoft, t.warning],
    danger: [t.dangerSoft, t.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
      <Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>{children}</Text>
    </View>
  );
}

export function Button({
  label, onPress, variant = 'primary', disabled, loading,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
}) {
  const t = useTheme();
  const styles = {
    primary: { bg: t.accent, fg: '#fff', border: 'transparent' },
    secondary: { bg: t.surface, fg: t.ink, border: t.line },
    ghost: { bg: 'transparent', fg: t.ink2, border: 'transparent' },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => ({
        backgroundColor: styles.bg,
        borderColor: styles.border,
        borderWidth: 1,
        borderRadius: 10,
        paddingVertical: 11,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      {loading ? <ActivityIndicator color={styles.fg} /> : <Text style={{ color: styles.fg, fontWeight: '700', fontSize: 15 }}>{label}</Text>}
    </Pressable>
  );
}

/** Five stars, half-star aware, drawn with text so there is no icon dependency. */
export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  const t = useTheme();
  const rounded = Math.round(value * 2) / 2;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Text key={i} style={{ color: rounded >= i ? t.star : t.line, fontSize: size }}>
          {rounded >= i ? '★' : rounded >= i - 0.5 ? '⯨' : '★'}
        </Text>
      ))}
    </View>
  );
}

/** Initials on a deterministic tint, so the same name is always the same colour. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toUpperCase() || '?';
  let hue = 0;
  for (let i = 0; i < name.length; i++) hue = (hue * 31 + name.charCodeAt(i)) % 360;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: `hsl(${hue} 45% 42%)`,
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  const t = useTheme();
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{title}</Text>
      {description ? (
        <Text style={{ color: t.ink3, fontSize: 13, marginTop: 6, textAlign: 'center' }}>{description}</Text>
      ) : null}
    </View>
  );
}

export function StatTile({ label, value, delta }: { label: string; value: string; delta?: string }) {
  const t = useTheme();
  const tone = !delta || delta === 'new' ? t.ink3 : delta.startsWith('-') ? t.danger : t.success;
  return (
    <Card style={{ flex: 1, padding: 12 }}>
      <Text style={{ color: t.ink3, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
      <Text style={{ color: t.ink, fontSize: 22, fontWeight: '700', marginTop: 4 }}>{value}</Text>
      {delta ? <Text style={{ color: tone, fontSize: 11, fontWeight: '700', marginTop: 2 }}>{delta}</Text> : null}
    </Card>
  );
}

/** A minimal sparkline: enough to show the shape without a chart library. */
export function Sparkline({ points, color, height = 48 }: { points: number[]; color?: string; height?: number }) {
  const t = useTheme();
  const stroke = color ?? t.series[0]!;
  const max = Math.max(1, ...points);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 2 }}>
      {points.map((p, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: Math.max(2, (p / max) * height),
            backgroundColor: stroke,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
            opacity: 0.85,
          }}
        />
      ))}
    </View>
  );
}
