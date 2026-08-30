-- =============================================================================
-- 013  Row Level Security.
--      Rule of thumb: the public may read a published listing and everything
--      attached to it; only members may read drafts, inbox, insights and money.
--      Business-information writes need >= manager; content writes need
--      >= site_manager. That is Google's role matrix, enforced in the database.
-- =============================================================================

alter table public.profiles              enable row level security;
alter table public.accounts              enable row level security;
alter table public.account_members       enable row level security;
alter table public.location_groups       enable row level security;
alter table public.locations             enable row level security;
alter table public.location_members      enable row level security;
alter table public.invitations           enable row level security;
alter table public.verifications         enable row level security;
alter table public.location_labels       enable row level security;
alter table public.categories            enable row level security;
alter table public.location_categories   enable row level security;
alter table public.attributes            enable row level security;
alter table public.location_attributes   enable row level security;
alter table public.business_hours        enable row level security;
alter table public.special_hours         enable row level security;
alter table public.service_areas         enable row level security;
alter table public.location_links        enable row level security;
alter table public.location_notices      enable row level security;
alter table public.media                 enable row level security;
alter table public.media_reports         enable row level security;
alter table public.reviews               enable row level security;
alter table public.review_media          enable row level security;
alter table public.review_replies        enable row level security;
alter table public.review_votes          enable row level security;
alter table public.review_reports        enable row level security;
alter table public.questions             enable row level security;
alter table public.answers               enable row level security;
alter table public.question_votes        enable row level security;
alter table public.answer_votes          enable row level security;
alter table public.posts                 enable row level security;
alter table public.post_media            enable row level security;
alter table public.post_metrics          enable row level security;
alter table public.product_collections   enable row level security;
alter table public.products              enable row level security;
alter table public.service_categories    enable row level security;
alter table public.services              enable row level security;
alter table public.menus                 enable row level security;
alter table public.menu_sections         enable row level security;
alter table public.menu_items            enable row level security;
alter table public.booking_resources     enable row level security;
alter table public.resource_services     enable row level security;
alter table public.availability_rules    enable row level security;
alter table public.availability_exceptions enable row level security;
alter table public.bookings              enable row level security;
alter table public.booking_events        enable row level security;
alter table public.conversations         enable row level security;
alter table public.messages              enable row level security;
alter table public.message_settings      enable row level security;
alter table public.quick_replies         enable row level security;
alter table public.interactions          enable row level security;
alter table public.metrics_daily         enable row level security;
alter table public.search_terms          enable row level security;
alter table public.direction_requests    enable row level security;
alter table public.call_metrics          enable row level security;
alter table public.category_benchmarks   enable row level security;
alter table public.saved_lists           enable row level security;
alter table public.saved_places          enable row level security;
alter table public.follows               enable row level security;
alter table public.suggested_edits       enable row level security;
alter table public.location_reports      enable row level security;
alter table public.notifications         enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.devices               enable row level security;
alter table public.audit_log             enable row level security;

-- -----------------------------------------------------------------------------
-- Reference data: world-readable, admin-writable.
-- -----------------------------------------------------------------------------
create policy categories_read on public.categories for select using (true);
create policy attributes_read on public.attributes for select using (true);
create policy benchmarks_read on public.category_benchmarks for select using (true);

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create policy profiles_read_public on public.profiles for select
  using (is_public or id = auth.uid());
create policy profiles_update_self on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- -----------------------------------------------------------------------------
-- accounts & membership
-- -----------------------------------------------------------------------------
create policy accounts_read on public.accounts for select
  using (public.has_account_access(id, 'site_manager'));
create policy accounts_insert on public.accounts for insert
  with check (created_by = auth.uid());
create policy accounts_update on public.accounts for update
  using (public.has_account_access(id, 'owner'))
  with check (public.has_account_access(id, 'owner'));
create policy accounts_delete on public.accounts for delete
  using (public.has_account_access(id, 'primary_owner'));

