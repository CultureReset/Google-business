import Link from 'next/link';
import { DASHBOARD_SECTIONS, SECTION_GROUPS } from '@gbp/core';
import { Card } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const metadata = { title: 'For businesses' };

/** The pitch page behind "Add your business". */
export default function BusinessPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">Run your business profile</h1>
      <p className="muted mt-3 max-w-xl text-base">
        Claim your listing and get one place to manage how you appear: hours, photos, reviews,
        messages, products, bookings — and the numbers behind all of it.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/signup" className="btn btn-primary btn-lg">Add your business</Link>
        <Link href="/signin" className="btn btn-secondary btn-lg">Sign in</Link>
      </div>

      <h2 className="section-title mt-14">What is in the dashboard</h2>
      <div className="mt-4 space-y-8">
        {SECTION_GROUPS.map((group) => {
          const items = DASHBOARD_SECTIONS.filter((s) => s.group === group.id);
          if (items.length === 0) return null;
          return (
            <section key={group.id}>
              <h3 className="muted mb-3 text-xs font-bold uppercase tracking-wide">{group.label}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((s) => (
                  <Card key={s.id || 'home'} className="flex gap-3 p-4">
                    <span className="mt-0.5 shrink-0 text-[var(--color-accent)]">
                      <Icon name={s.icon} size={18} />
                    </span>
                    <div>
                      <p className="font-semibold">{s.label}</p>
                      <p className="muted mt-0.5 text-sm">{s.blurb}</p>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
