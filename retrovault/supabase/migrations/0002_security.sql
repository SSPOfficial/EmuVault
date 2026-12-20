-- Profile auto-creation, role protection, and row-level security.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'username', 'user_' || substr(new.id::text, 1, 8)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.current_app_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() in ('moderator', 'admin'), false)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

-- Only admins may change a role (blocks self-promotion via the profile update policy).
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'only administrators can change roles';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

alter table public.profiles enable row level security;
alter table public.platforms enable row level security;
alter table public.games enable row level security;
alter table public.game_titles enable row level security;
alter table public.genres enable row level security;
alter table public.tags enable row level security;
alter table public.game_genres enable row level security;
alter table public.game_tags enable row level security;
alter table public.game_releases enable row level security;
alter table public.media enable row level security;
alter table public.recommendations enable row level security;
alter table public.favourite_platforms enable row level security;
alter table public.favourite_genres enable row level security;
alter table public.import_logs enable row level security;
alter table public.rate_limits enable row level security;
alter table public.app_settings enable row level security;

-- Profiles: public read (username/avatar), self update, admin update.
create policy profiles_read on public.profiles for select using (true);
create policy profiles_update_self on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update
  using (public.is_admin()) with check (public.is_admin());

-- Reference data: public read, admin write (platforms/genres/tags); moderators may add tags.
create policy platforms_read on public.platforms for select using (true);
create policy platforms_admin on public.platforms for all using (public.is_admin()) with check (public.is_admin());
create policy genres_read on public.genres for select using (true);
create policy genres_admin on public.genres for all using (public.is_admin()) with check (public.is_admin());
create policy tags_read on public.tags for select using (true);
create policy tags_mod on public.tags for all using (public.is_moderator()) with check (public.is_moderator());

-- Catalogue: visitors see published games only; moderators see and edit everything.
create policy games_read on public.games for select using (status = 'published' or public.is_moderator());
create policy games_write on public.games for all using (public.is_moderator()) with check (public.is_moderator());

create policy game_titles_read on public.game_titles for select
  using (exists (select 1 from public.games g where g.id = game_id and (g.status = 'published' or public.is_moderator())));
create policy game_titles_write on public.game_titles for all using (public.is_moderator()) with check (public.is_moderator());

create policy game_genres_read on public.game_genres for select using (true);
create policy game_genres_write on public.game_genres for all using (public.is_moderator()) with check (public.is_moderator());
create policy game_tags_read on public.game_tags for select using (true);
create policy game_tags_write on public.game_tags for all using (public.is_moderator()) with check (public.is_moderator());

create policy releases_read on public.game_releases for select
  using (exists (select 1 from public.games g where g.id = game_id and (g.status = 'published' or public.is_moderator())));
create policy releases_write on public.game_releases for all using (public.is_moderator()) with check (public.is_moderator());

create policy media_read on public.media for select
  using (exists (select 1 from public.games g where g.id = game_id and (g.status = 'published' or public.is_moderator())));
create policy media_write on public.media for all using (public.is_moderator()) with check (public.is_moderator());

-- Recommendations: users see and manage only their own rows; counts come from the views.
create policy recs_select_own on public.recommendations for select using (user_id = auth.uid());
create policy recs_insert_own on public.recommendations for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.game_releases r join public.games g on g.id = r.game_id
      where r.id = release_id and g.status = 'published')
  );
create policy recs_delete_own on public.recommendations for delete using (user_id = auth.uid());

create policy fav_platforms_own on public.favourite_platforms for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy fav_genres_own on public.favourite_genres for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Moderators read import logs and may write their own; no client access to rate_limits / settings writes.
create policy import_logs_read on public.import_logs for select using (public.is_moderator());
create policy import_logs_insert on public.import_logs for insert
  with check (public.is_moderator() and actor_id = auth.uid());
create policy settings_read_admin on public.app_settings for select using (public.is_admin());
create policy settings_write_admin on public.app_settings for all using (public.is_admin()) with check (public.is_admin());
-- rate_limits: no policies => only the service role (server code) can touch it.

-- Views: publish counts to everyone, but only for published games.
alter view public.release_recommendation_counts owner to postgres;
alter view public.game_recommendation_totals owner to postgres;
grant select on public.release_recommendation_counts to anon, authenticated;
grant select on public.game_recommendation_totals to anon, authenticated;
