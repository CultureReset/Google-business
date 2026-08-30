import {
  View, Text, Pressable, Modal, ScrollView, ActivityIndicator, Platform,
  type ViewStyle, type StyleProp,
} from 'react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';

/**
 * Android-flavoured building blocks.
 *
 * React Native gives you primitives, not a design language, so the Material
 * behaviours a phone user expects -- touch ripple, a floating action button,
 * snackbars, bottom sheets, list rows with a 48dp target -- are built here once
 * and used everywhere. On iOS the same components fall back to opacity presses,
 * which is what that platform expects instead.
 */

/** A pressable with a Material ripple on Android and a press-fade on iOS. */
export function Touchable({
  children, onPress, style, disabled, borderless = false, accessibilityLabel, accessibilityRole = 'button',
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  borderless?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link' | 'none';
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={accessibilityRole === 'none' ? undefined : accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: t.rippleColor, borderless }}
      style={({ pressed }) => [
        style,
        Platform.OS !== 'android' && pressed ? { opacity: 0.7 } : null,
        disabled ? { opacity: 0.5 } : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** The top app bar: title, optional back affordance, optional trailing actions. */
export function AppBar({
  title, subtitle, onBack, actions,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: t.surface,
        borderBottomWidth: 1,
        borderBottomColor: t.line,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 4 }}>
        {onBack ? (
          <Touchable onPress={onBack} borderless accessibilityLabel="Go back" style={{ padding: 12, borderRadius: 24 }}>
            <Text style={{ color: t.ink, fontSize: 22 }}>‹</Text>
          </Touchable>
        ) : null}
        <View style={{ flex: 1, paddingHorizontal: onBack ? 4 : 16 }}>
          <Text numberOfLines={1} style={{ color: t.ink, fontSize: 20, fontWeight: '700' }}>{title}</Text>
          {subtitle ? (
            <Text numberOfLines={1} style={{ color: t.ink3, fontSize: 12 }}>{subtitle}</Text>
          ) : null}
        </View>
        {actions ? <View style={{ flexDirection: 'row', paddingRight: 8 }}>{actions}</View> : null}
      </View>
    </View>
  );
}

/** The floating action button: one primary action per screen, bottom right. */
export function Fab({ label, icon = '+', onPress }: { label?: string; icon?: string; onPress: () => void }) {
  const t = useTheme();
  const extended = Boolean(label);
  return (
    <View style={{ position: 'absolute', right: 16, bottom: 24 }}>
      <Touchable
        onPress={onPress}
        accessibilityLabel={label ?? 'Add'}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: t.accent,
          height: 56,
          minWidth: 56,
          paddingHorizontal: extended ? 20 : 0,
          justifyContent: 'center',
          borderRadius: 16,
          elevation: 6,
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
        }}
      >
        <Text style={{ color: '#fff', fontSize: 22, lineHeight: 24 }}>{icon}</Text>
        {extended ? <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{label}</Text> : null}
      </Touchable>
    </View>
  );
}

/** A transient message at the bottom of the screen, Material's snackbar. */
export function Snackbar({
  message, actionLabel, onAction, onDismiss, tone = 'default',
}: {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  tone?: 'default' | 'danger';
}) {
  const t = useTheme();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute', left: 16, right: 16, bottom: 24,
        backgroundColor: tone === 'danger' ? t.danger : t.snackbar,
        borderRadius: 8, paddingHorizontal: 16, paddingVertical: 14,
        flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 6,
      }}
    >
      <Text style={{ color: tone === 'danger' ? '#fff' : t.snackbarText, flex: 1, fontSize: 14 }}>{message}</Text>
      {actionLabel ? (
        <Touchable onPress={() => { onAction?.(); onDismiss(); }} style={{ paddingVertical: 4, paddingHorizontal: 8 }}>
          <Text style={{ color: t.snackbarAction, fontWeight: '700', fontSize: 14 }}>{actionLabel.toUpperCase()}</Text>
        </Touchable>
      ) : null}
    </View>
  );
}

