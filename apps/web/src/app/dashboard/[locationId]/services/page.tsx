import { commerce, listing, formatPriceRange } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { ServiceForm, ServiceRowActions } from './service-form';
import { ServiceStructure } from './structure';

export const dynamic = 'force-dynamic';

export default async function ServicesPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const [services, groups, categoryRows] = await Promise.all([
    safe('services:list', commerce.listServices(db, locationId), []),
    db.from('service_categories').select('id, name').eq('location_id', locationId).order('sort_order').then((r) => r.data ?? []),
    db.from('location_categories').select('category_id').eq('location_id', locationId).then((r) => r.data ?? []),
  ]);
  const suggested = await safe(
    'services:suggested',
    listing.listSuggestedServices(db, categoryRows.map((c) => c.category_id)),
    [],
  );

  return (
    <>
      <PageHeader title="Services" description="What you do, how long it takes, and what it costs." />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Your services" description={`${services.length} listed`} />
          {services.length === 0 ? (
            <EmptyState icon={<Icon name="list" size={28} />} title="No services yet" description="Listing services helps you show up for what people actually search." />
          ) : (
            <ul className="divide-y divide-[var(--color-line)]">
              {services.map((s) => (
                <li key={s.id} className="flex items-start gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{s.name}</p>
                      {s.is_bookable ? <Chip tone="accent">Bookable</Chip> : null}
                      {s.service_categories?.name ? <Chip>{s.service_categories.name}</Chip> : null}
                    </div>
                    {s.description ? <p className="muted mt-0.5 text-sm">{s.description}</p> : null}
                    <p className="muted mt-1 text-sm">
                      {s.duration_minutes ? `${s.duration_minutes} min · ` : ''}
                      <span className="font-semibold text-[var(--color-ink)] tabular-nums">
                        {formatPriceRange(s.price_type, s.price_cents, s.price_max_cents, s.currency)}
                      </span>
                    </p>
                  </div>
                  <ServiceRowActions locationId={locationId} serviceId={s.id} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <aside className="space-y-5">
          <Card className="lg:sticky lg:top-20">
            <CardHeader title="Add a service" />
            <div className="p-5"><ServiceForm locationId={locationId} groups={groups} /></div>
          </Card>
          <Card>
            <CardHeader title="Structure" />
            <div className="p-5">
              <ServiceStructure
                locationId={locationId}
                groups={groups}
                suggested={suggested}
                existingNames={services.map((s) => s.name)}
              />
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
