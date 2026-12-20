# RetroVault (Stage 3 of 7)

Retro game discovery and recommendation site. It is **not** an emulator and distributes no ROMs, BIOS files or game downloads.

## Setup
1. `cp .env.example .env.local` and fill in your Supabase URL and anon key (service-role key stays server-only).
2. Create a Supabase project, then run `supabase/migrations/0001_schema.sql`, `0002_security.sql`, `0003_seed_reference.sql`, `0004_rankings.sql`, `0005_recommendations.sql` in order (SQL editor, or `supabase db push`).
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

## Status
Stages 1 to 3 are written but **not run**: the build environment had no network, so `npm install`, `typecheck`, `test`, the SQL migrations and Supabase auth flows are all untested. Run the commands above first and fix anything they report.

## Needs external configuration
Supabase project (required now); ScreenScraper developer + user credentials and optional EmuMovies credentials (Stage 6). Without them, manual entry is the fallback.
