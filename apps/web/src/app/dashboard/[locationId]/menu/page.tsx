import { commerce, formatPrice } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { MenuItemForm, MenuItemActions } from './menu-form';
import { MenuStructure } from './structure';

export const dynamic = 'force-dynamic';

export default async function MenuPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const menu = await safe('menu:get', commerce.getMenu(db, locationId), null);

  if (!menu) {
    return (
      <>
        <PageHeader title="Menu" description="Sections, dishes, prices and dietary tags." />
        <Card>
          <CardHeader title="Create your menu" />
          <div className="p-5"><MenuStructure locationId={locationId} menuId={null} sections={[]} /></div>
        </Card>
      </>
    );
  }

  const sections = menu.menu_sections.slice().sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <PageHeader title="Menu" description="What customers see on the Menu tab of your profile." />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {sections.map((s) => (
            <Card key={s.id}>
              <CardHeader title={s.name} description={s.description ?? undefined} />
              {s.menu_items.length === 0 ? (
                <EmptyState title="Nothing in this section yet" />
              ) : (
                <ul className="divide-y divide-[var(--color-line)]">
                  {s.menu_items
                    .slice()
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((i) => (
                      <li key={i.id} className="flex items-start justify-between gap-4 px-5 py-3">
                        <div className="min-w-0">
                          <p className="font-medium">{i.name}</p>
                          {i.description ? <p className="muted mt-0.5 text-sm">{i.description}</p> : null}
                          {i.dietary.length > 0 ? (
                            <ul className="mt-1.5 flex flex-wrap gap-1">
                              {i.dietary.map((d) => <li key={d}><Chip>{commerce.DIETARY_LABEL[d] ?? d}</Chip></li>)}
                            </ul>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-semibold tabular-nums">{formatPrice(i.price_cents, i.currency)}</span>
                          <MenuItemActions locationId={locationId} itemId={i.id} />
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </Card>
          ))}
        </div>

        <aside className="space-y-5">
          <Card className="lg:sticky lg:top-20">
            <CardHeader title="Add a dish" />
            <div className="p-5">
              <MenuItemForm locationId={locationId} sections={sections.map((s) => ({ id: s.id, name: s.name }))} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Sections" />
            <div className="p-5">
              <MenuStructure locationId={locationId} menuId={menu.id} sections={sections} />
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
