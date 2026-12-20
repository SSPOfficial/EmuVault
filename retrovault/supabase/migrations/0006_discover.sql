-- Stage 4: full-featured discovery function, pagination totals, and facet counts.

-- discover_games supersedes the ranking logic in list_games (which becomes a thin wrapper below).
--   * Same counting rules as before: DISTINCT recommending users over the releases in scope.
--   * Unknown metadata is filterable as the literal 'unknown' (never guessed).
--   * total_count is the number of matching games before LIMIT, for pagination.
--   * Deterministic ordering: chosen sort, then title, then id.
create or replace function public.discover_games(
  p_genre text default null, p_platform text default null, p_manufacturer text default null,
  p_year int default null, p_decade int default null,
  p_developer text default null, p_publisher text default null, p_tag text default null,
  p_multiplayer text default null, p_single_player text default null, p_local_coop text default null,
  p_difficulty text default null, p_session_length text default null,
  p_since timestamptz default null, p_sort text default 'most_recommended',
  p_min_recs int default 0, p_max_recs int default null,
  p_limit int default 24, p_offset int default 0
) returns table (
  game_id bigint, slug text, title text, release_year smallint, developer text,
  cover_url text, recommenders int, platforms text[], date_added timestamptz, total_count bigint
)
language sql stable security definer set search_path = public as $$
  with scoped as (
    select g.id as game_id, r.id as release_id
    from games g
    join game_releases r on r.game_id = g.id
    join platforms p on p.id = r.platform_id
    where g.status = 'published'
      and (p_platform is null or p.slug = p_platform)
      and (p_manufacturer is null or p.manufacturer = p_manufacturer)
      and (p_year is null or g.release_year = p_year)
      and (p_decade is null or g.release_year between p_decade and p_decade + 9)
      and (p_developer is null or g.developer ilike '%' || p_developer || '%')
      and (p_publisher is null or g.publisher ilike '%' || p_publisher || '%')
      and (p_multiplayer is null or g.multiplayer::text = p_multiplayer)
      and (p_single_player is null or g.single_player::text = p_single_player)
      and (p_local_coop is null or g.local_coop::text = p_local_coop)
      and (p_difficulty is null or g.difficulty::text = p_difficulty)
      and (p_session_length is null or g.session_length::text = p_session_length)
      and (p_genre is null or exists (
            select 1 from game_genres gg join genres ge on ge.id = gg.genre_id
            where gg.game_id = g.id and ge.slug = p_genre))
      and (p_tag is null or exists (
            select 1 from game_tags gt join tags t on t.id = gt.tag_id
            where gt.game_id = g.id and t.slug = p_tag))
  ), counts as (
    select s.game_id,
           count(distinct rec.user_id) filter (where p_since is null or rec.created_at >= p_since)::int as recs
    from scoped s
    left join recommendations rec on rec.release_id = s.release_id
    group by s.game_id
  )
  select g.id, g.slug, g.title, g.release_year, g.developer,
         (select m.url from media m where m.game_id = g.id and m.kind = 'cover' order by m.id limit 1),
         c.recs,
         coalesce((select array_agg(distinct p2.name order by p2.name)
                   from game_releases r2 join platforms p2 on p2.id = r2.platform_id
                   where r2.game_id = g.id), '{}'),
         g.date_added,
         count(*) over ()
  from counts c
  join games g on g.id = c.game_id
  where c.recs >= p_min_recs and (p_max_recs is null or c.recs <= p_max_recs)
  order by
    case when p_sort = 'recently_added' then g.date_added end desc nulls last,
    case when p_sort = 'newest' then g.original_release_date end desc nulls last,
    case when p_sort = 'oldest' then g.original_release_date end asc nulls last,
    case when p_sort in ('most_recommended', 'trending') then c.recs end desc nulls last,
    g.title asc, g.id asc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

create or replace function public.list_games(
  p_genre text default null, p_platform text default null, p_manufacturer text default null,
  p_year int default null, p_decade int default null, p_since timestamptz default null,
  p_sort text default 'most_recommended', p_min_recs int default 0, p_max_recs int default null,
  p_limit int default 20, p_offset int default 0
) returns setof public.game_card
language sql stable security definer set search_path = public as $$
  select d.game_id, d.slug, d.title, d.release_year, d.developer, d.cover_url, d.recommenders, d.platforms, d.date_added
  from public.discover_games(
    p_genre => p_genre, p_platform => p_platform, p_manufacturer => p_manufacturer,
    p_year => p_year, p_decade => p_decade, p_since => p_since, p_sort => p_sort,
    p_min_recs => p_min_recs, p_max_recs => p_max_recs, p_limit => p_limit, p_offset => p_offset) d
$$;

-- Facet counts (published games only) for filter menus and index pages.
create or replace function public.available_years() returns table (release_year int, games int)
language sql stable security definer set search_path = public as $$
  select g.release_year::int, count(*)::int from games g
  where g.status = 'published' and g.release_year is not null
  group by g.release_year order by g.release_year desc
$$;

create or replace function public.genre_counts() returns table (slug text, name text, games int)
language sql stable security definer set search_path = public as $$
  select ge.slug, ge.name, (count(distinct g.id))::int
  from genres ge
  left join game_genres gg on gg.genre_id = ge.id
  left join games g on g.id = gg.game_id and g.status = 'published'
  group by ge.id order by ge.name
$$;

create or replace function public.platform_counts()
returns table (slug text, name text, manufacturer text, category text, platform_year smallint, generation smallint, games int)
language sql stable security definer set search_path = public as $$
  select p.slug, p.name, p.manufacturer, p.category, p.release_year, p.generation, (count(distinct g.id))::int
  from platforms p
  left join game_releases r on r.platform_id = p.id
  left join games g on g.id = r.game_id and g.status = 'published'
  group by p.id order by p.manufacturer, p.release_year nulls last, p.name
$$;

grant execute on function public.discover_games(text,text,text,int,int,text,text,text,text,text,text,text,text,timestamptz,text,int,int,int,int) to anon, authenticated;
grant execute on function public.list_games(text,text,text,int,int,timestamptz,text,int,int,int,int) to anon, authenticated;
grant execute on function public.available_years() to anon, authenticated;
grant execute on function public.genre_counts() to anon, authenticated;
grant execute on function public.platform_counts() to anon, authenticated;
