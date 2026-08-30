import { locations as locationsApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { PageHeader } from '@/components/ui';
import { AddBusinessWizard } from './wizard';

export const dynamic = 'force-dynamic';

export default async function NewBusinessPage() {
  const db = await getServerClient();
  const categories = await safe('new:categories', locationsApi.listCategories(db), []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader
        title="Add your business"
        description="Four short steps. Nothing is public until you publish it."
      />
      <AddBusinessWizard categories={categories} />
    </div>
  );
}
