import type { Enums, Tables } from './db/database.types.js';

export type DayOfWeek = Enums<'day_of_week'>;
export type HoursKind = Enums<'hours_kind'>;
export type BusinessHour = Tables<'business_hours'>;
export type SpecialHour = Tables<'special_hours'>;

export const DAYS: DayOfWeek[] = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
];

export const DAY_LABEL: Record<DayOfWeek, string> = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday',
  friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday',
};

export const DAY_SHORT: Record<DayOfWeek, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu',
  friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
};

export const HOURS_KIND_LABEL: Record<HoursKind, string> = {
  regular: 'Main hours',
  drive_through: 'Drive-through',
  happy_hour: 'Happy hour',
  delivery: 'Delivery',
  takeout: 'Takeout',
  kitchen: 'Kitchen',
  breakfast: 'Breakfast',
  brunch: 'Brunch',
  lunch: 'Lunch',
  dinner: 'Dinner',
  pickup: 'Pickup',
  senior_hours: 'Senior hours',
  online_service: 'Online service',
};

/** 'HH:MM:SS' or 'HH:MM' -> minutes since midnight. */
export function toMinutes(time: string): number {
  const parts = time.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return h * 60 + m;
}

/** 'HH:MM:SS' -> '6:30 AM' (or 24-hour, per locale preference). */
export function formatTime(time: string, use24Hour = false): string {
  const mins = toMinutes(time);
  const h24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const mm = String(m).padStart(2, '0');
  if (use24Hour) return `${String(h24).padStart(2, '0')}:${mm}`;
  const suffix = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${mm} ${suffix}`;
}

/** The wall-clock day and minute-of-day at a location, honouring its timezone. */
export function localParts(at: Date, timezone: string): { day: DayOfWeek; minutes: number; date: string } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const parts = Object.fromEntries(fmt.formatToParts(at).map((p) => [p.type, p.value]));
  const weekday = String(parts.weekday ?? 'Monday').toLowerCase() as DayOfWeek;
  // Intl renders midnight as "24" in some engines; normalise it.
  const hour = Number(parts.hour) % 24;
  const minutes = hour * 60 + Number(parts.minute);
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { day: weekday, minutes, date };
}

function previousDay(day: DayOfWeek): DayOfWeek {
  const i = DAYS.indexOf(day);
  return DAYS[(i + DAYS.length - 1) % DAYS.length]!;
}

export interface OpenState {
  isOpen: boolean;
  /** 'Open now', 'Closes at 7 PM', 'Opens 6:30 AM Monday', 'Closed today' */
  label: string;
  /** true when it closes within the next hour -- the UI shows this in amber. */
  closingSoon: boolean;
  /** true when the state came from a holiday override. */
  isSpecial: boolean;
  specialLabel?: string | undefined;
}

/**
 * Client-side mirror of public.is_open_at(). Same rules: special hours win
 * outright, overnight periods spill into the following day, and a day with no
 * rows is closed.
 */
export function getOpenState(
  hours: BusinessHour[],
  specials: SpecialHour[],
  timezone: string,
  at: Date = new Date(),
  kind: HoursKind = 'regular',
): OpenState {
  const { day, minutes, date } = localParts(at, timezone);

  const special = specials.find((s) => s.kind === kind && s.date === date);
  if (special) {
    const label = special.label ?? undefined;
    if (special.is_closed) {
      return { isOpen: false, label: label ? `Closed for ${label}` : 'Closed today', closingSoon: false, isSpecial: true, specialLabel: label };
    }
    if (special.is_24_hours) {
      return { isOpen: true, label: 'Open 24 hours', closingSoon: false, isSpecial: true, specialLabel: label };
    }
    if (special.open_time && special.close_time) {
      const open = toMinutes(special.open_time);
      const close = toMinutes(special.close_time);
      const isOpen = minutes >= open && (special.closes_next_day || minutes < close);
      return {
        isOpen,
        label: isOpen ? `Closes ${formatTime(special.close_time)}` : `Opens ${formatTime(special.open_time)}`,
        closingSoon: isOpen && close - minutes <= 60,
        isSpecial: true,
        specialLabel: label,
      };
    }
  }

  const today = hours.filter((h) => h.kind === kind && h.day === day);
  for (const h of today) {
    if (h.is_24_hours) {
      return { isOpen: true, label: 'Open 24 hours', closingSoon: false, isSpecial: false };
    }
    const open = toMinutes(h.open_time);
    const close = toMinutes(h.close_time);
    if (minutes >= open && (h.closes_next_day || minutes < close)) {
      const untilClose = h.closes_next_day ? close + 24 * 60 - minutes : close - minutes;
      return {
        isOpen: true,
        label: `Closes ${formatTime(h.close_time)}`,
        closingSoon: untilClose <= 60,
        isSpecial: false,
      };
    }
  }

  // Yesterday's overnight period may still be running.
  const yesterday = hours.filter((h) => h.kind === kind && h.day === previousDay(day) && h.closes_next_day);
  for (const h of yesterday) {
    if (minutes < toMinutes(h.close_time)) {
      return {
        isOpen: true,
        label: `Closes ${formatTime(h.close_time)}`,
        closingSoon: toMinutes(h.close_time) - minutes <= 60,
        isSpecial: false,
      };
    }
  }

  // Closed: find the next opening within the coming week.
  const startIndex = DAYS.indexOf(day);
  for (let offset = 0; offset < 8; offset++) {
    const candidate = DAYS[(startIndex + offset) % DAYS.length]!;
    const periods = hours
      .filter((h) => h.kind === kind && h.day === candidate)
      .filter((h) => offset > 0 || toMinutes(h.open_time) > minutes)
      .sort((a, b) => toMinutes(a.open_time) - toMinutes(b.open_time));
    const next = periods[0];
    if (next) {
      const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : DAY_LABEL[candidate];
      return {
        isOpen: false,
        label: `Opens ${formatTime(next.open_time)} ${when}`,
        closingSoon: false,
        isSpecial: false,
      };
    }
  }

  return { isOpen: false, label: 'Hours not set', closingSoon: false, isSpecial: false };
}

/**
 * Renders one open period. When both ends share a meridiem the first one is
 * dropped, so a shift reads '1 – 5 PM' rather than '1 PM – 5 PM'.
 */
export function formatPeriod(open: string, close: string, use24Hour = false): string {
  const openText = formatTime(open, use24Hour);
  const closeText = formatTime(close, use24Hour);
  if (!use24Hour) {
    const openMeridiem = openText.slice(-2);
    const closeMeridiem = closeText.slice(-2);
    if (openMeridiem === closeMeridiem) {
      return `${openText.slice(0, -3)} – ${closeText}`;
    }
  }
  return `${openText} – ${closeText}`;
}

/** One display row per day, the way the public profile lists hours. */
export interface DayRow {
  day: DayOfWeek;
  label: string;
  /** '6:30 AM – 7:00 PM', '9 AM – 12 PM, 1 – 5 PM', 'Closed', 'Open 24 hours' */
  text: string;
  isToday: boolean;
  isClosed: boolean;
}

export function weekRows(
  hours: BusinessHour[],
  timezone: string,
  at: Date = new Date(),
  kind: HoursKind = 'regular',
): DayRow[] {
  const { day: today } = localParts(at, timezone);
  return DAYS.map((day) => {
    const periods = hours
      .filter((h) => h.kind === kind && h.day === day)
      .sort((a, b) => toMinutes(a.open_time) - toMinutes(b.open_time));

    let text: string;
    if (periods.length === 0) {
      text = 'Closed';
    } else if (periods.some((p) => p.is_24_hours)) {
      text = 'Open 24 hours';
    } else {
      text = periods.map((p) => formatPeriod(p.open_time, p.close_time)).join(', ');
    }

    return { day, label: DAY_LABEL[day], text, isToday: day === today, isClosed: periods.length === 0 };
  });
}