create policy account_members_read on public.account_members for select
  using (user_id = auth.uid() or public.has_account_access(account_id, 'site_manager'));
create policy account_members_write on public.account_members for all
  using (public.has_account_access(account_id, 'owner'))
  with check (public.has_account_access(account_id, 'owner'));

create policy location_groups_read on public.location_groups for select
  using (public.has_account_access(account_id, 'site_manager'));
create policy location_groups_write on public.location_groups for all
  using (public.has_account_access(account_id, 'manager'))
  with check (public.has_account_access(account_id, 'manager'));

-- -----------------------------------------------------------------------------
-- locations: published rows are world-readable; everything else needs access.
-- -----------------------------------------------------------------------------
create policy locations_read_public on public.locations for select
  using ((status = 'published' and deleted_at is null) or public.has_location_access(id, 'site_manager'));
create policy locations_insert on public.locations for insert
  with check (public.has_account_access(account_id, 'manager'));
create policy locations_update on public.locations for update
  using (public.has_location_access(id, 'manager'))
  with check (public.has_location_access(id, 'manager'));
create policy locations_delete on public.locations for delete
  using (public.has_location_access(id, 'owner'));

create policy location_members_read on public.location_members for select
  using (user_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));
create policy location_members_write on public.location_members for all
  using (public.has_location_access(location_id, 'owner'))
  with check (public.has_location_access(location_id, 'owner'));

create policy invitations_read on public.invitations for select
  using (
    email = (select email from public.profiles where id = auth.uid())
    or (account_id is not null and public.has_account_access(account_id, 'owner'))
    or (location_id is not null and public.has_location_access(location_id, 'owner'))
  );
create policy invitations_write on public.invitations for all
  using (
    (account_id is not null and public.has_account_access(account_id, 'owner'))
    or (location_id is not null and public.has_location_access(location_id, 'owner'))
  )
  with check (
    (account_id is not null and public.has_account_access(account_id, 'owner'))
    or (location_id is not null and public.has_location_access(location_id, 'owner'))
  );

create policy verifications_read on public.verifications for select
  using (public.has_location_access(location_id, 'manager'));
create policy verifications_write on public.verifications for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy location_labels_all on public.location_labels for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

-- -----------------------------------------------------------------------------
-- Business information: public read when the listing is live, manager write.
-- -----------------------------------------------------------------------------
create policy location_categories_read on public.location_categories for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy location_categories_write on public.location_categories for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy location_attributes_read on public.location_attributes for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy location_attributes_write on public.location_attributes for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy business_hours_read on public.business_hours for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy business_hours_write on public.business_hours for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy special_hours_read on public.special_hours for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy special_hours_write on public.special_hours for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy service_areas_read on public.service_areas for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy service_areas_write on public.service_areas for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy location_links_read on public.location_links for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy location_links_write on public.location_links for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy location_notices_read on public.location_notices for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy location_notices_write on public.location_notices for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

-- -----------------------------------------------------------------------------
-- Media: public sees approved photos on live listings. Signed-in customers may
-- add photos; owners may curate everything.
-- -----------------------------------------------------------------------------
create policy media_read on public.media for select
  using (
    (moderation = 'approved' and deleted_at is null and public.location_is_public(location_id))
    or uploaded_by = auth.uid()
    or public.has_location_access(location_id, 'site_manager')
  );
create policy media_insert_customer on public.media for insert
  with check (
    (uploaded_by = auth.uid() and source = 'customer' and public.location_is_public(location_id))
    or public.has_location_access(location_id, 'site_manager')
  );
create policy media_update on public.media for update
  using (public.has_location_access(location_id, 'site_manager') or uploaded_by = auth.uid())
  with check (public.has_location_access(location_id, 'site_manager') or uploaded_by = auth.uid());
create policy media_delete on public.media for delete
  using (public.has_location_access(location_id, 'manager') or uploaded_by = auth.uid());

