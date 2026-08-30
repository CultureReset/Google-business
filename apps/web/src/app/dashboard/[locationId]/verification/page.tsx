import { locations as locationsApi, timeAgo, formatAddress } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, Chip, PageHeader, EmptyState } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { VerificationForm } from './form';

export const dynamic = 'force-dynamic';

const METHODS = [
  { id: 'postcard', label: 'Postcard', blurb: 'We post a code to your address. Usually 5 to 14 days.', needs: 'address' },
  { id: 'phone', label: 'Phone call', blurb: 'We call your listed number and read out a code.', needs: 'phone' },
  { id: 'sms', label: 'Text message', blurb: 'We text a code to a mobile number.', needs: 'phone' },
  { id: 'email', label: 'Email', blurb: 'Only available when your domain matches your website.', needs: 'email' },
  { id: 'video', label: 'Video', blurb: 'Record a short walkthrough showing signage and equipment.', needs: null },
] as const;

export default async function VerificationPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();

  const [location, attempts] = await Promise.all([
    db.from('locations').select('*').eq('id', locationId).single().then((r) => r.data),
    safe('verification:attempts', locationsApi.listVerifications(db, locationId), []),
  ]);

  if (!location) return null;
  const verified = location.verification_status === 'verified';

  return (
    <>
      <PageHeader title="Verification" description="Proving the business is yours unlocks the full profile and helps you rank." />

      <Card className="mb-5">
        <div className="flex items-center gap-4 p-5">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${verified ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]' : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'}`}>
            <Icon name="badge" size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {verified ? 'This listing is verified' : `Verification is ${location.verification_status.replace(/_/g, ' ')}`}
            </p>
            <p className="muted text-sm">
              {verified
                ? `Verified ${timeAgo(location.verified_at)}.`
                : 'Unverified listings are shown lower in results and cannot use messaging or bookings.'}
            </p>
          </div>
          <Chip tone={verified ? 'success' : 'warning'}>{location.verification_status}</Chip>
        </div>
      </Card>

      {!verified ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader title="Choose a method" />
            <div className="p-5">
              <VerificationForm
                locationId={locationId}
                methods={METHODS.map((m) => ({ ...m }))}
                address={formatAddress(location)}
                phone={location.primary_phone}
              />
            </div>
          </Card>

          <aside>
            <Card>
              <CardHeader title="Before you start" />
              <ul className="space-y-2 p-5 text-sm">
                <li className="flex gap-2"><span className="text-[var(--color-success)]"><Icon name="check" size={16} /></span> Your business name must match your signage.</li>
                <li className="flex gap-2"><span className="text-[var(--color-success)]"><Icon name="check" size={16} /></span> The address must be somewhere customers can visit.</li>
                <li className="flex gap-2"><span className="text-[var(--color-success)]"><Icon name="check" size={16} /></span> Do not add anything to the name that is not on the sign.</li>
              </ul>
            </Card>
          </aside>
        </div>
      ) : null}

      <Card className="mt-5">
        <CardHeader title="History" />
        {attempts.length === 0 ? (
          <EmptyState title="No attempts yet" />
        ) : (
          <ul className="divide-y divide-[var(--color-line)]">
            {attempts.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium capitalize">{a.method.replace(/_/g, ' ')}</p>
                  <p className="muted text-xs">{a.sent_to ? `Sent to ${a.sent_to} · ` : ''}{timeAgo(a.created_at)}</p>
                </div>
                <Chip tone={a.status === 'verified' ? 'success' : a.status === 'failed' ? 'danger' : 'warning'}>{a.status}</Chip>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
