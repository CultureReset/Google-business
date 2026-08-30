import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatAddress, formatPhone } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/session';
import { Card, CardHeader, PageHeader } from '@/components/ui';
import { SuggestForm } from './form';

export const dynamic = 'force-dynamic';

export default async function SuggestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await getServerClient();
  const viewer = await getViewer();

  const { data: location } = await db
    .from('locations')
    .select('id, name, slug, primary_phone, website_url, address_line1, address_line2, locality, administrative_area, postal_code')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!location) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader
        title="Suggest an edit"
        description={`Something wrong on ${location.name}? Tell the owner.`}
        action={<Link href={`/place/${slug}`} className="btn btn-ghost">Back to the profile</Link>}
      />

      {viewer ? (
        <Card>
          <CardHeader title="What needs changing?" />
          <div className="p-5">
            <SuggestForm
              locationId={location.id}
              slug={slug}
              current={{
                name: location.name,
                primary_phone: formatPhone(location.primary_phone),
                website_url: location.website_url ?? '',
                address_line1: formatAddress(location),
              }}
            />
          </div>
        </Card>
      ) : (
        <Card>
          <div className="p-8 text-center">
            <p className="font-semibold">Sign in to suggest an edit</p>
            <p className="muted mt-1 text-sm">So the owner can see who suggested it.</p>
            <Link href="/signin" className="btn btn-primary mt-4">Sign in</Link>
          </div>
        </Card>
      )}
    </div>
  );
}
