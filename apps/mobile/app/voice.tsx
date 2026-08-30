import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, Animated, Easing } from 'react-native';
import { router } from 'expo-router';
import {
  resolveWithFallback, formatMinutes, listDays, reachesGoogle,
  locations as locationsApi, listing,
  insights, reviews as reviewsApi, qa, bookings as bookingsApi,
  type Resolution, type DayOfWeek,
} from '@gbp/core';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { AppBar, Snackbar, Touchable } from '@/components/material';
import { Card, Body, Small, Chip, Button } from '@/components/ui';
import { createRecogniser, say, hush, isAffirmative, isNegative, type Recogniser } from '@/lib/speech-io';
import { askTheModel } from '@/lib/ask-model';

/**
 * Talking to the business.
 *
 * The whole screen is one loop: listen, work out what was meant, say it back,
 * wait for a yes, do it. The confirmation step is not optional politeness — it
 * is where a misheard sentence gets caught, and the intent catalogue decides how
 * heavy it needs to be. Nothing is written before a yes except the handful of
 * changes the catalogue marks cheap to undo.
 *
 * Everything the phone says is also on screen, always. Somebody in a loud room,
 * or who cannot hear it, gets the same information.
 */

type Phase = 'idle' | 'listening' | 'thinking' | 'confirming' | 'working' | 'done';