/** A bottom sheet: how Android asks a question without leaving the screen. */
export function BottomSheet({
  visible, title, onClose, children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }}
      />
      <View
        style={{
          backgroundColor: t.surface,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingBottom: insets.bottom + 16,
          maxHeight: '85%',
        }}
      >
        <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: t.line }} />
        </View>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700', padding: 16, paddingBottom: 8 }}>{title}</Text>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

/** A list row with a 48dp touch target, an optional badge and a chevron. */
export function ListRow({
  title, subtitle, badge, onPress, leading, trailing, danger,
}: {
  title: string;
  subtitle?: string;
  badge?: number;
  onPress?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  danger?: boolean;
}) {
  const t = useTheme();
  return (
    <Touchable onPress={onPress} accessibilityLabel={title}>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 14,
          minHeight: 56, paddingHorizontal: 16, paddingVertical: 12,
        }}
      >
        {leading ? <View style={{ width: 24, alignItems: 'center' }}>{leading}</View> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: danger ? t.danger : t.ink, fontSize: 15, fontWeight: '500' }}>{title}</Text>
          {subtitle ? (
            <Text numberOfLines={2} style={{ color: t.ink3, fontSize: 13, marginTop: 2 }}>{subtitle}</Text>
          ) : null}
        </View>
        {badge ? (
          <View style={{ minWidth: 22, paddingHorizontal: 6, height: 22, borderRadius: 11, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        ) : null}
        {trailing ?? (onPress ? <Text style={{ color: t.ink3, fontSize: 18 }}>›</Text> : null)}
      </View>
    </Touchable>
  );
}

/** A choice row of segments -- the phone equivalent of the web's filter tabs. */
export function Segmented<T extends string>({
  options, value, onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, padding: 12, backgroundColor: t.surface, borderBottomWidth: 1, borderBottomColor: t.line }}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Touchable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={{ flex: 1, borderRadius: 8, overflow: 'hidden' }}
            accessibilityLabel={o.label}
          >
            <View style={{ paddingVertical: 9, alignItems: 'center', backgroundColor: active ? t.accentSoft : t.surface2 }}>
              <Text numberOfLines={1} style={{ color: active ? t.accentInk : t.ink2, fontSize: 13, fontWeight: '600' }}>
                {o.label}
              </Text>
            </View>
          </Touchable>
        );
      })}
    </View>
  );
}

/** Shown while a screen's first load is in flight. */
export function Loading() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface2 }}>
      <ActivityIndicator color={t.accent} />
    </View>
  );
}

/** Groups rows into a Material list section with a heading. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 16 }}>
      {title ? (
        <Text style={{ color: t.ink3, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 16, paddingBottom: 6 }}>
          {title}
        </Text>
      ) : null}
      <View style={{ backgroundColor: t.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line }}>
        {children}
      </View>
    </View>
  );
}

/** A confirm dialog, used before anything destructive. */
export function useConfirm() {
  const [state, setState] = useState<{ title: string; body?: string; onConfirm: () => void } | null>(null);
  const confirm = (title: string, onConfirm: () => void, body?: string) => setState({ title, body, onConfirm });
  const element = state ? (
    <BottomSheet visible title={state.title} onClose={() => setState(null)}>
      <ConfirmBody body={state.body} onCancel={() => setState(null)} onConfirm={() => { state.onConfirm(); setState(null); }} />
    </BottomSheet>
  ) : null;
  return { confirm, element };
}

function ConfirmBody({ body, onCancel, onConfirm }: { body?: string; onCancel: () => void; onConfirm: () => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      {body ? <Text style={{ color: t.ink2, fontSize: 15, lineHeight: 21 }}>{body}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Touchable onPress={onCancel} style={{ flex: 1, borderRadius: 10, borderWidth: 1, borderColor: t.line, paddingVertical: 12, alignItems: 'center' }}>
          <Text style={{ color: t.ink, fontWeight: '700' }}>Cancel</Text>
        </Touchable>
        <Touchable onPress={onConfirm} style={{ flex: 1, borderRadius: 10, backgroundColor: t.danger, paddingVertical: 12, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Confirm</Text>
        </Touchable>
      </View>
    </View>
  );
}
