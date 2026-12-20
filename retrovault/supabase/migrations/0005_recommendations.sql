-- Stage 3: table privileges (RLS still decides row access), and the recommendation write path.

-- 1) Privileges. Supabase does not always grant these automatically for tables created via SQL.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

-- 2) set_recommendation: the single, atomic write path used by the app.
--    * Requires a signed-in user (auth.uid()); visitors are rejected.
--    * Only published games can be recommended.
--    * Idempotent: recommending twice leaves one row (UNIQUE(user_id, release_id) + ON CONFLICT DO NOTHING);
--      un-recommending a release you never recommended is a no-op. Repeated clicks cannot inflate counts.
--    * Rate limited to 30 calls per user per minute.
--    * Returns the fresh state so the UI can update without a second query.
create or replace function public.set_recommendation(p_release_id bigint, p_recommend boolean)
returns table (recommended boolean, release_recommendations int, game_recommenders int)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_game bigint;
  v_hits int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select r.game_id into v_game
  from game_releases r join games g on g.id = r.game_id
  where r.id = p_release_id and g.status = 'published';
  if v_game is null then
    raise exception 'release_not_found' using errcode = 'P0002';
  end if;

  insert into rate_limits (user_id, action, window_start, hits)
  values (v_uid, 'recommend', date_trunc('minute', now()), 1)
  on conflict (user_id, action, window_start) do update set hits = rate_limits.hits + 1
  returning hits into v_hits;
  if v_hits > 30 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  delete from rate_limits where window_start < now() - interval '1 day';

  if p_recommend then
    insert into recommendations (user_id, release_id) values (v_uid, p_release_id)
    on conflict (user_id, release_id) do nothing;
  else
    delete from recommendations where user_id = v_uid and release_id = p_release_id;
  end if;

  return query
    select
      exists (select 1 from recommendations x where x.user_id = v_uid and x.release_id = p_release_id),
      (select count(*)::int from recommendations x where x.release_id = p_release_id),
      (select count(distinct x.user_id)::int
         from recommendations x join game_releases gr on gr.id = x.release_id
         where gr.game_id = v_game);
end $$;

revoke execute on function public.set_recommendation(bigint, boolean) from public, anon;
grant execute on function public.set_recommendation(bigint, boolean) to authenticated;
