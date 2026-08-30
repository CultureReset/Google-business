import Link from 'next/link';
import type { ReactNode } from 'react';

/* ==========================================================================
   Primitives. Deliberately small: layout comes from Tailwind utilities, these
   only carry patterns that repeat across many screens.
   ========================================================================== */

export function Card({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card ${className}`} {...rest}>{children}</div>;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] px-5 py-4">
      <div className="min-w-0">
        <h2 className="section-title">{title}</h2>
        {description ? <p className="muted mt-1 text-sm">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Stars({ value, size = 14, showValue = false }: { value: number; size?: number; showValue?: boolean }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${value.toFixed(1)} out of 5`}>
      {showValue ? <span className="text-sm font-semibold">{value.toFixed(1)}</span> : null}
      <span className="inline-flex" role="presentation">
        {[1, 2, 3, 4, 5].map((i) => {
          const fill = rounded >= i ? 1 : rounded >= i - 0.5 ? 0.5 : 0;
          return <Star key={i} size={size} fill={fill} />;
        })}
      </span>
    </span>
  );
}

function Star({ size, fill }: { size: number; fill: number }) {
  const id = `half-${Math.random().toString(36).slice(2, 8)}`;
  const path =
    'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9L12 2.6z';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      {fill === 0.5 ? (
        <defs>
          <linearGradient id={id}>
            <stop offset="50%" stopColor="var(--color-star)" />
            <stop offset="50%" stopColor="var(--color-line-strong)" />
          </linearGradient>
        </defs>
      ) : null}
      <path
        d={path}
        fill={fill === 1 ? 'var(--color-star)' : fill === 0.5 ? `url(#${id})` : 'var(--color-line-strong)'}
      />
    </svg>
  );
}

export function Chip({ children, tone = 'default', className = '' }: { children: ReactNode; tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger'; className?: string }) {
  const map = { default: 'chip', accent: 'chip chip-accent', success: 'chip chip-success', warning: 'chip chip-warning', danger: 'chip chip-danger' };
  return <span className={`${map[tone]} ${className}`}>{children}</span>;
}

export function Avatar({ name, url, size = 36 }: { name: string; url?: string | null; size?: number }) {
  const initials = name.split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toUpperCase() || '?';
  // Deterministic tint from the name, so the same person is always the same colour.
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${h} 45% 42%)` }}
    >
      {initials}
    </span>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-[var(--color-ink-3)]">{icon}</div> : null}
      <p className="font-semibold">{title}</p>
      {description ? <p className="muted mt-1 max-w-sm text-sm">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function StatTile({ label, value, delta, hint }: { label: string; value: string; delta?: string | null; hint?: string }) {
  const tone = !delta || delta === 'new' ? 'muted' : delta.startsWith('-') ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]';
  return (
    <div className="card p-4">
      <p className="muted text-xs font-semibold uppercase tracking-wide">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight">{value}</p>
      <div className="mt-1 flex items-center gap-2 text-xs">
        {delta ? <span className={`font-semibold ${tone}`}>{delta}</span> : null}
        {hint ? <span className="muted">{hint}</span> : null}
      </div>
    </div>
  );
}

export function Tabs({ tabs, active, hrefFor }: { tabs: { id: string; label: string; count?: number }[]; active: string; hrefFor: (id: string) => string }) {
  return (
    <div className="scroll-x border-b border-[var(--color-line)]">
      <nav className="flex min-w-max gap-1" aria-label="Sections">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <Link
              key={t.id}
              href={hrefFor(t.id)}
              aria-current={on ? 'page' : undefined}
              className={`relative whitespace-nowrap px-3 py-2.5 text-sm font-semibold transition-colors ${
                on ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink-2)] hover:text-[var(--color-ink)]'
              }`}
            >
              {t.label}
              {typeof t.count === 'number' && t.count > 0 ? (
                <span className="muted ml-1.5 text-xs font-medium">{t.count}</span>
              ) : null}
              {on ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[var(--color-accent)]" /> : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function Bar({ percent, tone = 'accent' }: { percent: number; tone?: 'accent' | 'star' }) {
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-3)]">
      <span
        className="block h-full rounded-full"
        style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: tone === 'star' ? 'var(--color-star)' : 'var(--color-accent)' }}
      />
    </span>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {description ? <p className="muted mt-1 text-sm">{description}</p> : null}
      </div>
      {action}
    </header>
  );
}
