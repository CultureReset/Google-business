import { listing, locations as locationsApi, notifications as notificationsApi } from '@gbp/core';
import { getServerClient } from '@/lib/supabase/server';
import { safe } from '@/lib/safe';
import { Card, CardHeader, PageHeader, Tabs } from '@/components/ui';
import { InfoForm } from './info-form';
import { HoursEditor } from './hours-editor';
import { AttributeGrid } from './attribute-grid';
import { SuggestedEdits } from './suggested-edits';
import { CategoryEditor } from './category-editor';
import { LinksEditor } from './links-editor';
import { LocationEditor } from './location-editor';
import { SpecialHoursEditor } from './special-hours-editor';
import { MoreHoursEditor } from './more-hours-editor';
import { ClosureEditor } from './closure-editor';
import { AdvancedEditor } from './advanced-editor';

export const dynamic = 'force-dynamic';

const TABS = [
  { id: 'basics', label: 'Basics' },
  { id: 'contact', label: 'Contact & links' },
  { id: 'location', label: 'Location & areas' },
  { id: 'hours', label: 'Hours' },
  { id: 'attributes', label: 'Attributes' },
  { id: 'advanced', label: 'Advanced' },
] as const;

/** Everything the public profile says about the business, in six groups. */
export default async function InfoPage({
  params, searchParams,
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locationId } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = TABS.find((t) => t.id === tabParam)?.id ?? 'basics';

  const db = await getServerClient();
  const [location, categories, attributes, edits, locationCategories, links, serviceAreas, specialHours, labels] =
    await Promise.all([
      db.from('locations')
        .select('*, business_hours(*), location_attributes(attribute_id, bool_value)')
        .eq('id', locationId).single().then((r) => r.data),
      safe('info:categories', locationsApi.listCategories(db), []),
      safe('info:attributes', locationsApi.listAttributes(db), []),
      safe('info:edits', notificationsApi.listSuggestedEdits(db, locationId), []),
      safe('info:locationCategories', listing.listLocationCategories(db, locationId), []),
      safe('info:links', listing.listLinks(db, locationId), []),
      safe('info:serviceAreas', listing.listServiceAreas(db, locationId), []),
      safe('info:specialHours', listing.listSpecialHours(db, locationId), []),
      safe('info:labels', listing.listLabels(db, locationId), []),
    ]);

  if (!location) return null;

  const primaryCategoryId = locationCategories.find((c) => c.is_primary)?.category_id ?? null;
  const enabledAttributes = new Set(
    location.location_attributes.filter((a) => a.bool_value).map((a) => a.attribute_id),
  );
  const base = `/dashboard/${locationId}/info`;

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

      <div className="mb-5">
        <Tabs
          tabs={TABS.map((t) => ({ id: t.id, label: t.label }))}
          active={tab}
          hrefFor={(id) => `${base}?tab=${id}`}
        />
      </div>

      {tab === 'basics' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader title="Name and description" />
            <div className="p-5">
              <InfoForm locationId={locationId} location={location} />
            </div>
          </Card>
          <Card>
            <CardHeader
              title="Categories"
              description="Your primary category decides which sections you get and what you rank for."
            />
            <div className="p-5">
              <CategoryEditor
                locationId={locationId}
                allCategories={categories}
                selected={locationCategories}
                primaryCategoryId={primaryCategoryId}
              />
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'contact' ? (
        <Card>
          <CardHeader title="Contact and links" description="Phone, website, booking, ordering and your social profiles." />
          <div className="p-5">
            <LinksEditor locationId={locationId} location={location} links={links} />
          </div>
        </Card>
      ) : null}

      {tab === 'location' ? (
        <Card>
          <CardHeader title="Where you are, and where you go" />
          <div className="p-5">
            <LocationEditor locationId={locationId} location={location} serviceAreas={serviceAreas} />
          </div>
        </Card>
      ) : null}

      {tab === 'hours' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader title="Status" description="Whether you are trading right now." />
            <div className="p-5"><ClosureEditor locationId={locationId} location={location} /></div>
          </Card>
          <Card>
            <CardHeader
              title="Regular hours"
              description="Leave a day empty to show as closed. Add a second period for a lunch break."
            />
            <div className="p-5">
              <HoursEditor locationId={locationId} hours={location.business_hours.filter((h) => h.kind === 'regular')} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Special hours" description="Holidays and one-off changes. These override the weekly schedule." />
            <div className="p-5">
              <SpecialHoursEditor locationId={locationId} specialHours={specialHours} />
            </div>
          </Card>
          <Card>
            <CardHeader title="More hours" description="Kitchen, delivery, drive-through, happy hour and the rest." />
            <div className="p-5">
              <MoreHoursEditor locationId={locationId} hours={location.business_hours} />
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'attributes' ? (
        <Card>
          <CardHeader
            title="Attributes"
            description="These become the pills on your profile and the filters people search by."
          />
          <div className="p-5">
            <AttributeGrid locationId={locationId} attributes={attributes} enabled={enabledAttributes} />
          </div>
        </Card>
      ) : null}

      {tab === 'advanced' ? (
        <Card>
          <CardHeader title="Advanced" description="Internal settings. None of this is shown to customers except the map pin." />
          <div className="p-5">
            <AdvancedEditor locationId={locationId} location={location} labels={labels} />
          </div>
        </Card>
      ) : null}
    </>
  );
}
