import { Platform } from 'react-native';

/**
 * Speech in and out, behind one interface.
 *
 * Android's own recogniser needs a native module, and a native module needs a
 * development build — it cannot run in Expo Go. Rather than make the whole
 * voice screen undevelopable until that build exists, recognition sits behind
 * this adapter. When the native module is present it is used; when it is not,
 * the screen falls back to typing, and everything downstream — matching,
 * read-back, confirmation, the write — is identical either way.
 *
 * That fallback is not a stub for the sake of it. Someone in a loud kitchen
 * will type, and the flow has to work for them too.
 */

export interface Recogniser {
  available: boolean;
  /** Why it is unavailable, in words a person could read. */
  reason?: string;
  start(handlers: { onPartial(text: string): void; onFinal(text: string): void; onError(message: string): void }): Promise<void>;
  stop(): Promise<void>;
}

type NativeVoice = {
  start(locale: string): Promise<void>;
  stop(): Promise<void>;
  destroy(): Promise<void>;
  removeAllListeners(): void;
  onSpeechPartialResults: ((e: { value?: string[] }) => void) | null;
  onSpeechResults: ((e: { value?: string[] }) => void) | null;
  onSpeechError: ((e: { error?: { message?: string } }) => void) | null;
};

function loadNativeVoice(): NativeVoice | null {
  try {
    // Resolved at runtime on purpose: the package is only present in a
    // development build, and a static import would break the Expo Go bundle.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-voice/voice') as { default?: NativeVoice } | NativeVoice;
    return (mod as { default?: NativeVoice }).default ?? (mod as NativeVoice);
  } catch {
    return null;
  }
}

export function createRecogniser(locale = 'en-US'): Recogniser {
  const native = loadNativeVoice();

  if (!native) {
    return {
      available: false,
      reason: Platform.OS === 'web'
        ? 'Speech recognition is not available in the browser build. Type instead.'
        : 'Speech recognition needs a development build. Type instead for now.',
      async start() { /* nothing to start */ },
      async stop() { /* nothing to stop */ },
    };
  }

  return {
    available: true,
    async start(handlers) {
      // The package resolves in Expo Go, but its native side does not exist
      // there, so the failure only shows up on the first call. Catch it and say
      // something a person can act on rather than crashing the screen.
      try {
        native.onSpeechPartialResults = (e) => {
          const said = e.value?.[0];
          if (said) handlers.onPartial(said);
        };
        native.onSpeechResults = (e) => {
          const said = e.value?.[0];
          if (said) handlers.onFinal(said);
        };
        native.onSpeechError = (e) => handlers.onError(e.error?.message ?? 'I did not catch that.');
        await native.start(locale);
      } catch {
        handlers.onError('Speech needs a development build of the app. Type instead for now.');
      }
    },
    async stop() {
      try {
        await native.stop();
        native.removeAllListeners();
      } catch { /* never started */ }
    },
  };
}

/**
 * Saying something back. Speech is the confirmation channel, so this matters as
 * much as recognition: a person who cannot hear the read-back has to read it,
 * which is why the screen always shows the same words on screen too.
 */
export async function say(text: string): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Speech = require('expo-speech') as {
      speak(text: string, options?: { rate?: number; pitch?: number }): void;
      stop(): void;
    };
    Speech.stop();
    Speech.speak(text, { rate: 0.98 });
  } catch {
    // No TTS in this build. The screen shows the text, which is the fallback.
  }
}

export async function hush(): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Speech = require('expo-speech') as { stop(): void };
    Speech.stop();
  } catch { /* nothing to stop */ }
}

/** A yes, in the ways people say it. Anything else is not a yes. */
export function isAffirmative(text: string): boolean {
  return /^(yes|yeah|yep|yup|correct|that's right|thats right|right|ok|okay|go ahead|do it|please do|confirm|sure)\b/i
    .test(text.trim());
}

export function isNegative(text: string): boolean {
  return /^(no|nope|cancel|stop|don't|dont|wait|never mind|nevermind|not right|wrong)\b/i.test(text.trim());
}