create policy media_reports_insert on public.media_reports for insert
  with check (reporter_id = auth.uid() or reporter_id is null);
create policy media_reports_read on public.media_reports for select
  using (reporter_id = auth.uid()
     or exists (select 1 from public.media m
                where m.id = media_id and public.has_location_access(m.location_id, 'manager')));

-- -----------------------------------------------------------------------------
-- Reviews
-- -----------------------------------------------------------------------------
create policy reviews_read on public.reviews for select
  using (
    (status = 'published' and deleted_at is null and public.location_is_public(location_id))
    or author_id = auth.uid()
    or public.has_location_access(location_id, 'site_manager')
  );
create policy reviews_insert on public.reviews for insert
  with check (author_id = auth.uid() and public.location_is_public(location_id));
create policy reviews_update_own on public.reviews for update
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy reviews_delete_own on public.reviews for delete
  using (author_id = auth.uid());

create policy review_media_read on public.review_media for select using (true);
create policy review_media_write on public.review_media for all
  using (exists (select 1 from public.reviews r where r.id = review_id and r.author_id = auth.uid()))
  with check (exists (select 1 from public.reviews r where r.id = review_id and r.author_id = auth.uid()));

create policy review_replies_read on public.review_replies for select
  using (deleted_at is null or public.has_location_access(location_id, 'site_manager'));
create policy review_replies_write on public.review_replies for all
  using (public.has_location_access(location_id, 'site_manager'))
  with check (public.has_location_access(location_id, 'site_manager'));

create policy review_votes_read on public.review_votes for select using (true);
create policy review_votes_write on public.review_votes for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy review_reports_insert on public.review_reports for insert
  with check (reporter_id = auth.uid());
create policy review_reports_read on public.review_reports for select
  using (reporter_id = auth.uid()
     or exists (select 1 from public.reviews r
                where r.id = review_id and public.has_location_access(r.location_id, 'site_manager')));

-- -----------------------------------------------------------------------------
-- Q&A
-- -----------------------------------------------------------------------------
create policy questions_read on public.questions for select
  using ((status = 'approved' and deleted_at is null and public.location_is_public(location_id))
         or author_id = auth.uid()
         or public.has_location_access(location_id, 'site_manager'));
create policy questions_insert on public.questions for insert
  with check (author_id = auth.uid() and public.location_is_public(location_id));
create policy questions_update on public.questions for update
  using (author_id = auth.uid() or public.has_location_access(location_id, 'manager'))
  with check (author_id = auth.uid() or public.has_location_access(location_id, 'manager'));

create policy answers_read on public.answers for select
  using (status = 'approved' and deleted_at is null
         or author_id = auth.uid()
         or exists (select 1 from public.questions q
                    where q.id = question_id and public.has_location_access(q.location_id, 'site_manager')));
create policy answers_insert on public.answers for insert
  with check (author_id = auth.uid());
create policy answers_update on public.answers for update
  using (author_id = auth.uid()
     or exists (select 1 from public.questions q
                where q.id = question_id and public.has_location_access(q.location_id, 'manager')))
  with check (author_id = auth.uid()
     or exists (select 1 from public.questions q
                where q.id = question_id and public.has_location_access(q.location_id, 'manager')));

create policy question_votes_all on public.question_votes for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy answer_votes_all on public.answer_votes for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Posts
-- -----------------------------------------------------------------------------
create policy posts_read on public.posts for select
  using ((status = 'live' and deleted_at is null and public.location_is_public(location_id))
         or public.has_location_access(location_id, 'site_manager'));
create policy posts_write on public.posts for all
  using (public.has_location_access(location_id, 'site_manager'))
  with check (public.has_location_access(location_id, 'site_manager'));

