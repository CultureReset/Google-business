-- =============================================================================
-- 016  Two RLS problems that only appear when a CUSTOMER writes something.
--
--  1. Rollup triggers run as the calling role, so their UPDATE is filtered by
--     RLS. A customer may insert a review but has no rights over `locations`,
--     so `rating_average`, `rating_count` and `rating_histogram` never moved:
--     ratings would have silently frozen in production. Same for photo counts,
--     follower counts, answer counts, and the booking history a public booking
--     is supposed to write.
--
--     These functions are bookkeeping, not authorisation -- the write that
--     triggered them was already authorised -- so they run as the definer.
--
--  2. Creating an account failed on its RETURNING clause: the read policy
--     requires membership, and there is no membership until the account exists.
--     The creator can now read what they just made.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Rollups run as the definer
-- -----------------------------------------------------------------------------
alter function public.recalc_location_rating(uuid)  security definer;
alter function public.tg_reviews_rollup()           security definer;
alter function public.tg_media_rollup()             security definer;
alter function public.tg_answers_rollup()           security definer;
alter function public.tg_follows_rollup()           security definer;
alter function public.tg_messages_rollup()          security definer;
alter function public.tg_bookings_history()         security definer;
alter function public.tg_refresh_location_search()  security definer;

-- A definer function must pin its search_path, or a caller could shadow the
-- objects it references.
alter function public.recalc_location_rating(uuid)  set search_path = public;
alter function public.tg_reviews_rollup()           set search_path = public;
alter function public.tg_media_rollup()             set search_path = public;
alter function public.tg_answers_rollup()           set search_path = public;
alter function public.tg_follows_rollup()           set search_path = public;
alter function public.tg_messages_rollup()          set search_path = public;
alter function public.tg_bookings_history()         set search_path = public;
alter function public.tg_refresh_location_search()  set search_path = public;

-- Recompute anything that drifted while the rollups were being filtered.
do $$
declare r record;
begin
  for r in select id from public.locations loop
    perform public.recalc_location_rating(r.id);
  end loop;

  update public.locations l set
    photo_count = (
      select count(*) from public.media m
       where m.location_id = l.id and m.deleted_at is null and m.moderation = 'approved'
    ),
    followers_count = (select count(*) from public.follows f where f.location_id = l.id);

  update public.questions q set
    answer_count = (
      select count(*) from public.answers a
       where a.question_id = q.id and a.deleted_at is null and a.status = 'approved'
    );
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. The creator of an account can read it
-- -----------------------------------------------------------------------------
drop policy accounts_read on public.accounts;
create policy accounts_read on public.accounts for select
  using (
    public.has_account_access(id, 'site_manager')
    -- Without this, creating an account fails on its own RETURNING clause:
    -- membership is what grants read, and membership cannot exist yet.
    or created_by = auth.uid()
  );
