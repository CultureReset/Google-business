import { locations as locationsApi, notifications as notificationsApi, DAYS, DAY_LABEL, timeAgo } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, PageHeader, Chip } from '@/components/ui';
import { InfoForm } from './info-form';
import { HoursEditor } from './hours-editor';
import { AttributeGrid } from './attribute-grid';
import { SuggestedEdits } from './suggested-edits';

export const dynamic = 'force-dynamic';

/** The single screen that owns everything the public profile says about you. */
export default async function InfoPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const db = await getServerClient();

  const [location, categories, attributes, edits] = await Promise.all([
    db.from('locations')
      .select('*, business_hours(*), location_categories(category_id, is_primary), location_attributes(attribute_id, bool_value)')
      .eq('id', locationId).single().then((r) => r.data),
    safe('info:categories', locationsApi.listCategories(db), []),
    safe('info:attributes', locationsApi.listAttributes(db), []),
    safe('info:edits', notificationsApi.listSuggestedEdits(db, locationId), []),
  ]);

  if (!location) return null;

  const primaryCategoryId = location.location_categories.find((c) => c.is_primary)?.category_id ?? null;
  const enabledAttributes = new Set(
    location.location_attributes.filter((a) => a.bool_value).map((a) => a.attribute_id),
  );

  return (
    <>
      <PageHeader
        title="Business information"
        description="Everything here shows on your public profile."
      />

      {edits.length > 0 ? (
        <Card className="mb-5 border-[var(--color-warning)]">
          <CardHeader
            title="Customers suggested edits"
            description="Someone thinks one of your details is wrong. Accept it or reject it."
          />
          <SuggestedEdits locationId={locationId} edits={edits} />
        </Card>
      ) : null}

      <div className="space-y-5">
        <Card>
          <CardHeader title="The basics" />
          <div className="p-5">
            <InfoForm locationId={locationId} location={location} categories={categories} primaryCategoryId={primaryCategoryId} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Opening hours"
            description="Leave a day empty to show as closed. Add a second period for a lunch break."
          />
          <div className="p-5">
            <HoursEditor locationId={locationId} hours={location.business_hours.filter((h) => h.kind === 'regular')} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Attributes"
            description="These become the pills on your profile and the filters people search by."
          />
          <div className="p-5">
            <AttributeGrid locationId={locationId} attributes={attributes} enabled={enabledAttributes} />
          </div>
        </Card>
      </div>
    </>
  );
}
