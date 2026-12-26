-- Ripstorm on Neon. Run once in the Neon SQL editor, then run the invite lines from `node tools/invites.mjs`.
-- Only the Worker connects, with DATABASE_URL as a secret. The browser never holds a database key.
create table if not exists invites (code_hash text primary key, used_at timestamptz);
create table if not exists players (id uuid primary key default gen_random_uuid(), name text not null, pass text not null, salt text not null, invite text unique references invites(code_hash), created timestamptz not null default now());
create unique index if not exists players_name on players (lower(name));
create table if not exists saves (player uuid primary key references players(id) on delete cascade, data jsonb not null, updated timestamptz not null default now());
create table if not exists matches (id bigserial primary key, room text, a uuid references players(id) on delete set null, b uuid references players(id) on delete set null, winner uuid references players(id) on delete set null, rounds jsonb, score_a smallint, score_b smallint, match_key text, created timestamptz not null default now());
alter table matches add column if not exists score_a smallint;
alter table matches add column if not exists score_b smallint;
alter table matches add column if not exists match_key text;
create unique index if not exists matches_key on matches(match_key);
-- Nobody but the owner role reads these tables: no public role, no Data API.
revoke all on invites, players, saves, matches from public;
