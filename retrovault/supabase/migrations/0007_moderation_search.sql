-- Stage 5: atomic game saving, duplicate detection, role management, global search.
-- Moderator/admin functions check the CALLER's role inside the database (auth.uid()), so they are safe
-- even if someone calls the API directly. Hiding buttons in the UI is never the only protection.

create or replace function public.slugify(p text) returns text
language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]+', '-', 'g'))
$$;

-- save_game: create (p_game_id null) or update a game with genres, tags, alternate titles, releases and media
-- in ONE transaction. Any failure rolls everything back.
-- Update semantics: genres, tags, alternate titles and media are replaced; releases are upserted by
-- (platform, region) and never deleted here, so existing recommendations are never lost by an edit.
create or replace function public.save_game(p_payload jsonb, p_game_id bigint default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id bigint; v_slug text; v_base text; n int := 1;
  v_title text := trim(coalesce(p_payload ->> 'title', ''));
  v_status game_status := coalesce(nullif(p_payload ->> 'status', ''), 'draft')::game_status;
  v_provider text := nullif(trim(coalesce(p_payload ->> 'metadata_provider', '')), '');
  el jsonb; v_text text; v_pid bigint; v_gid bigint;
begin
  if not public.is_moderator() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_title = '' then raise exception 'title_required' using errcode = '22023'; end if;

  if p_game_id is null then
    v_base := coalesce(nullif(public.slugify(p_payload ->> 'slug'), ''), nullif(public.slugify(v_title), ''), 'game');
    v_slug := v_base;
    while exists (select 1 from games where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
    insert into games (slug, title, description, original_release_date, developer, publisher, multiplayer, single_player,
                       local_coop, difficulty, session_length, metadata_provider, metadata_provider_id, status, featured, created_by)
    values (v_slug, v_title, nullif(trim(p_payload ->> 'description'), ''), nullif(p_payload ->> 'original_release_date', '')::date,
            nullif(trim(p_payload ->> 'developer'), ''), nullif(trim(p_payload ->> 'publisher'), ''),
            coalesce(nullif(p_payload ->> 'multiplayer', ''), 'unknown')::tri_state,
            coalesce(nullif(p_payload ->> 'single_player', ''), 'unknown')::tri_state,
            coalesce(nullif(p_payload ->> 'local_coop', ''), 'unknown')::tri_state,
            coalesce(nullif(p_payload ->> 'difficulty', ''), 'unknown')::difficulty_level,
            coalesce(nullif(p_payload ->> 'session_length', ''), 'unknown')::session_length,
            v_provider, nullif(trim(coalesce(p_payload ->> 'metadata_provider_id', '')), ''),
            v_status, coalesce((p_payload ->> 'featured')::boolean, false), v_uid)
    returning id into v_id;
  else
    update games set
      title = v_title, description = nullif(trim(p_payload ->> 'description'), ''),
      original_release_date = nullif(p_payload ->> 'original_release_date', '')::date,
      developer = nullif(trim(p_payload ->> 'developer'), ''), publisher = nullif(trim(p_payload ->> 'publisher'), ''),
      multiplayer = coalesce(nullif(p_payload ->> 'multiplayer', ''), 'unknown')::tri_state,
      single_player = coalesce(nullif(p_payload ->> 'single_player', ''), 'unknown')::tri_state,
      local_coop = coalesce(nullif(p_payload ->> 'local_coop', ''), 'unknown')::tri_state,
      difficulty = coalesce(nullif(p_payload ->> 'difficulty', ''), 'unknown')::difficulty_level,
      session_length = coalesce(nullif(p_payload ->> 'session_length', ''), 'unknown')::session_length,
      metadata_provider = v_provider, metadata_provider_id = nullif(trim(coalesce(p_payload ->> 'metadata_provider_id', '')), ''),
      status = v_status, featured = coalesce((p_payload ->> 'featured')::boolean, false), updated_at = now()
    where id = p_game_id returning id into v_id;
    if v_id is null then raise exception 'game_not_found' using errcode = 'P0002'; end if;
  end if;

  delete from game_genres where game_id = v_id;
  for v_text in select jsonb_array_elements_text(coalesce(p_payload -> 'genres', '[]')) loop
    select id into v_gid from genres where slug = v_text;
    if v_gid is null then raise exception 'unknown_genre:%', v_text using errcode = '22023'; end if;
    insert into game_genres (game_id, genre_id) values (v_id, v_gid) on conflict do nothing;
  end loop;

  delete from game_tags where game_id = v_id;
  for v_text in select jsonb_array_elements_text(coalesce(p_payload -> 'tags', '[]')) loop
    if public.slugify(v_text) = '' then continue; end if;
    insert into tags (slug, name) values (public.slugify(v_text), trim(v_text)) on conflict (slug) do nothing;
    insert into game_tags (game_id, tag_id) select v_id, id from tags where slug = public.slugify(v_text) on conflict do nothing;
  end loop;

  delete from game_titles where game_id = v_id;
  for v_text in select jsonb_array_elements_text(coalesce(p_payload -> 'alt_titles', '[]')) loop
    if trim(v_text) <> '' and lower(trim(v_text)) <> lower(v_title) then
      insert into game_titles (game_id, title) values (v_id, trim(v_text)) on conflict do nothing;
    end if;
  end loop;

  for el in select * from jsonb_array_elements(coalesce(p_payload -> 'releases', '[]')) loop
    select id into v_pid from platforms where slug = el ->> 'platform_slug';
    if v_pid is null then raise exception 'unknown_platform:%', coalesce(el ->> 'platform_slug', '') using errcode = '22023'; end if;
    insert into game_releases (game_id, platform_id, regional_title, release_date, region, release_type, metadata_source, metadata_source_id)
    values (v_id, v_pid, nullif(trim(coalesce(el ->> 'regional_title', '')), ''), nullif(el ->> 'release_date', '')::date,
            coalesce(nullif(trim(el ->> 'region'), ''), 'unknown'), coalesce(nullif(el ->> 'release_type', ''), 'original')::release_type,
            nullif(el ->> 'metadata_source', ''), nullif(el ->> 'metadata_source_id', ''))
    on conflict (game_id, platform_id, region) do update set
      regional_title = excluded.regional_title, release_date = excluded.release_date, release_type = excluded.release_type;
  end loop;

  if v_status = 'published' and not exists (select 1 from game_releases where game_id = v_id) then
    raise exception 'release_required' using errcode = '22023';
  end if;

  delete from media where game_id = v_id;
  for el in select * from jsonb_array_elements(coalesce(p_payload -> 'media', '[]')) loop
    insert into media (game_id, kind, url, provider, attribution, license_note)
    values (v_id, (el ->> 'kind')::media_kind, el ->> 'url', coalesce(nullif(el ->> 'provider', ''), 'manual'),
            nullif(el ->> 'attribution', ''), nullif(el ->> 'license_note', ''));
  end loop;

  insert into import_logs (actor_id, provider, action, game_id, detail)
  values (v_uid, coalesce(v_provider, 'manual'), case when p_game_id is null then 'manual_create' else 'manual_update' end,
          v_id, jsonb_build_object('title', v_title, 'status', v_status));
  return v_id;
end $$;

-- find_duplicate_games: moderators only (it can reveal drafts). Matches by provider ID, normalised title, or similar title.
create or replace function public.find_duplicate_games(
  p_title text, p_provider text default null, p_provider_id text default null, p_exclude_id bigint default null
) returns table (game_id bigint, slug text, title text, status game_status, release_year smallint, platforms text[], reason text, match_score real)
language plpgsql stable security definer set search_path = public, extensions as $$
declare v_norm text := trim(regexp_replace(lower(coalesce(p_title, '')), '[^a-z0-9]+', ' ', 'g'));
begin
  if not public.is_moderator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select g.id, g.slug, g.title, g.status, g.release_year,
           coalesce((select array_agg(distinct p.name order by p.name) from game_releases r join platforms p on p.id = r.platform_id where r.game_id = g.id), '{}'),
           case when p_provider is not null and g.metadata_provider = p_provider and g.metadata_provider_id = p_provider_id then 'same provider ID'
                when trim(regexp_replace(lower(g.title), '[^a-z0-9]+', ' ', 'g')) = v_norm then 'same title'
                else 'similar title' end,
           similarity(g.title, p_title)
    from games g
    where (p_exclude_id is null or g.id <> p_exclude_id)
      and ((p_provider is not null and p_provider_id is not null and g.metadata_provider = p_provider and g.metadata_provider_id = p_provider_id)
        or trim(regexp_replace(lower(g.title), '[^a-z0-9]+', ' ', 'g')) = v_norm
        or similarity(g.title, p_title) >= 0.5)
    order by 8 desc, g.title limit 10;
end $$;

-- Admin only. Admins cannot change their own role (prevents locking everyone out).
create or replace function public.set_user_role(p_user uuid, p_role user_role) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot_change_own_role' using errcode = '22023'; end if;
  update profiles set role = p_role where id = p_user;
  if not found then raise exception 'user_not_found' using errcode = 'P0002'; end if;
end $$;

-- Global search over title, alternate titles, developer, publisher, genre and console.
-- Partial matching (substring + trigram similarity); relevance: exact title > title prefix > title contains
-- > alternate title > developer/publisher > genre/console; ties by recommenders, title, id. Published games only.
create or replace function public.search_games(p_query text, p_limit int default 24, p_offset int default 0)
returns table (game_id bigint, slug text, title text, release_year smallint, developer text, cover_url text,
               recommenders int, platforms text[], date_added timestamptz, total_count bigint, score real)
language sql stable security definer set search_path = public, extensions as $$
  with q as (
    select trim(p_query) as raw,
           replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') as esc
  ), s as (
    select g.id,
      (case when lower(g.title) = lower(q.raw) then 10 when g.title ilike q.esc || '%' then 6 when g.title ilike '%' || q.esc || '%' then 4 else 0 end
       + similarity(g.title, q.raw) * 3
       + coalesce((select max(case when t.title ilike q.esc || '%' then 3 when t.title ilike '%' || q.esc || '%' then 2 else 0 end
                              + similarity(t.title, q.raw)) from game_titles t where t.game_id = g.id), 0)
       + case when g.developer ilike '%' || q.esc || '%' then 1.5 else 0 end
       + case when g.publisher ilike '%' || q.esc || '%' then 1.2 else 0 end
       + case when exists (select 1 from game_genres gg join genres ge on ge.id = gg.genre_id where gg.game_id = g.id and ge.name ilike '%' || q.esc || '%') then 1 else 0 end
       + case when exists (select 1 from game_releases r join platforms p on p.id = r.platform_id where r.game_id = g.id and (p.name ilike '%' || q.esc || '%' or p.slug ilike '%' || q.esc || '%')) then 1 else 0 end
      )::real as score,
      (g.title ilike '%' || q.esc || '%' or similarity(g.title, q.raw) > 0.3
       or exists (select 1 from game_titles t where t.game_id = g.id and (t.title ilike '%' || q.esc || '%' or similarity(t.title, q.raw) > 0.3))
       or g.developer ilike '%' || q.esc || '%' or g.publisher ilike '%' || q.esc || '%'
       or exists (select 1 from game_genres gg join genres ge on ge.id = gg.genre_id where gg.game_id = g.id and ge.name ilike '%' || q.esc || '%')
       or exists (select 1 from game_releases r join platforms p on p.id = r.platform_id where r.game_id = g.id and (p.name ilike '%' || q.esc || '%' or p.slug ilike '%' || q.esc || '%'))
      ) as matched
    from games g, q
    where g.status = 'published' and length(q.raw) >= 2
  )
  select g.id, g.slug, g.title, g.release_year, g.developer,
         (select m.url from media m where m.game_id = g.id and m.kind = 'cover' order by m.id limit 1),
         coalesce(t.recommenders, 0),
         coalesce((select array_agg(distinct p2.name order by p2.name) from game_releases r2 join platforms p2 on p2.id = r2.platform_id where r2.game_id = g.id), '{}'),
         g.date_added, count(*) over (), s.score
  from s join games g on g.id = s.id left join game_recommendation_totals t on t.game_id = g.id
  where s.matched
  order by s.score desc, coalesce(t.recommenders, 0) desc, g.title asc, g.id asc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

revoke execute on function public.save_game(jsonb, bigint) from public, anon;
revoke execute on function public.find_duplicate_games(text, text, text, bigint) from public, anon;
revoke execute on function public.set_user_role(uuid, user_role) from public, anon;
grant execute on function public.save_game(jsonb, bigint) to authenticated;
grant execute on function public.find_duplicate_games(text, text, text, bigint) to authenticated;
grant execute on function public.set_user_role(uuid, user_role) to authenticated;
grant execute on function public.search_games(text, int, int) to anon, authenticated;