export default function Voice() {
  const t = useTheme();
  const { current } = useSession();
  const [phase, setPhase] = useState<Phase>('idle');
  const [heard, setHeard] = useState('');
  const [typed, setTyped] = useState('');
  const [reading, setReading] = useState<Resolution | null>(null);
  const [spoken, setSpoken] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [danger, setDanger] = useState(false);
  const recogniser = useRef<Recogniser | null>(null);
  const pulse = useRef(new Animated.Value(0)).current;

  if (recogniser.current === null) recogniser.current = createRecogniser();
  const canListen = recogniser.current.available;

  useEffect(() => {
    if (phase !== 'listening') { pulse.stopAnimation(); pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [phase, pulse]);

  useEffect(() => () => { void hush(); void recogniser.current?.stop(); }, []);

  const announce = useCallback((text: string) => {
    setSpoken(text);
    void say(text);
  }, []);

  // ------------------------------------------------------------ understanding
  const understand = useCallback(async (utterance: string) => {
    if (!utterance.trim()) return;
    setHeard(utterance);
    setPhase('thinking');

    // The rules answer most sentences on their own, offline. Anything they
    // cannot finish goes to the model — as the fallback, never the front door.
    const r = await resolveWithFallback(
      utterance,
      { today: new Date(), businessName: current?.name },
      askTheModel,
    );
    setReading(r);

    if (!r.intent) {
      setPhase('idle');
      announce("I did not catch what you would like to change. Try, for example, we open at seven on weekdays.");
      return;
    }
    if (r.missing.length > 0) {
      setPhase('idle');
      announce(`I need ${r.missing.join(', and ')}.`);
      return;
    }
    if (r.intent.confirmation === 'none' || !r.readBack) {
      void carryOut(r);
      return;
    }
    setPhase('confirming');
    announce(r.readBack);
  }, [current, announce]);

  // --------------------------------------------------------------- answering
  const carryOut = useCallback(async (r: Resolution) => {
    if (!current || !r.intent) return;
    setPhase('working');
    try {
      const said = await apply(r, current.id);
      setPhase('done');
      const tail = reachesGoogle(r.intent) ? '' : ' This one stays here — it does not appear on Google.';
      announce((said ?? r.intent.done) + tail);
      setSnack(said ?? r.intent.done);
      setDanger(false);
    } catch (error) {
      setPhase('idle');
      const message = error instanceof Error ? error.message : 'That did not go through.';
      announce(message);
      setSnack(message);
      setDanger(true);
    }
  }, [current, announce]);

  // ----------------------------------------------------------------- listening
  const listen = useCallback(async () => {
    if (!canListen || !recogniser.current) return;
    await hush();
    setHeard('');
    setSpoken(null);
    setPhase('listening');
    await recogniser.current.start({
      onPartial: setHeard,
      onFinal: (text) => {
        if (phase === 'confirming' && reading) {
          if (isAffirmative(text)) { void carryOut(reading); return; }
          if (isNegative(text)) { setPhase('idle'); setReading(null); announce('Cancelled. Nothing was changed.'); return; }
        }
        void understand(text);
      },
      onError: (message) => { setPhase('idle'); setSnack(message); setDanger(true); },
    });
  }, [canListen, phase, reading, understand, carryOut, announce]);

  const stop = useCallback(async () => {
    await recogniser.current?.stop();
    setPhase('idle');
  }, []);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const halo = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.02] });

  return (
    <View style={{ flex: 1, backgroundColor: t.surface2 }}>
      <AppBar title="Say what you need" subtitle={current?.name} onBack={() => router.back()} />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 240 }}>
        {!canListen ? (
          <Card style={{ marginBottom: 12 }}>
            <View style={{ padding: 14 }}>
              <Small muted={false}>{recogniser.current?.reason}</Small>
            </View>
          </Card>
        ) : null}

        {/* What was heard, verbatim. Never paraphrased — a person has to be able
            to see the mis-hearing to correct it. */}
        {heard ? (
          <Card style={{ marginBottom: 12 }}>
            <View style={{ padding: 14 }}>
              <Small>You said</Small>
              <Body style={{ marginTop: 4, fontSize: 17 }}>“{heard}”</Body>
            </View>
          </Card>
        ) : null}

        {reading?.intent ? <Reading reading={reading} /> : null}

        {phase === 'confirming' && reading?.readBack ? (
          <Card style={{ marginBottom: 12, borderColor: t.accent, borderWidth: 1 }}>
            <View style={{ padding: 14, gap: 12 }}>
              <Body style={{ fontSize: 17 }}>{reading.readBack}</Body>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Button label="Yes, do it" onPress={() => void carryOut(reading)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label="No"
                    variant="secondary"
                    onPress={() => { setPhase('idle'); setReading(null); announce('Cancelled. Nothing was changed.'); }}
                  />
                </View>
              </View>
            </View>
          </Card>
        ) : null}

        {spoken && phase !== 'confirming' ? (
          <Card style={{ marginBottom: 12 }}>
            <View style={{ padding: 14 }}>
              <Small>Reply</Small>
              <Body style={{ marginTop: 4 }}>{spoken}</Body>
            </View>
          </Card>
        ) : null}

        {!heard && !reading ? <Examples onPick={(text) => void understand(text)} /> : null}
      </ScrollView>

      {/* Typing is a first-class way in, not a fallback nobody tested. */}
      <View style={{
        position: 'absolute', left: 0, right: 0, bottom: 0,
        backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line,
        padding: 14, paddingBottom: 22, gap: 12,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            placeholder="or type it"
            placeholderTextColor={t.ink3}
            style={{
              flex: 1, borderWidth: 1, borderColor: t.line, borderRadius: 10,
              paddingHorizontal: 12, paddingVertical: 10, color: t.ink, backgroundColor: t.surface2,
            }}
            onSubmitEditing={() => { const v = typed; setTyped(''); void understand(v); }}
            returnKeyType="send"
          />
          <Touchable
            onPress={() => { const v = typed; setTyped(''); void understand(v); }}
            accessibilityLabel="Send"
            style={{ padding: 12, borderRadius: 10, backgroundColor: t.surface2 }}
          >
            <Text style={{ color: t.accent, fontWeight: '700' }}>Send</Text>
          </Touchable>
        </View>

        <View style={{ alignItems: 'center' }}>
          <Animated.View style={{
            position: 'absolute', width: 96, height: 96, borderRadius: 48,
            backgroundColor: t.accent, opacity: halo, transform: [{ scale }],
          }} />
          <Pressable
            onPress={() => (phase === 'listening' ? void stop() : void listen())}
            disabled={!canListen}
            accessibilityRole="button"
            accessibilityLabel={phase === 'listening' ? 'Stop listening' : 'Start listening'}
            style={{
              width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center',
              backgroundColor: phase === 'listening' ? t.danger : t.accent,
              opacity: canListen ? 1 : 0.4,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 26 }}>{phase === 'listening' ? '■' : '🎙'}</Text>
          </Pressable>
          <Small style={{ marginTop: 8 }}>{LABEL[phase]}</Small>
        </View>
      </View>

      <Snackbar message={snack} onDismiss={() => setSnack(null)} tone={danger ? 'danger' : 'default'} />
    </View>
  );
}

const LABEL: Record<Phase, string> = {
  idle: 'Tap to speak',
  listening: 'Listening…',
  thinking: 'Working out what you meant…',
  confirming: 'Say yes, or tap',
  working: 'Doing it…',
  done: 'Done',
};

/** What we understood, shown before anything is written. */
function Reading({ reading }: { reading: Resolution }) {
  const t = useTheme();
  if (!reading.intent) return null;
  const google = reachesGoogle(reading.intent);
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ padding: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Small>Understood as</Small>
          <Chip tone="accent">{reading.intent.id.replace(/-/g, ' ')}</Chip>
          <Chip tone={google ? 'success' : 'default'}>{google ? 'goes to Google' : 'stays here'}</Chip>
        </View>
        {reading.missing.length > 0 ? (
          <Body style={{ color: t.warning }}>Still need: {reading.missing.join(', ')}.</Body>
        ) : null}
        {reading.intent.caution ? <Small>{reading.intent.caution}</Small> : null}
      </View>
    </Card>
  );
}

