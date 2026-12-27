-- Tables for the BAC draft room.
--
-- Browsers never read or write these tables. Row-level security is on with no
-- policies, and all table permissions are removed. The only way in is through
-- the functions in 0002_functions.sql.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.drafts (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 40),
  name               text not null check (length(name) between 1 and 60),
  status             text not null default 'signup' check (status in ('signup', 'live', 'paused', 'done')),
  squad_size         int  not null default 9  check (squad_size between 2 and 20), -- includes the captain
  first_pick_seconds int  not null default 30 check (first_pick_seconds between 5 and 300),
  pick_seconds       int  not null default 15 check (pick_seconds between 5 and 300),
  reactions_on       boolean not null default true,
  current_pick       int,
  turn_starts_at     timestamptz, -- the clock starts here, after the reveal of the previous pick
  turn_ends_at       timestamptz,
  paused_ms          int,         -- time left on the clock while paused
  version            bigint not null default 1, -- goes up on every change
  created_at         timestamptz not null default now()
);

create table public.players (
  id         uuid primary key default gen_random_uuid(),
  draft_id   uuid not null references public.drafts on delete cascade,
  name       text not null check (length(name) between 2 and 60),
  position   text not null check (position in ('Forward', 'Midfield', 'Defense', 'GK')),
  position2  text check (position2 in ('Forward', 'Midfield', 'Defense', 'GK') and position2 <> position),
  skill      text not null check (skill in ('casual', 'intermediate', 'advanced')),
  nickname   text check (length(nickname) between 1 and 30),
  fun_fact   text check (length(fun_fact) between 1 and 140),
  status     text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now()
);
create unique index players_one_name_per_draft on public.players (draft_id, lower(name));

create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  draft_id    uuid not null references public.drafts on delete cascade,
  slot        int  not null check (slot between 1 and 10),
  name        text not null check (length(name) between 1 and 30),
  colour      text not null check (colour ~ '^#[0-9a-f]{6}$'),
  captain_id  uuid unique references public.players,
  draft_order int,
  unique (draft_id, slot)
);

-- Every row is created when the draft starts; player_id is filled in as picks happen.
create table public.picks (
  draft_id  uuid not null references public.drafts on delete cascade,
  pick_no   int  not null check (pick_no >= 1),
  team_id   uuid not null references public.teams on delete cascade,
  player_id uuid references public.players,
  picked_by text check (picked_by in ('captain', 'admin', 'auto')),
  picked_at timestamptz,
  primary key (draft_id, pick_no),
  unique (draft_id, player_id),
  check ((player_id is null) = (picked_by is null))
);

-- Secret links. team_id is null for the admin link.
create table public.links (
  id       uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts on delete cascade,
  team_id  uuid unique references public.teams on delete cascade,
  secret   text not null unique
);
create unique index links_one_admin_per_draft on public.links (draft_id) where team_id is null;

create table public.wishlists (
  team_id   uuid not null references public.teams on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  rank      int  not null,
  primary key (team_id, player_id)
);

do $$
declare t text;
begin
  foreach t in array array['drafts', 'players', 'teams', 'picks', 'links', 'wishlists'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
