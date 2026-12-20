# RetroVault (Stage 5 of 7)

Retro game discovery and recommendation site. It is **not** an emulator and distributes no ROMs, BIOS files or game downloads.

## Setup
1. `cp .env.example .env.local` and fill in your Supabase URL and anon key (service-role key stays server-only).
2. Create a Supabase project, then run `supabase/migrations/0001_schema.sql`, `0002_security.sql`, `0003_seed_reference.sql`, `0004_rankings.sql`, `0005_recommendations.sql`, `0006_discover.sql`, `0007_moderation_search.sql` in order (SQL editor, or `supabase db push`).
3. In Supabase Auth settings, add `http://localhost:3000/auth/callback` as a redirect URL.
4. `npm install && npm run dev`
5. Make yourself admin after signing up (SQL editor runs as service role, so the role guard allows it):
   `update public.profiles set role = 'admin' where username = 'your_username';`

## Commands
`npm run typecheck` · `npm test` · `npm run build`

## Security model
- Roles: visitor (no session), user, moderator, admin. Checked server-side (`requireRole`) **and** in Postgres RLS (`is_moderator()`, `is_admin()`).
- A trigger blocks non-admins from changing roles, so profile updates can't self-promote.
- `UNIQUE (user_id, release_id)` on `recommendations` prevents duplicate votes at the database level; RLS lets users see and delete only their own rows.
- Secrets are read from server-only env vars; only the anon key is public.

## Recommendation aggregation
- Votes attach to a **release** (game + platform + region). Per-release counts: `release_recommendation_counts`.
- A game's combined total is `COUNT(DISTINCT user_id)` over all its releases (`game_recommendation_totals`), so a user who recommends both the SNES and GBA versions counts once and combined rankings never double-count.
- `release_type` (original, port, remaster, remake, different_version) lets later stages decide which releases roll up into the main game identity.

## Stage 2: collections and game pages
- Every homepage row calls the `list_games` SQL function with filters from `src/lib/collections.ts`; no ranking is hardcoded. Rows with no matching games are hidden, and an empty catalogue shows an empty state.
- Ranking rows require at least 1 recommendation; "Recently Added" does not. Ties break by title then id.
- "Hidden Gems" is provisional: 1 to 10 distinct recommenders (`HIDDEN_GEM_MAX`).
- "Popular PlayStation/Nintendo/Sega" filter by platform manufacturer (PlayStation includes PSP and Vita). Platform and manufacturer filters count only recommendations on those releases.
- Year/decade filters use the game's original release year.
- "Featured" uses `games.featured`, which moderators will set in Stage 5.
- Game pages show per-release counts and the de-duplicated total. The recommend button is Stage 3.

## Stage 3: recommendations and rankings
- The only write path is the `set_recommendation(release_id, recommend)` SQL function (called by a server action). It requires sign-in, only accepts published games, is idempotent, and allows 30 calls per user per minute. `UNIQUE(user_id, release_id)` and RLS back it up, so repeated clicks or direct API calls cannot inflate counts.
- Pages: `/trending` (week or month), `/hidden-gems`, `/my-recommendations` (history and removal). Recommend buttons sit on each version of a game page.
- Rankings available through `list_games`: all-time, trending (any period), by console, genre, year, decade, and combinations. Genre/console/year/decade pages arrive in Stage 4.
- `0005` also contains the table privilege grants that were needed on Supabase.

### Database tests
`npm run test:db` runs real-Postgres tests of voting, duplicates, ranking changes, tie-breaks, platform/year/decade filters, trending windows, rate limiting and RLS. Set `TEST_DATABASE_URL` to a **throwaway** Postgres database (its public and auth schemas are dropped and rebuilt). Without it these tests are skipped. Example: `docker run -e POSTGRES_PASSWORD=pw -p 5433:5432 postgres:16` then `TEST_DATABASE_URL=postgres://postgres:pw@localhost:5433/postgres npm run test:db`.

## Stage 4: browsing and discovery
- `discover_games` (migration 0006) is the one engine behind every browse page. Filters: console, manufacturer, genre, year, decade, developer, publisher, community tag, single-player, multiplayer, local co-op, difficulty, session length, minimum recommendations. Sorts: most recommended, recently trending (30 days), newest, oldest, alphabetical, recently added. 24 games per page with real pagination.
- Unknown metadata is filterable as `unknown`; games with no release date sort last for newest/oldest.
- Pages: `/discover`, `/genres` and `/genres/[slug]` (all 14 genres), `/consoles` and `/consoles/[slug]`, `/years` and `/years/[year]` (community favourite, hidden gems, consoles, ranked list; one page per year present in the data), `/decades` and `/decades/1990s`. Genre, console, year and decade pages all accept the other filters, so "Best RPGs of the 1990s" or "Best Racing Games of the 2000s" work. A console page counts only recommendations on that console's versions.
- Filter values come from the URL and are validated field by field; invalid ones are ignored.

## Stage 5: moderation, manual entry and search
- **Roles** (visitor, user, moderator, admin) are enforced twice: server code (`requireRole`, per-action guards) and Postgres (RLS plus role checks inside `save_game`, `find_duplicate_games`, `set_user_role`). Calling the API directly gets the same refusals as the UI.
- **/admin** (moderators and up): dashboard with recent import/entry log; game list with draft/published status; add and edit form. Everything saves through `save_game` in one transaction (all or nothing). Editing replaces genres, tags, alternate titles and media, but **never deletes console versions**, so recommendations can't be lost by an edit.
- **Duplicate checking** (provider ID, same normalised title, similar title; shows consoles). The form blocks creating a new game until duplicates are reviewed. If it's the same game on another console, add a version to the existing entry.
- **Artwork rules:** https links only, and each image must record an attribution or licence note. Nothing is fetched or hotlinked automatically.
- **/admin/users and /admin/platforms** (admins only): change roles (never your own) and add consoles/systems.
- **Search** (`/search` and the header box): title, alternate title, developer, publisher, genre and console, with partial matching and relevance ordering (exact > prefix > contains > alternate title > developer/publisher > genre/console, then recommendations). Drafts are never searchable.
- **To become a moderator:** an admin changes your role at /admin/users, or run in the SQL editor: `update public.profiles set role = 'moderator' where username = '...';`
- Not built: provider search/import (Stage 6; the "add a game" steps for searching metadata come with it), a "moderation settings" page (there are no configurable moderation rules yet), deleting games or console versions (unpublish by setting a game to Draft).

## Status
Stages 1 to 5 are written but **not run**: the build environment had no network, so `npm install`, `typecheck`, `test`, the SQL migrations and Supabase auth flows are all untested. Run the commands above first and fix anything they report.

## Needs external configuration
Supabase project (required now); ScreenScraper developer + user credentials and optional EmuMovies credentials (Stage 6). Without them, manual entry is the fallback.
