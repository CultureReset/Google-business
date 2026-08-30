import Constants from 'expo-constants';
import type { ModelResolver } from '@gbp/core';
import { INTENTS } from '@gbp/core';
import { supabase } from '@/lib/supabase';

/**
 * The fallback for sentences the rules could not finish.
 *
 * It is a fallback on purpose. Most instructions never reach here: they are
 * answered on the device, offline, in a millisecond. This costs a round trip
 * and money, and it fails when the shop's wifi does — so it runs only when the
 * matcher has already admitted it did not get there.
 *
 * The endpoint is expected to return exactly the narrow shape `ModelResolver`
 * describes and nothing more. Everything it says is then validated against the
 * intent catalogue by `resolveWithFallback`, and the confirmation level always
 * comes from our own definition. A model cannot talk its way past a read-back.
 */
const ENDPOINT = (Constants.expoConfig?.extra as { understandUrl?: string } | undefined)?.understandUrl
  ?? process.env['EXPO_PUBLIC_UNDERSTAND_URL'];

export const askTheModel: ModelResolver | undefined = ENDPOINT
  ? async (utterance, ctx) => {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(session?.access_token ? { authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          utterance,
          today: (ctx.today ?? new Date()).toISOString().slice(0, 10),
          businessName: ctx.businessName ?? null,
          // The catalogue goes with the request, so the model is choosing from
          // what the product can actually do rather than from memory.
          intents: INTENTS.map((i) => ({ id: i.id, examples: i.utterances, targets: i.targets })),
        }),
      });
      if (!response.ok) return null;
      return (await response.json()) as Awaited<ReturnType<ModelResolver>>;
    }
  : undefined;