create policy post_media_read on public.post_media for select using (true);
create policy post_media_write on public.post_media for all
  using (exists (select 1 from public.posts p where p.id = post_id
                 and public.has_location_access(p.location_id, 'site_manager')))
  with check (exists (select 1 from public.posts p where p.id = post_id
                 and public.has_location_access(p.location_id, 'site_manager')));

create policy post_metrics_read on public.post_metrics for select
  using (exists (select 1 from public.posts p where p.id = post_id
                 and public.has_location_access(p.location_id, 'site_manager')));

-- -----------------------------------------------------------------------------
-- Products / services / menus: public read on live listings, manager write.
-- -----------------------------------------------------------------------------
create policy product_collections_read on public.product_collections for select
  using ((is_visible and public.location_is_public(location_id)) or public.has_location_access(location_id, 'site_manager'));
create policy product_collections_write on public.product_collections for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy products_read on public.products for select
  using ((is_visible and deleted_at is null and public.location_is_public(location_id))
         or public.has_location_access(location_id, 'site_manager'));
create policy products_write on public.products for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy service_categories_read on public.service_categories for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy service_categories_write on public.service_categories for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy services_read on public.services for select
  using ((is_visible and deleted_at is null and public.location_is_public(location_id))
         or public.has_location_access(location_id, 'site_manager'));
create policy services_write on public.services for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy menus_read on public.menus for select
  using ((is_visible and public.location_is_public(location_id)) or public.has_location_access(location_id, 'site_manager'));
create policy menus_write on public.menus for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy menu_sections_read on public.menu_sections for select
  using (exists (select 1 from public.menus m where m.id = menu_id
                 and (public.location_is_public(m.location_id) or public.has_location_access(m.location_id, 'site_manager'))));
create policy menu_sections_write on public.menu_sections for all
  using (exists (select 1 from public.menus m where m.id = menu_id and public.has_location_access(m.location_id, 'manager')))
  with check (exists (select 1 from public.menus m where m.id = menu_id and public.has_location_access(m.location_id, 'manager')));

create policy menu_items_read on public.menu_items for select
  using (exists (select 1 from public.menu_sections s join public.menus m on m.id = s.menu_id
                 where s.id = section_id
                 and (public.location_is_public(m.location_id) or public.has_location_access(m.location_id, 'site_manager'))));
create policy menu_items_write on public.menu_items for all
  using (exists (select 1 from public.menu_sections s join public.menus m on m.id = s.menu_id
                 where s.id = section_id and public.has_location_access(m.location_id, 'manager')))
  with check (exists (select 1 from public.menu_sections s join public.menus m on m.id = s.menu_id
                 where s.id = section_id and public.has_location_access(m.location_id, 'manager')));

-- -----------------------------------------------------------------------------
-- Bookings: the customer sees their own; the business sees all of theirs.
-- -----------------------------------------------------------------------------
create policy booking_resources_read on public.booking_resources for select
  using ((is_active and public.location_is_public(location_id)) or public.has_location_access(location_id, 'site_manager'));
create policy booking_resources_write on public.booking_resources for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy resource_services_read on public.resource_services for select using (true);
create policy resource_services_write on public.resource_services for all
  using (exists (select 1 from public.booking_resources r where r.id = resource_id
                 and public.has_location_access(r.location_id, 'manager')))
  with check (exists (select 1 from public.booking_resources r where r.id = resource_id
                 and public.has_location_access(r.location_id, 'manager')));

create policy availability_rules_read on public.availability_rules for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy availability_rules_write on public.availability_rules for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy availability_exceptions_read on public.availability_exceptions for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy availability_exceptions_write on public.availability_exceptions for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy bookings_read on public.bookings for select
  using (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));
create policy bookings_insert on public.bookings for insert
  with check (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy bookings_update on public.bookings for update
  using (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'))
  with check (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));

create policy booking_events_read on public.booking_events for select
  using (exists (select 1 from public.bookings b where b.id = booking_id
                 and (b.customer_id = auth.uid() or public.has_location_access(b.location_id, 'site_manager'))));

-- -----------------------------------------------------------------------------
-- Messaging: strictly the two parties.
-- -----------------------------------------------------------------------------
create policy conversations_read on public.conversations for select
  using (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));
