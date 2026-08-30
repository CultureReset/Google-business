import { commerce, formatPriceRange } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { ProductForm, ProductRowActions } from './product-form';
import { Collections } from './collections';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const [products, collections] = await Promise.all([
    safe('products:list', commerce.listProducts(db, locationId), []),
    safe('products:collections', commerce.listProductCollections(db, locationId), []),
  ]);

  return (
    <>
      <PageHeader title="Products" description="A browsable catalogue on your profile, grouped into collections." />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Your products" description={`${products.length} listed`} />
          {products.length === 0 ? (
            <EmptyState icon={<Icon name="box" size={28} />} title="No products yet" description="Add what you sell so customers can browse before they visit." />
          ) : (
            <ul className="divide-y divide-[var(--color-line)]">
              {products.map((p) => (
                <li key={p.id} className="flex items-start gap-4 px-5 py-3.5">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[10px] bg-[var(--color-surface-3)]">
                    {p.media?.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.media.thumbnail_url} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{p.name}</p>
                    {p.description ? <p className="muted mt-0.5 line-clamp-2 text-sm">{p.description}</p> : null}
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {formatPriceRange(p.price_type, p.price_cents, p.price_max_cents, p.currency)}
                    </p>
                  </div>
                  <ProductRowActions locationId={locationId} productId={p.id} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <aside className="space-y-5">
          <Card className="lg:sticky lg:top-20">
            <CardHeader title="Add a product" />
            <div className="p-5"><ProductForm locationId={locationId} collections={collections} /></div>
          </Card>
          <Card>
            <CardHeader title="Collections" description="Group products so the profile is browsable." />
            <div className="p-5"><Collections locationId={locationId} collections={collections} /></div>
          </Card>
        </aside>
      </div>
    </>
  );
}
