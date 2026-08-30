import { notFound } from 'next/navigation';
import {
  locations as locationsApi, reviews as reviewsApi, messages as messagesApi,
  qa, bookings as bookingsApi, notifications as notificationsApi,
} from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { getRole, getViewer } from '@/lib/session';
import { safe } from '@/lib/safe';
import { Sidebar, type Badges } from '@/components/dashboard/sidebar';
import { Topbar } from '@/components/dashboard/topbar';

export const dynamic = 'force-dynamic';

export default async function LocationLayout({
  children, params,
}: {
  children: React.ReactNode;
  params: Promise<{ locationId: string }>;
}) {
  const { locationId } = await params;
  const db = await getServerClient();
  const viewer = await getViewer();
  const role = await getRole(locationId);

  // No role means no access, which is indistinguishable from "does not exist".
  if (!viewer || !role) notFound();

  const { data: current } = await db
    .from('locations')
    .select('id, name, slug, locality, administrative_area, account_id')
    .eq('id', locationId)
    .maybeSingle();
  if (!current) notFound();

  const [managed, unrepliedReviews, unreadMessages, unansweredQuestions, pendingBookings, suggestedEdits, unreadNotifications] =
    await Promise.all([
      safe('layout:locations', locationsApi.listManagedLocations(db, viewer.id), []),
      safe('layout:unrepliedReviews', reviewsApi.countUnrepliedReviews(db, locationId), 0),
      safe('layout:unreadMessages', messagesApi.countUnreadForBusiness(db, locationId), 0),
      safe('layout:unansweredQuestions', qa.countUnanswered(db, locationId), 0),
      safe('layout:pendingBookings', bookingsApi.countPendingBookings(db, locationId), 0),
      safe('layout:suggestedEdits', notificationsApi.listSuggestedEdits(db, locationId), []),
      safe('layout:unreadNotifications', notificationsApi.countUnread(db, viewer.id), 0),
    ]);

  const badges: Badges = {
    unreplied_reviews: unrepliedReviews,
    unread_messages: unreadMessages,
    unanswered_questions: unansweredQuestions,
    pending_bookings: pendingBookings,
    suggested_edits: suggestedEdits.length,
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface-2)]">
      <Topbar
        locations={managed}
        current={current}
        role={role}
        viewerName={viewer.displayName}
        viewerAvatar={viewer.avatarUrl}
        publicSlug={current.slug}
        unreadNotifications={unreadNotifications}
      />
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <Sidebar locationId={locationId} role={role} badges={badges} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
