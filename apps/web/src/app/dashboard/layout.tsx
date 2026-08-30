import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/session';

/** Everything under /dashboard requires a signed-in person. */
export default async function DashboardGuard({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect('/signin?next=/dashboard');
  return <>{children}</>;
}
