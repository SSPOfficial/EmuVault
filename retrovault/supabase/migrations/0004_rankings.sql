-- Stage 2: featured flag + ranking functions that power homepage collections and game pages.
alter table public.games add column if not exists featured boolean not null default false;
create index if not exists games_featured_idx on public.games (featured) where featured;

create type public.game_card as (
  game_id bigint, slug text, title text, release_year smallint, developer text,
  cover_url text, recommenders int, platforms text[], date_added timestamptz
);

-- list_games: one ranking engine for every collection.
--   * Only published games are returned (functions are SECURITY DEFINER so counts are complete
--     even though recommendation rows are private under RLS; no voter identities are returned).
--   * recommenders = COUNT(DISTINCT user_id) over the releases in scope, so a user who recommends
--     several releases of one game counts once. When a platform/manufacturer filter is set, only
--     releases on those platforms count ("Most Recommended by Console").
--   * p_since limits to recommendations created at/after that time (trending).
--   * Deterministic tie-break: recommenders desc, title asc, game id asc.
--   * year/decade filter on the game's original release year.
create or replace function public.list_games(
  p_genre text default null, p_platform text default null, p_manufacturer text default null,
  p_year int default null, p_decade int default null, p_since timestamptz default null,
  p_sort text default 'most_recommended', p_min_recs int default 0, p_max_recs int default null,
  p_limit int default 20, p_offset int default 0
) returns setof public.game_card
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
      and (p_genre is null or exists (
            select 1 from game_genres gg join genres ge on ge.id = gg.genre_id
            where gg.game_id = g.id and ge.slug = p_genre))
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
         g.date_added
  from counts c
  join games g on g.id = c.game_id
  where c.recs >= p_min_recs and (p_max_recs is null or c.recs <= p_max_recs)
  order by
    case when p_sort = 'recently_added' then g.date_added end desc nulls last,
    case when p_sort in ('most_recommended', 'trending') then c.recs end desc nulls last,
    g.title asc, g.id asc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

-- similar_games: games sharing the most genres with the given game, then by recommenders.
create or replace function public.similar_games(p_game_id bigint, p_limit int default 12)
returns setof public.game_card
language sql stable security definer set search_path = public as $$
  with shared as (
    select gg2.game_id, count(*)::int as shared_genres
    from game_genres gg1
    join game_genres gg2 on gg2.genre_id = gg1.genre_id and gg2.game_id <> gg1.game_id
    where gg1.game_id = p_game_id
    group by gg2.game_id
  )
  select g.id, g.slug, g.title, g.release_year, g.developer,
         (select m.url from media m where m.game_id = g.id and m.kind = 'cover' order by m.id limit 1),
         coalesce(t.recommenders, 0),
         coalesce((select array_agg(distinct p2.name order by p2.name)
                   from game_releases r2 join platforms p2 on p2.id = r2.platform_id
                   where r2.game_id = g.id), '{}'),
         g.date_added
  from shared s
  join games g on g.id = s.game_id and g.status = 'published'
  left join game_recommendation_totals t on t.game_id = g.id
  order by s.shared_genres desc, coalesce(t.recommenders, 0) desc, g.title asc, g.id asc
  limit least(greatest(p_limit, 1), 50)
$$;

grant execute on function public.list_games(text,text,text,int,int,timestamptz,text,int,int,int,int) to anon, authenticated;
grant execute on function public.similar_games(bigint,int) to anon, authenticated;
