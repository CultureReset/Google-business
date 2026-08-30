'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ROLE_LABEL, type MemberRole } from '@gbp/core';
import { Avatar, Chip } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { signOut } from '@/app/auth-actions';

export interface LocationOption {
  id: string;
  name: string;
  locality: string | null;
  administrative_area: string | null;
}

export function Topbar({
  locations, current, role, viewerName, viewerAvatar, publicSlug, unreadNotifications,
}: {
  locations: LocationOption[];
  current: LocationOption;
  role: MemberRole;
  viewerName: string;
  viewerAvatar: string | null;
  publicSlug: string;
  unreadNotifications: number;
}) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-surface)]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Link href="/dashboard" className="flex shrink-0 items-center gap-2 font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-accent)] text-sm text-white">B</span>
        </Link>

        {locations.length > 1 ? (
          <label className="min-w-0">
            <span className="sr-only">Choose a business</span>
            <select
              className="select h-9 max-w-56 py-0"
              value={current.id}
              onChange={(e) => router.push(`/dashboard/${e.target.value}`)}
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="truncate font-semibold">{current.name}</span>
        )}

        <Chip className="hidden sm:inline-flex">{ROLE_LABEL[role]}</Chip>

        <div className="ml-auto flex items-center gap-1">
          <Link href={`/place/${publicSlug}`} className="btn btn-ghost btn-sm hidden sm:inline-flex" target="_blank">
            <Icon name="external" size={15} /> View profile
          </Link>

          <Link href={`/dashboard/${current.id}/notifications`} className="btn btn-ghost btn-sm relative" aria-label="Notifications">
            <Icon name="bell" size={17} />
            {unreadNotifications > 0 ? (
              <span className="absolute right-1 top-1 min-w-4 rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-bold leading-4 text-white">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            ) : null}
          </Link>

          <div className="relative">
            <button type="button" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-haspopup="menu" className="ml-1 block rounded-full">
              <span className="sr-only">Account menu</span>
              <Avatar name={viewerName} url={viewerAvatar} size={32} />
            </button>
            {menu ? (
              <>
                <button type="button" aria-label="Close" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />
                <div role="menu" className="card absolute right-0 z-20 mt-2 w-56 p-1 shadow-[var(--shadow-pop)]">
                  <p className="px-3 py-2 text-sm font-semibold">{viewerName}</p>
                  <Link role="menuitem" href="/" className="block rounded-md px-3 py-2 text-sm hover:bg-[var(--color-surface-2)]">
                    Back to the public site
                  </Link>
                  <Link role="menuitem" href={`/dashboard/${current.id}/settings`} className="block rounded-md px-3 py-2 text-sm hover:bg-[var(--color-surface-2)]">
                    Settings
                  </Link>
                  <form action={signOut}>
                    <button role="menuitem" type="submit" className="w-full rounded-md px-3 py-2 text-left text-sm text-[var(--color-danger)] hover:bg-[var(--color-surface-2)]">
                      Sign out
                    </button>
                  </form>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
