# RetroVault (Stage 2 of 7)

Retro game discovery and recommendation site. It is **not** an emulator and distributes no ROMs, BIOS files or game downloads.

## Setup
1. `cp .env.example .env.local` and fill in your Supabase URL and anon key (service-role key stays server-only).
2. Create a Supabase project, then run `supabase/migrations/0001_schema.sql`, `0002_security.sql`, `0003_seed_reference.sql`, `0004_rankings.sql` in order (SQL editor, or `supabase db push`).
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

## Status
Stage 1 and 2 are written but **not run**: the build environment had no network, so `npm install`, `typecheck`, `test`, the SQL migrations and Supabase auth flows are all untested. Run the commands above first and fix anything they report.

## Needs external configuration
Supabase project (required now); ScreenScraper developer + user credentials and optional EmuMovies credentials (Stage 6). Without them, manual entry is the fallback.
