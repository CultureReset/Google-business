/** Presentation helpers shared by the web app, the dashboard and the mobile app. */

export function formatPrice(
  cents: number | null | undefined,
  currency = 'USD',
  locale = 'en-US',
): string {
  if (cents === null || cents === undefined) return '';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export type PriceType =
  | 'fixed' | 'from' | 'range' | 'hourly' | 'free' | 'no_price' | 'call';

/** '$22', 'From $40', '$24 – $36', 'Free', 'Call for pricing' */
export function formatPriceRange(
  type: PriceType,
  cents: number | null | undefined,
  maxCents: number | null | undefined,
  currency = 'USD',
): string {
  switch (type) {
    case 'free': return 'Free';
    case 'call': return 'Call for pricing';
    case 'no_price': return '';
    case 'from': return cents == null ? '' : `From ${formatPrice(cents, currency)}`;
    case 'hourly': return cents == null ? '' : `${formatPrice(cents, currency)}/hr`;
    case 'range':
      return cents == null || maxCents == null
        ? formatPrice(cents, currency)
        : `${formatPrice(cents, currency)} – ${formatPrice(maxCents, currency)}`;
    case 'fixed':
    default:
      return formatPrice(cents, currency);
  }
}

/** '4.7' -- always one decimal, the way a rating reads. */
export function formatRating(value: number | null | undefined): string {
  if (!value) return '—';
  return value.toFixed(1);
}

/** '1,284' / '12K' / '1.2M' for compact stat tiles. */
export function formatCount(n: number | null | undefined, compact = false): string {
  const v = n ?? 0;
  if (!compact) return new Intl.NumberFormat('en-US').format(v);
  if (v < 1000) return String(v);
  if (v < 1_000_000) return `${(v / 1000).toFixed(v < 10_000 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

/** '400 m away' / '2.4 km away' / '1.5 mi away' */
export function formatDistance(meters: number | null | undefined, unit: 'metric' | 'imperial' = 'imperial'): string {
  if (meters == null) return '';
  if (unit === 'imperial') {
    const feet = meters * 3.28084;
    if (feet < 1000) return `${Math.round(feet / 10) * 10} ft`;
    return `${(meters / 1609.34).toFixed(1)} mi`;
  }
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/** 'just now' / '4 min ago' / '3 days ago' / '12 Mar 2025' */
function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

export function timeAgo(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '';
  const then = new Date(iso);
  const seconds = Math.round((now.getTime() - then.getTime()) / 1000);
  if (Number.isNaN(seconds)) return '';
  if (seconds < 0) {
    // Future -- used for scheduled posts and upcoming bookings.
    const ahead = Math.abs(seconds);
    if (ahead < 3600) return `in ${Math.round(ahead / 60)} min`;
    if (ahead < 86400) return `in ${plural(Math.round(ahead / 3600), 'hour')}`;
    return `in ${plural(Math.round(ahead / 86400), 'day')}`;
  }
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${plural(Math.round(seconds / 3600), 'hour')} ago`;
  if (seconds < 86400 * 7) return `${plural(Math.round(seconds / 86400), 'day')} ago`;
  if (seconds < 86400 * 60) return `${plural(Math.round(seconds / (86400 * 7)), 'week')} ago`;
  return then.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDate(iso: string | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', opts ?? { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined, timezone?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

/** '+1 512-555-0142' -> '(512) 555-0142' for US numbers; passthrough otherwise. */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

/** 'northsidecoffee.test' -- what a link chip should read. */
export function prettyUrl(url: string | null | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export interface AddressParts {
  address_line1: string | null;
  address_line2?: string | null;
  locality: string | null;
  administrative_area: string | null;
  postal_code: string | null;
}

/** '1204 S Congress Ave, Austin, TX 78704' */
export function formatAddress(a: AddressParts, oneLine = true): string {
  const street = [a.address_line1, a.address_line2].filter(Boolean).join(', ');
  const city = [a.locality, [a.administrative_area, a.postal_code].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ');
  return oneLine ? [street, city].filter(Boolean).join(', ') : [street, city].filter(Boolean).join('\n');
}

/** Percentage change between two periods, for the Performance deltas. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function formatDelta(pct: number | null): string {
  if (pct === null) return 'new';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(0)}%`;
}
