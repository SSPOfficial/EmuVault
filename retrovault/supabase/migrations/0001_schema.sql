-- RetroVault schema. Run in order: 0001 (schema), 0002 (security/RLS), 0003 (seed platforms/genres).
create extension if not exists pg_trgm;
create extension if not exists citext;

create type user_role as enum ('user', 'moderator', 'admin');
create type media_kind as enum ('cover', 'screenshot', 'background');
create type release_type as enum ('original', 'port', 'remaster', 'remake', 'different_version');
create type game_status as enum ('draft', 'published');
create type tri_state as enum ('yes', 'no', 'unknown');
create type difficulty_level as enum ('easy', 'medium', 'hard', 'unknown');
create type session_length as enum ('short', 'medium', 'long', 'unknown');

-- Users: one profile per auth.users row. Visitors have no row (not signed in).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext not null unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  avatar_url text,
  role user_role not null default 'user',
  created_at timestamptz not null default now()
);

create table public.platforms (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null unique,
  manufacturer text not null,
  generation smallint,
  release_year smallint,
  category text not null default 'console', -- console | handheld | computer | arcade
  screenscraper_system_id integer,           -- filled in Stage 6 from provider docs
  created_at timestamptz not null default now()
);

create table public.games (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  description text,
  original_release_date date,
  release_year smallint generated always as (extract(year from original_release_date)::smallint) stored,
  developer text,
  publisher text,
  -- Unknown metadata is stored as NULL / 'unknown', never guessed.
  multiplayer tri_state not null default 'unknown',
  single_player tri_state not null default 'unknown',
  local_coop tri_state not null default 'unknown',
  difficulty difficulty_level not null default 'unknown',
  session_length session_length not null default 'unknown',
  metadata_provider text,
  metadata_provider_id text,
  status game_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  date_added timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (metadata_provider, metadata_provider_id)
);
create index games_title_trgm on public.games using gin (title gin_trgm_ops);
create index games_developer_trgm on public.games using gin (developer gin_trgm_ops);
create index games_publisher_trgm on public.games using gin (publisher gin_trgm_ops);
create index games_year_idx on public.games (release_year);
create index games_status_added_idx on public.games (status, date_added desc);

create table public.game_titles ( -- alternate titles, for search
  id bigint generated always as identity primary key,
  game_id bigint not null references public.games (id) on delete cascade,
  title text not null,
  unique (game_id, title)
);
create index game_titles_trgm on public.game_titles using gin (title gin_trgm_ops);

create table public.genres (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null unique
);
create table public.tags (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null unique
);
create table public.game_genres (
  game_id bigint not null references public.games (id) on delete cascade,
  genre_id bigint not null references public.genres (id) on delete cascade,
  primary key (game_id, genre_id)
);
create index game_genres_genre_idx on public.game_genres (genre_id);
create table public.game_tags (
  game_id bigint not null references public.games (id) on delete cascade,
  tag_id bigint not null references public.tags (id) on delete cascade,
  primary key (game_id, tag_id)
);
create index game_tags_tag_idx on public.game_tags (tag_id);

-- One game identity, many platform releases. Recommendations attach to releases.
create table public.game_releases (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.games (id) on delete cascade,
  platform_id bigint not null references public.platforms (id),
  regional_title text,
  release_date date,
  release_year smallint generated always as (extract(year from release_date)::smallint) stored,
  region text not null default 'unknown', -- e.g. NA, EU, JP, WORLD, unknown
  release_type release_type not null default 'original',
  metadata_source text,
  metadata_source_id text,
  unique (game_id, platform_id, region),
  unique (metadata_source, metadata_source_id)
);
create index game_releases_platform_idx on public.game_releases (platform_id);
create index game_releases_game_idx on public.game_releases (game_id);
create index game_releases_year_idx on public.game_releases (release_year);

create table public.media (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.games (id) on delete cascade,
  release_id bigint references public.game_releases (id) on delete cascade,
  kind media_kind not null,
  url text not null check (url ~ '^https://'),
  provider text not null default 'manual',
  attribution text,
  license_note text, -- usage restrictions recorded at import time
  created_at timestamptz not null default now()
);
create index media_game_idx on public.media (game_id, kind);

create table public.recommendations (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  release_id bigint not null references public.game_releases (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, release_id) -- duplicate voting prevented at the database level
);
create index recommendations_release_idx on public.recommendations (release_id, created_at);
create index recommendations_user_idx on public.recommendations (user_id, created_at desc);
create index recommendations_created_idx on public.recommendations (created_at);

create table public.favourite_platforms (
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform_id bigint not null references public.platforms (id) on delete cascade,
  primary key (user_id, platform_id)
);
create table public.favourite_genres (
  user_id uuid not null references public.profiles (id) on delete cascade,
  genre_id bigint not null references public.genres (id) on delete cascade,
  primary key (user_id, genre_id)
);

create table public.import_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  provider text not null,
  action text not null,      -- search | import | error
  game_id bigint references public.games (id) on delete set null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.rate_limits ( -- used by server code for sensitive actions
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (user_id, action, window_start)
);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Recommendation counts per release (views run with the owner's rights so voter identities stay private).
create view public.release_recommendation_counts as
  select r.id as release_id, r.game_id, r.platform_id,
         count(rec.id)::int as recommendations
  from public.game_releases r
  left join public.recommendations rec on rec.release_id = r.id
  group by r.id;

-- Game-level total = DISTINCT recommending users across all releases of the game.
-- A user who recommends both the SNES and GBA release counts once, so combined
-- rankings never double-count. See README "Recommendation aggregation".
create view public.game_recommendation_totals as
  select g.id as game_id,
         count(distinct rec.user_id)::int as recommenders
  from public.games g
  left join public.game_releases r on r.game_id = g.id
  left join public.recommendations rec on rec.release_id = r.id
  group by g.id;
