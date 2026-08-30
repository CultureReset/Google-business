'use client';
import { insights } from '@gbp/core';
import type { Enums } from '@gbp/core';
import { getBrowserClient } from '@/lib/supabase/client';
import { Icon, type AnyIcon } from '@/components/ui/icon';

interface Action {
  key: Enums<'interaction_kind'>;
  icon: AnyIcon;
  label: string;
  href: string;
  external?: boolean;
  primary?: boolean;
}

/**
 * Directions / Call / Website / Book / Message / Save / Share.
 * Each click is recorded through track_interaction(), which is what fills the
 * Actions chart on the merchant's Performance screen.
 */
export function ActionRow({
  locationId,
  phone,
  website,
  appointmentUrl,
  latitude,
  longitude,
  address,
  canMessage,
}: {
  locationId: string;
  phone: string | null;
  website: string | null;
  appointmentUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string;
  canMessage: boolean;
}) {
  const actions: Action[] = [];

  if (latitude != null && longitude != null) {
    actions.push({
      key: 'click_directions',
      icon: 'directions',
      label: 'Directions',
      href: `https://www.openstreetmap.org/directions?to=${latitude}%2C${longitude}`,
      external: true,
      primary: true,
    });
  }
  if (appointmentUrl) {
    actions.push({ key: 'click_booking', icon: 'calendar', label: 'Book', href: appointmentUrl, external: true, primary: true });
  }
  if (phone) actions.push({ key: 'click_call', icon: 'phone', label: 'Call', href: `tel:${phone}` });
  if (website) actions.push({ key: 'click_website', icon: 'globe', label: 'Website', href: website, external: true });
  if (canMessage) actions.push({ key: 'click_message', icon: 'chat', label: 'Message', href: `#message` });

  async function record(kind: Enums<'interaction_kind'>) {
    await insights.track(getBrowserClient(), locationId, kind, { surface: 'profile' });
  }

  return (
    <div className="scroll-x -mx-1 mt-4">
      <div className="flex min-w-max gap-2 px-1">
        {actions.map((a) => (
          <a
            key={a.label}
            href={a.href}
            {...(a.external ? { target: '_blank', rel: 'noreferrer' } : {})}
            onClick={() => void record(a.key)}
            className={`btn ${a.primary ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Icon name={a.icon} size={16} />
            {a.label}
          </a>
        ))}
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            void record('share');
            const url = window.location.href;
            if (navigator.share) void navigator.share({ url, title: address });
            else void navigator.clipboard?.writeText(url);
          }}
        >
          <Icon name="share" size={16} />
          Share
        </button>
      </div>
    </div>
  );
}