create policy conversations_insert on public.conversations for insert
  with check (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));
create policy conversations_update on public.conversations for update
  using (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'))
  with check (customer_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));

create policy messages_read on public.messages for select
  using (exists (select 1 from public.conversations c where c.id = conversation_id
                 and (c.customer_id = auth.uid() or public.has_location_access(c.location_id, 'site_manager'))));
create policy messages_insert on public.messages for insert
  with check (exists (select 1 from public.conversations c where c.id = conversation_id
                 and (c.customer_id = auth.uid() or public.has_location_access(c.location_id, 'site_manager'))));

create policy message_settings_read on public.message_settings for select
  using (public.location_is_public(location_id) or public.has_location_access(location_id, 'site_manager'));
create policy message_settings_write on public.message_settings for all
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy quick_replies_all on public.quick_replies for all
  using (public.has_location_access(location_id, 'site_manager'))
  with check (public.has_location_access(location_id, 'site_manager'));

-- -----------------------------------------------------------------------------
-- Insights: members only. Writes go through track_interaction (security definer).
-- -----------------------------------------------------------------------------
create policy interactions_read on public.interactions for select
  using (public.has_location_access(location_id, 'site_manager'));
create policy metrics_daily_read on public.metrics_daily for select
  using (public.has_location_access(location_id, 'site_manager'));
create policy search_terms_read on public.search_terms for select
  using (public.has_location_access(location_id, 'site_manager'));
create policy direction_requests_read on public.direction_requests for select
  using (public.has_location_access(location_id, 'site_manager'));
create policy call_metrics_read on public.call_metrics for select
  using (public.has_location_access(location_id, 'site_manager'));

-- -----------------------------------------------------------------------------
-- Public-side personal data
-- -----------------------------------------------------------------------------
create policy saved_lists_read on public.saved_lists for select
  using (user_id = auth.uid() or is_public);
create policy saved_lists_write on public.saved_lists for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy saved_places_read on public.saved_places for select
  using (exists (select 1 from public.saved_lists l where l.id = list_id
                 and (l.user_id = auth.uid() or l.is_public)));
create policy saved_places_write on public.saved_places for all
  using (exists (select 1 from public.saved_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.saved_lists l where l.id = list_id and l.user_id = auth.uid()));

create policy follows_read on public.follows for select
  using (user_id = auth.uid() or public.has_location_access(location_id, 'site_manager'));
create policy follows_write on public.follows for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy suggested_edits_insert on public.suggested_edits for insert
  with check (suggested_by = auth.uid() and public.location_is_public(location_id));
create policy suggested_edits_read on public.suggested_edits for select
  using (suggested_by = auth.uid() or public.has_location_access(location_id, 'manager'));
create policy suggested_edits_update on public.suggested_edits for update
  using (public.has_location_access(location_id, 'manager'))
  with check (public.has_location_access(location_id, 'manager'));

create policy location_reports_insert on public.location_reports for insert
  with check (reporter_id = auth.uid() or reporter_id is null);
create policy location_reports_read on public.location_reports for select
  using (reporter_id = auth.uid() or public.has_location_access(location_id, 'manager'));

-- -----------------------------------------------------------------------------
-- Notifications, devices, audit
-- -----------------------------------------------------------------------------
create policy notifications_read on public.notifications for select using (user_id = auth.uid());
create policy notifications_update on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete using (user_id = auth.uid());

create policy notification_preferences_all on public.notification_preferences for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy devices_all on public.devices for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy audit_log_read on public.audit_log for select
  using (
    (location_id is not null and public.has_location_access(location_id, 'manager'))
    or (account_id is not null and public.has_account_access(account_id, 'owner'))
  );