function Examples({ onPick }: { onPick: (text: string) => void }) {
  const t = useTheme();
  const examples = [
    'We open at seven on weekdays and close at five',
    'We shut at three on Christmas Eve',
    'Our new number is 512 555 0199',
    'We have step-free access',
    'What needs doing',
  ];
  return (
    <Card>
      <View style={{ padding: 14, gap: 10 }}>
        <Small>Try saying</Small>
        {examples.map((e) => (
          <Touchable key={e} onPress={() => onPick(e)} style={{ paddingVertical: 8 }}>
            <Body style={{ color: t.accent }}>“{e}”</Body>
          </Touchable>
        ))}
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Carrying it out. Every branch goes through @gbp/core, so a spoken change is
// the same write as a typed one, and RLS judges it the same way.
// ---------------------------------------------------------------------------
async function apply(r: Resolution, locationId: string): Promise<string | null> {
  const s = r.slots;

  switch (r.intent?.id) {
    case 'set-hours': {
      const days = (s['days'] as DayOfWeek[]) ?? [];
      const closed = s['closed'] === true;
      const open = s['open'] as number | null;
      const close = s['close'] as number | null;

      const existing = await supabase
        .from('business_hours').select('*').eq('location_id', locationId).eq('kind', 'regular');
      if (existing.error) throw existing.error;

      const kept = (existing.data ?? []).filter((row) => !days.includes(row.day as DayOfWeek));
      const added = closed ? [] : days.map((day) => ({
        day, open_time: hhmm(open!), close_time: hhmm(close!),
        closes_next_day: close! <= open!, is_24_hours: false,
      }));

      await locationsApi.replaceBusinessHours(supabase, locationId, 'regular', [
        ...kept.map((row) => ({
          day: row.day, open_time: row.open_time, close_time: row.close_time,
          closes_next_day: row.closes_next_day, is_24_hours: row.is_24_hours,
        })),
        ...added,
      ] as never);
      return closed
        ? `${listDays(days)}: closed.`
        : `${listDays(days)}: ${formatMinutes(open!)} to ${formatMinutes(close!)}.`;
    }

    case 'set-special-hours': {
      const date = s['date'] as string;
      const closed = s['closed'] === true;
      const open = s['open'] as number | null;
      const close = s['close'] as number | null;
      await listing.upsertSpecialHours(supabase, {
        location_id: locationId,
        kind: 'regular',
        date,
        is_closed: closed,
        open_time: closed ? null : hhmm(open ?? 9 * 60),
        close_time: closed ? null : hhmm(close!),
      } as never);
      return closed ? `Closed all day on ${date}.` : `Hours set for ${date}.`;
    }

    case 'set-phone':
      await locationsApi.updateLocation(supabase, locationId, { primary_phone: s['phone'] as string } as never);
      return 'Phone number updated.';

    case 'set-website':
      await locationsApi.updateLocation(supabase, locationId, { website_url: s['url'] as string } as never);
      return 'Website updated.';

    case 'set-name':
      await locationsApi.updateLocation(supabase, locationId, { name: s['name'] as string } as never);
      return 'Name updated. Google may take a few days to show it.';

    case 'set-description':
      await locationsApi.updateLocation(supabase, locationId, { description: s['description'] as string } as never);
      return 'Description updated.';

    case 'close-temporarily':
      await locationsApi.updateLocation(supabase, locationId, {
        temporarily_closed_until: s['until'] as string,
      } as never);
      return `Marked temporarily closed until ${s['until']}.`;

    case 'close-permanently':
      await locationsApi.updateLocation(supabase, locationId, { is_permanently_closed: true } as never);
      return 'Marked permanently closed.';

    case 'what-needs-me': {
      const [unreplied, unanswered, pending] = await Promise.all([
        reviewsApi.countUnrepliedReviews(supabase, locationId),
        qa.countUnanswered(supabase, locationId),
        bookingsApi.countPendingBookings(supabase, locationId),
      ]);
      const bits: string[] = [];
      if (unreplied) bits.push(`${unreplied} review${unreplied === 1 ? '' : 's'} to reply to`);
      if (unanswered) bits.push(`${unanswered} question${unanswered === 1 ? '' : 's'} unanswered`);
      if (pending) bits.push(`${pending} booking${pending === 1 ? '' : 's'} waiting`);
      return bits.length === 0 ? 'Nothing is waiting on you.' : bits.join(', ') + '.';
    }

    case 'how-are-we-doing': {
      const range = insights.dateRange(28);
      const metrics = await insights.getMetrics(supabase, locationId, range.from, range.to);
      const views = insights.total(metrics, insights.IMPRESSION_METRICS);
      // One number, spoken. A list of nine metrics read aloud is unusable.
      return `${views.toLocaleString()} views in the last four weeks.`;
    }

    default:
      // Recognised, but it needs a screen — hand over rather than half-do it.
      throw new Error('Let me open that screen for you instead.');
  }
}

function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
