/**
 * Turning what somebody said into something we can do.
 *
 * This runs on the phone, offline, with no model behind it. That is deliberate.
 * A shop owner standing at the till saying "we shut at three on Christmas Eve"
 * should not be waiting on a round trip, and the set of things they can ask for
 * is small and known — it is our own field map. A language model belongs later,
 * for the phrasing this cannot handle, not in the path of every instruction.
 *
 * The output is never an action. It is a *proposal*: what we think they meant,
 * what is still missing, and the sentence to read back before doing anything.
 * The confirmation level comes from the intent catalogue, and the caller obeys
 * it. Nothing here writes.
 */

import { INTENTS, type Intent } from './intents.js';
import { DAYS, type DayOfWeek } from '../hours.js';

// ---------------------------------------------------------------------------
// What each intent sounds like. Kept beside the matcher rather than in the
// catalogue: the catalogue describes what the product does, this is the messy
// business of recognising English.
// ---------------------------------------------------------------------------
const TRIGGERS: Record<string, RegExp[]> = {
  'set-special-hours': [
    /\b(christmas|new year|easter|thanksgiving|bank holiday|holiday|boxing day)\b/,
    /\b(on|this|next) (the )?\w+day\b.*\b(clos|shut|open)/,
    /\bjust (for|on)\b.*\b(clos|shut|open)/,
  ],
  'set-hours': [
    /\b(open|opening|close|closing|clos|shut)\w*\b.*\b(at|from|till|until|to)\b/,
    /\bhours?\b/,
    /\bwe('re| are)? (open|closed)\b/,
  ],
  'set-phone': [/\b(phone|number|telephone|mobile|call us)\b/],
  'set-website': [/\b(website|site|url|web address|domain)\b/],
  'set-description': [/\b(description|about us|what it says about us|blurb|bio)\b/],
  'set-address': [/\b(address|moved|moving|relocat|new premises|new shop)\b/],
  'set-name': [/\b(name|renam|called|calling (it|us|ourselves))\b/],
  'set-categories': [/\b(categor|we are a|we're a|type of business)\b/],
  'set-attributes': [/\b(wheelchair|step[- ]free|accessib|parking|wi-?fi|contactless|card|cash|delivery|takeaway|outdoor|dog|vegan|halal|kosher|toilet|restroom)\b/],
  'close-permanently': [/\b(closed down|closing down|shut (down|for good)|permanently clos|going out of business|we've closed)\b/],
  'close-temporarily': [/\b(refurb|renovat|temporarily clos|closed until|shut until|closed for now|back on)\b/],
  'reply-to-review': [/\b(reply|respond|answer).{0,20}\breview\b/, /\b(thank|apolog).{0,30}\b(review|star|her|him|them)\b/],
  'answer-question': [/\b(answer|reply).{0,20}\bquestion\b/, /\btell them\b/],
  'reply-to-message': [/\b(reply|respond|message back|text them|send them)\b/],
  'publish-post': [/\b(post|announce|put up|advertis|special|offer|promotion)\b/],
  'add-photo': [/\b(photo|picture|image|snap|cover photo)\b/],
  'confirm-booking': [/\b(booking|appointment|confirm the|turn down|decline the)\b/],
  'update-services': [/\b(services?|treatments?|we (?:now )?offer|price of)\b/],
  'update-products': [/\b(product|stock|item)\b/],
  'update-menu': [/\b(menu|dish|special of the day|soup|starter|main course)\b/],
  'invite-person': [/\b(give .{1,20} access|invite|let .{1,20} (manage|help)|add .{1,20} (to the|as a))\b/],
  'start-verification': [/\b(verif|postcard|prove we|confirm we're real)\b/],
  'how-are-we-doing': [/\b(how (did|are) we|how many people|are calls up|performance|views|impressions|how's business)\b/],
  'what-needs-me': [/\b(what needs|anything waiting|what's outstanding|to.?do|what should i do)\b/],
};

/** Words that never help decide what somebody meant. */
const STOP = new Set([
  'the', 'a', 'an', 'to', 'of', 'and', 'or', 'we', 'our', 'us', 'is', 'are', 'be',
  'it', 'that', 'this', 'please', 'can', 'you', 'i', 'want', 'need', 'would', 'like',
  'now', 'just', 'so', 'um', 'uh', 'okay', 'ok', 'right',
]);

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9:' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Slots
// ---------------------------------------------------------------------------

const WORD_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fifty: 50,
};

/** One time expression, parsed. `prefer` settles a bare hour with no am/pm. */
function parseToken(token: string, prefer: 'open' | 'close' | 'none'): number | null {
  const s = normalise(token);

  if (/\bnoon\b|\bmidday\b/.test(s)) return 12 * 60;
  if (/\bmidnight\b/.test(s)) return 0;

  let hour: number | null = null;
  let minute = 0;
  let meridiem: 'am' | 'pm' | null = null;

  const digital = s.match(/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/);
  const bare = s.match(/\b(\d{1,2})\s*(am|pm)\b/);
  const half = s.match(/\bhalf (?:past )?(\w+)\b/);
  const quarter = s.match(/\b(quarter past|quarter to) (\w+)\b/);
  const words = s.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(o'?clock|thirty|fifteen|forty five)?\b/);
  const digits = s.match(/\b(\d{1,2})\b/);

  if (digital) {
    hour = Number(digital[1]);
    minute = Number(digital[2]);
    meridiem = (digital[3] as 'am' | 'pm') ?? null;
  } else if (bare) {
    hour = Number(bare[1]);
    meridiem = bare[2] as 'am' | 'pm';
  } else if (half && WORD_NUMBERS[half[1]!] !== undefined) {
    hour = WORD_NUMBERS[half[1]!]!;
    minute = 30;
  } else if (quarter && WORD_NUMBERS[quarter[2]!] !== undefined) {
    hour = WORD_NUMBERS[quarter[2]!]!;
    if (quarter[1] === 'quarter past') minute = 15;
    else { minute = 45; hour = (hour + 11) % 12 || 12; }
  } else if (words) {
    hour = WORD_NUMBERS[words[1]!]!;
    if (words[2] === 'thirty') minute = 30;
    else if (words[2] === 'fifteen') minute = 15;
    else if (words[2] === 'forty five') minute = 45;
  } else if (digits) {
    hour = Number(digits[1]);
  }

  if (hour === null || hour > 24 || minute > 59) return null;

  if (!meridiem) {
    if (/\bmorning\b/.test(s)) meridiem = 'am';
    else if (/\b(afternoon|evening)\b|\bat night\b|\btonight\b/.test(s)) meridiem = 'pm';
  }

  if (meridiem === 'pm' && hour < 12) hour += 12;
  else if (meridiem === 'am' && hour === 12) hour = 0;
  else if (!meridiem && prefer === 'close' && hour >= 1 && hour <= 11) {
    // Nobody closes at five in the morning. A bare closing hour is the evening.
    hour += 12;
  }

  return (hour % 24) * 60 + minute;
}

/** Every time expression in a sentence, in the order it was said. */
const TIME_PATTERN = new RegExp(
  [
    String.raw`\b\d{1,2}[:.]\d{2}\s*(?:am|pm)?`,
    String.raw`\b\d{1,2}\s*(?:am|pm)`,
    String.raw`\bhalf (?:past )?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`,
    String.raw`\bquarter (?:past|to) (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`,
    String.raw`\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: o'?clock| thirty| fifteen| forty five)?`,
    String.raw`\bnoon\b|\bmidday\b|\bmidnight\b`,
    String.raw`\b\d{1,2}\b`,
  ].join('|'),
  'g',
);

export interface SpokenTime { minutes: number; index: number; role: 'open' | 'close' | 'none' }

/**
 * Every time in a sentence, each read with the verb that governs it, so
 * "open at seven and close at five" comes back as two times that know which
 * end of the day they belong to.
 */
export function extractTimes(text: string): SpokenTime[] {
  const s = normalise(text);
  const out: SpokenTime[] = [];
  TIME_PATTERN.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = TIME_PATTERN.exec(s)) !== null) {
    const before = s.slice(Math.max(0, m.index - 32), m.index);
    // Read forward far enough to pick up "pm" and "in the evening".
    const after = s.slice(m.index, Math.min(s.length, m.index + m[0].length + 22));

    // "close at", "shut by", "open from" — a filler word or two may sit between
    // the verb and the time it governs.
    const FILLER = String.raw`(?:\s+(?:at|by|from|on|it|we|us|and|the|now|until|till))*\s*$`;
    let role: 'open' | 'close' | 'none' = 'none';
    if (new RegExp(String.raw`\b(?:clos\w*|shut\w*|till|until|to)\b` + FILLER).test(before)) role = 'close';
    else if (new RegExp(String.raw`\b(?:open\w*|from|start\w*)\b` + FILLER).test(before)) role = 'open';

    const parsed = parseToken(after, role);
    if (parsed !== null) out.push({ minutes: parsed, index: m.index, role });
    TIME_PATTERN.lastIndex = m.index + m[0].length;
  }
  return out;
}

/**
 * The first time in a phrase. `prefer` settles a bare hour: a shop opening at
 * "seven" means the morning, closing at "seven" means the evening.
 */
export function parseTime(text: string, prefer: 'open' | 'close' | 'none' = 'none'): number | null {
  const found = extractTimes(text);
  if (found.length === 0) return null;
  const first = found[0]!;
  if (first.role !== 'none' || prefer === 'none') return first.minutes;
  return parseToken(normalise(text), prefer) ?? first.minutes;
}

/** "weekdays", "Mondays", "Saturday and Sunday", "every day". */
export function parseDays(text: string): DayOfWeek[] {
  const s = normalise(text);
  if (/\bevery ?day\b|\ball week\b|\bseven days\b/.test(s)) return [...DAYS];
  if (/\bweekdays?\b|\bmonday to friday\b|\bweek days\b/.test(s)) return DAYS.slice(0, 5) as DayOfWeek[];
  if (/\bweekends?\b/.test(s)) return ['saturday', 'sunday'];

  const found = DAYS.filter((d) => new RegExp(`\\b${d}s?\\b`).test(s));

  // "Monday to Thursday"
  const range = s.match(/\b(\w+day) (to|through|until|till) (\w+day)\b/);
  if (range) {
    const from = DAYS.indexOf(range[1] as DayOfWeek);
    const to = DAYS.indexOf(range[3] as DayOfWeek);
    if (from >= 0 && to >= 0) {
      const out: DayOfWeek[] = [];
      for (let i = from; ; i = (i + 1) % 7) {
        out.push(DAYS[i]!);
        if (i === to) break;
        if (out.length > 7) break;
      }
      return out;
    }
  }
  return found;
}

/** Digits, kept in the order they were said. Spoken numbers count too. */
export function parsePhone(text: string): string | null {
  const s = normalise(text);
  const spoken = s.replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine|double)\b/g, (w) => {
    if (w === 'oh') return '0';
    if (w === 'double') return 'double';
    return String(WORD_NUMBERS[w] ?? w);
  });
  // "double four" -> "44"
  const expanded = spoken.replace(/\bdouble (\d)/g, '$1$1');
  const digits = expanded.replace(/[^0-9+]/g, '');
  if (digits.replace(/\D/g, '').length < 7) return null;
  return digits;
}

export function parseUrl(text: string): string | null {
  const s = text.toLowerCase().replace(/\s+dot\s+/g, '.').replace(/\s+slash\s+/g, '/').replace(/\s+/g, '');
  const m = s.match(/((https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?)/);
  if (!m) return null;
  const url = m[1]!;
  return url.startsWith('http') ? url : `https://${url}`;
}

/**
 * A date, only where it can be pinned down without guessing. Relative words are
 * resolved against `today` so the caller can pass the shop's own date rather
 * than the server's.
 */
export function parseDate(text: string, today: Date): string | null {
  const s = normalise(text);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const shift = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return iso(d);
  };

  if (/\btoday\b/.test(s)) return shift(0);
  if (/\btomorrow\b/.test(s)) return shift(1);

  const explicit = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (explicit) return explicit[0];

  const holidays: Record<string, [number, number]> = {
    'christmas eve': [12, 24], 'christmas day': [12, 25], christmas: [12, 25],
    'boxing day': [12, 26], "new year's eve": [12, 31], 'new years eve': [12, 31],
    "new year's day": [1, 1], 'new years day': [1, 1],
  };
  for (const [name, [month, day]] of Object.entries(holidays)) {
    if (s.includes(name)) {
      const year = month < today.getMonth() + 1 ? today.getFullYear() + 1 : today.getFullYear();
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // "on Monday" / "next Friday" — the next one of that weekday.
  const weekday = s.match(/\b(next |this |on )?(\w+day)\b/);
  if (weekday) {
    const index = DAYS.indexOf(weekday[2] as DayOfWeek);
    if (index >= 0) {
      // Date.getDay() is Sunday-first; DAYS is Monday-first.
      const todayIndex = (today.getDay() + 6) % 7;
      let ahead = (index - todayIndex + 7) % 7;
      if (ahead === 0) ahead = 7;
      if (weekday[1]?.trim() === 'next' && ahead < 7) ahead += 7;
      return shift(ahead);
    }
  }
  return null;
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const meridiem = h < 12 ? 'am' : 'pm';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour12}${meridiem}` : `${hour12}:${String(m).padStart(2, '0')}${meridiem}`;
}

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

export interface Resolution {
  /** What we think they meant. Null when nothing matched well enough. */
  intent: Intent | null;
  /** 0–1. Below 0.35 the caller should ask rather than guess. */
  confidence: number;
  /** What we pulled out of the sentence. */
  slots: Record<string, unknown>;
  /** What still has to be asked before anything can be done. */
  missing: string[];
  /** The exact sentence to say back. Null when there is nothing to confirm. */
  readBack: string | null;
  /** Other intents that nearly matched, best first. For "did you mean". */
  alternatives: string[];
  /** The utterance, normalised. Kept for logging and for a model to pick up. */
  text: string;
}

export interface ResolveContext {
  /** The shop's own date, so "tomorrow" means their tomorrow. */
  today?: Date;
  /** The business name, for read-backs that mention it. */
  businessName?: string;
}

function score(text: string, i: Intent): number {
  let best = 0;

  for (const pattern of TRIGGERS[i.id] ?? []) {
    if (pattern.test(text)) best = Math.max(best, 0.75);
  }

  // Overlap with the example phrasings, as a weaker signal.
  const said = new Set(text.split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
  for (const utterance of i.utterances) {
    const example = new Set(normalise(utterance).split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
    if (example.size === 0) continue;
    let shared = 0;
    for (const w of example) if (said.has(w)) shared++;
    best = Math.max(best, (shared / example.size) * 0.7);
  }
  return best;
}

export function resolve(utterance: string, ctx: ResolveContext = {}): Resolution {
  const text = normalise(utterance);
  const today = ctx.today ?? new Date();

  const ranked = INTENTS
    .map((i) => ({ intent: i, s: score(text, i) }))
    .sort((a, b) => b.s - a.s);

  // "we shut at three on Christmas Eve" reads as an hours change and as a
  // holiday, and both are true. A named date settles it: a change pinned to one
  // day is a special hour, never a permanent one. Getting this the wrong way
  // round would quietly rewrite the whole week.
  if (ranked[0]?.intent.id === 'set-hours' && parseDate(text, today) !== null) {
    const special = ranked.findIndex((r) => r.intent.id === 'set-special-hours');
    if (special > 0 && ranked[special]!.s >= 0.35) {
      const [moved] = ranked.splice(special, 1);
      ranked.unshift(moved!);
    }
  }

  const top = ranked[0];
  if (!top || top.s < 0.35) {
    return {
      intent: null, confidence: top?.s ?? 0, slots: {}, missing: ['what you would like to change'],
      readBack: null, alternatives: ranked.slice(0, 3).filter((r) => r.s > 0.15).map((r) => r.intent.id), text,
    };
  }

  const slots: Record<string, unknown> = {};
  const missing: string[] = [];
  let readBack: string | null = null;
  const name = ctx.businessName ?? 'the business';

  switch (top.intent.id) {
    case 'set-hours': {
      const days = parseDays(text);
      const closed = /\b(closed|shut)\b/.test(text) && !/\b(at|till|until)\b/.test(text);
      const { open, close } = readRange(text, closed);

      if (days.length === 0) missing.push('which days');
      if (!closed && open === null) missing.push('what time you open');
      if (!closed && close === null) missing.push('what time you close');

      slots['days'] = days;
      slots['closed'] = closed;
      slots['open'] = open;
      slots['close'] = close;

      if (missing.length === 0) {
        readBack = closed
          ? `${listDays(days)}: closed. Shall I set that?`
          : `${listDays(days)}: ${formatMinutes(open!)} to ${formatMinutes(close!)}. Shall I set that?`;
      }
      break;
    }

    case 'set-special-hours': {
      const date = parseDate(text, today);
      const closed = /\b(closed|shut)\b/.test(text) && !/\b(at|till|until)\b/.test(text);
      const { open, close } = readRange(text, closed);

      if (!date) missing.push('which date');
      if (!closed && close === null) missing.push('what time');

      slots['date'] = date;
      slots['closed'] = closed;
      slots['open'] = open;
      slots['close'] = close;

      if (missing.length === 0) {
        readBack = closed
          ? `On ${date}, closed all day. Shall I set that?`
          : open !== null
            ? `On ${date}, ${formatMinutes(open)} to ${formatMinutes(close!)}. Shall I set that?`
            : `On ${date}, closing at ${formatMinutes(close!)}. Shall I set that?`;
      }
      break;
    }

    case 'set-phone': {
      const phone = parsePhone(text);
      if (!phone) missing.push('the number');
      slots['phone'] = phone;
      if (phone) readBack = `New phone number, ${phone.split('').join(' ')}. Is that right?`;
      break;
    }

    case 'set-website': {
      const url = parseUrl(utterance);
      if (!url) missing.push('the address');
      slots['url'] = url;
      if (url) readBack = `Website set to ${url}. Is that right?`;
      break;
    }

    case 'close-temporarily': {
      const until = parseDate(text, today);
      slots['until'] = until;
      if (!until) missing.push('when you expect to reopen');
      readBack = until
        ? `Mark ${name} temporarily closed until ${until}? Customers will see this straight away.`
        : null;
      break;
    }

    case 'close-permanently': {
      readBack = `Mark ${name} permanently closed? This takes it off the map, and on Google it is very hard to undo. Say "yes, permanently closed" to go ahead.`;
      break;
    }

    case 'set-name': {
      const said = afterPhrase(utterance, [/name (?:is |to )/i, /called /i, /renam\w* (?:it |us )?(?:to )?/i]);
      slots['name'] = said;
      if (!said) missing.push('the new name');
      readBack = said
        ? `Change the name to "${said}"? Google reviews name changes, so it may take a few days to show.`
        : null;
      break;
    }

    case 'set-description': {
      const said = afterPhrase(utterance, [/description (?:to )?/i, /says about us /i, /add that /i]);
      slots['description'] = said;
      if (!said) missing.push('what it should say');
      readBack = said ? `Description: "${said}". Shall I save that?` : null;
      break;
    }

    case 'reply-to-review':
    case 'answer-question':
    case 'reply-to-message': {
      const said = afterPhrase(utterance, [/say(?:ing)? /i, /tell them /i, /reply(?:ing)? with /i, /respond(?:ing)? with /i]);
      slots['body'] = said;
      if (!said) missing.push('what you would like to say');
      readBack = said ? `"${said}" — shall I send that?` : null;
      break;
    }

    case 'set-attributes': {
      const on = !/\b(not|no longer|stopped|don't|do not|any more|anymore)\b/.test(text);
      slots['enable'] = on;
      slots['phrase'] = text;
      readBack = null; // cheap and easy to undo; the catalogue says no confirmation
      break;
    }

    case 'how-are-we-doing':
    case 'what-needs-me':
      break;

    default:
      // Matched, but the details still have to be collected on screen.
      missing.push('the details');
      break;
  }

  return {
    intent: top.intent,
    confidence: Math.min(1, top.s + (missing.length === 0 ? 0.15 : 0)),
    slots,
    missing,
    readBack,
    alternatives: ranked.slice(1, 4).filter((r) => r.s > 0.3).map((r) => r.intent.id),
    text,
  };
}

/**
 * The opening and closing time in a sentence. Two times said in order are an
 * open and a close; one time is whichever end its own verb names, and a lone
 * time with no verb is treated as the closing one, because "we shut at three"
 * is far commoner than announcing only an opening.
 */
function readRange(text: string, closed: boolean): { open: number | null; close: number | null } {
  if (closed) return { open: null, close: null };
  const times = extractTimes(text);
  if (times.length === 0) return { open: null, close: null };

  if (times.length >= 2) {
    const first = times[0]!;
    const second = times[1]!;
    // Honour the verbs when they disagree with the order.
    if (first.role === 'close' && second.role === 'open') {
      return { open: second.minutes, close: first.minutes };
    }
    return { open: first.minutes, close: second.minutes };
  }

  const only = times[0]!;
  return only.role === 'open'
    ? { open: only.minutes, close: null }
    : { open: null, close: only.minutes };
}

/**
 * Whatever came after a lead-in phrase, with its original casing kept.
 *
 * The LAST lead-in wins. "reply to that review saying thank you" contains two —
 * "reply" and "saying" — and the words they want posted follow the second.
 */
function afterPhrase(text: string, leads: RegExp[]): string | null {
  let best: { index: number; length: number } | null = null;
  for (const lead of leads) {
    const m = text.match(lead);
    if (!m || m.index === undefined) continue;
    if (!best || m.index > best.index) best = { index: m.index, length: m[0].length };
  }
  if (!best) return null;
  const rest = text.slice(best.index + best.length).trim().replace(/[.,]$/, '');
  return rest.length > 0 ? rest : null;
}

export function listDays(days: DayOfWeek[]): string {
  const title = (d: string) => d[0]!.toUpperCase() + d.slice(1);
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && days.every((d) => DAYS.indexOf(d) < 5)) return 'Weekdays';
  if (days.length === 2 && days.includes('saturday') && days.includes('sunday')) return 'Weekends';
  if (days.length === 1) return title(days[0]!);
  return days.slice(0, -1).map(title).join(', ') + ' and ' + title(days[days.length - 1]!);
}

// ---------------------------------------------------------------------------
// When the matcher is not enough
//
// The rules above cover what a shop owner says most days, offline and for free.
// They will not cover everything: "sort out the Christmas week for me", or a
// sentence with three changes in it. Those should reach a model — but as the
// fallback, never the front door, because a round trip on every instruction is
// slower, costs money, and fails when the shop's wifi does.
//
// The contract is deliberately narrow. A model may return the same Resolution
// the matcher would have, and nothing more. It does not get to invent an intent
// that is not in the catalogue, and it does not get to skip confirmation: the
// caller re-reads the level from the catalogue either way.
// ---------------------------------------------------------------------------

export interface ModelResolver {
  (utterance: string, ctx: ResolveContext): Promise<{
    intentId: string;
    slots: Record<string, unknown>;
    missing?: string[];
    readBack?: string | null;
  } | null>;
}

/** Below this, the matcher is guessing and it is worth asking someone smarter. */
export const FALLBACK_THRESHOLD = 0.55;

export function needsFallback(r: Resolution): boolean {
  return r.intent === null || r.confidence < FALLBACK_THRESHOLD || r.missing.length > 0;
}

/**
 * Resolve, and only call the model when the rules did not get there. Anything
 * the model returns is validated against the catalogue before it is trusted: an
 * unknown intent id is dropped, and the confirmation level always comes from
 * our own definition, never from the model.
 */
export async function resolveWithFallback(
  utterance: string,
  ctx: ResolveContext = {},
  model?: ModelResolver,
): Promise<Resolution> {
  const direct = resolve(utterance, ctx);
  if (!model || !needsFallback(direct)) return direct;

  let guess: Awaited<ReturnType<ModelResolver>> = null;
  try {
    guess = await model(utterance, ctx);
  } catch {
    // A model that is down must not take the whole feature with it.
    return direct;
  }
  if (!guess) return direct;

  const known = INTENTS.find((i) => i.id === guess.intentId);
  if (!known) return direct;

  const missing = guess.missing ?? [];
  return {
    intent: known,
    // Never fully confident in a guess: it still has to be confirmed.
    confidence: missing.length === 0 ? 0.8 : 0.5,
    slots: guess.slots ?? {},
    missing,
    readBack: missing.length === 0 ? (guess.readBack ?? null) : null,
    alternatives: direct.intent ? [direct.intent.id] : [],
    text: direct.text,
  };
}
