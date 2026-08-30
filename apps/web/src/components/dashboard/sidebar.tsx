'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { DASHBOARD_SECTIONS, SECTION_GROUPS, can, type MemberRole, type DashboardSection } from '@gbp/core';
import { Icon } from '@/components/ui/icon';

export type Badges = Partial<Record<NonNullable<DashboardSection['badgeKey']>, number>>;

/**
 * The dashboard's navigation, built from the shared section registry so it can
 * never fall out of step with the mobile tab bar or the docs. Sections the
 * viewer's role does not permit are not rendered at all.
 */
export function Sidebar({ locationId, role, badges }: { locationId: string; role: MemberRole; badges: Badges }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const base = `/dashboard/${locationId}`;

  const content = (
    <nav className="space-y-6" aria-label="Dashboard sections">
      {SECTION_GROUPS.map((group) => {
        const items = DASHBOARD_SECTIONS.filter((s) => s.group === group.id && can(role, s.capability));
        if (items.length === 0) return null;
        return (
          <div key={group.id}>
            <h2 className="muted mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wide">{group.label}</h2>
            <ul className="space-y-0.5">
              {items.map((s) => {
                const href = s.id ? `${base}/${s.id}` : base;
                const active = s.id ? pathname.startsWith(href) : pathname === base;
                const badge = s.badgeKey ? badges[s.badgeKey] : undefined;
                return (
                  <li key={s.id || 'home'}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent-ink)]'
                          : 'text-[var(--color-ink-2)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      <Icon name={s.icon} size={17} />
                      <span className="flex-1 truncate">{s.label}</span>
                      {badge ? (
                        <span className="min-w-5 rounded-full bg-[var(--color-accent)] px-1.5 py-0.5 text-center text-[11px] font-bold text-white">
                          {badge > 99 ? '99+' : badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-sm lg:hidden"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="list" size={16} /> Sections
      </button>

      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-20 pb-8">{content}</div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-[var(--color-surface)] p-4 shadow-[var(--shadow-pop)]">
            {content}
          </div>
        </div>
      ) : null}
    </>
  );
}
