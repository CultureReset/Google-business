import Link from 'next/link';
import { ROLE_LABEL, formatDate } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole, getViewer } from '@/lib/session';
import { Card, CardHeader, Chip, PageHeader } from '@/components/ui';
import { signOut } from '@/app/auth-actions';
import { DangerZone } from './danger';
import { can } from '@gbp/core';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();
  const viewer = await getViewer();
  const role = await getRole(locationId);

  const { data: location } = await db
    .from('locations')
    .select('*, accounts ( id, name, type, legal_name, country, support_email )')
    .eq('id', locationId)
    .single();

  if (!location) return null;

  return (
    <>
      <PageHeader title="Settings" description="Account details and the things you only do once." />

      <div className="space-y-5">
        <Card>
          <CardHeader title="This listing" />
          <dl className="divide-y divide-[var(--color-line)]">
            <Row label="Name" value={location.name} />
            <Row label="Public address" value={<Link href={`/place/${location.slug}`} className="text-[var(--color-accent)] hover:underline">/place/{location.slug}</Link>} />
            <Row label="Store code" value={location.store_code ?? '—'} />
            <Row label="Status" value={<Chip tone={location.status === 'published' ? 'success' : 'warning'}>{location.status.replace(/_/g, ' ')}</Chip>} />
            <Row label="Created" value={formatDate(location.created_at)} />
            <Row label="Timezone" value={location.timezone} />
          </dl>
        </Card>

        <Card>
          <CardHeader title="Account" />
          <dl className="divide-y divide-[var(--color-line)]">
            <Row label="Account" value={location.accounts?.name ?? '—'} />
            <Row label="Type" value={location.accounts?.type === 'organization' ? 'Organisation' : 'Personal'} />
            <Row label="Legal name" value={location.accounts?.legal_name ?? '—'} />
            <Row label="Support email" value={location.accounts?.support_email ?? '—'} />
            <Row label="Your role" value={role ? ROLE_LABEL[role] : '—'} />
            <Row label="Signed in as" value={viewer?.email ?? '—'} />
          </dl>
        </Card>

        {can(role, 'delete_location') || role === 'primary_owner' ? (
          <Card className="border-[var(--color-danger)]">
            <CardHeader
              title="Ownership and removal"
              description="The two things nobody should do by accident."
            />
            <div className="p-5">
              <DangerZone
                locationId={locationId}
                accountId={location.accounts?.id ?? ''}
                businessName={location.name}
                isPrimaryOwner={role === 'primary_owner'}
                canDelete={can(role, 'delete_location')}
              />
            </div>
          </Card>
        ) : null}

        <Card>
          <CardHeader
            title="Opening and closing"
            description="Temporary and permanent closure now live with your hours, where they belong."
          />
          <div className="p-5">
            <Link href={`/dashboard/${locationId}/info?tab=hours`} className="btn btn-secondary">
              Go to hours and status
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="Session" />
          <div className="p-5">
            <form action={signOut}>
              <button type="submit" className="btn btn-secondary">Sign out</button>
            </form>
          </div>
        </Card>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-4 px-5 py-3 text-sm">
      <dt className="muted w-40 shrink-0 font-semibold">{label}</dt>
      <dd className="min-w-0 flex-1">{value}</dd>
    </div>
  );
}
