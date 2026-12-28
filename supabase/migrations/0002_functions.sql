-- All the draft rules. Functions in "public" can be called by the website.
-- Functions in "private" are helpers the website can't reach.
--
-- Anything that changes a draft locks its row first, so two people acting at
-- the same moment are handled one after the other.

------------------------------------------------------------------ helpers

-- Stops with a message people can read, plus a code the website can check.
create function private.fail(p_code text, p_message text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '%', p_message using errcode = 'P0001', hint = p_code;
end $$;

create function private.new_secret() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;

-- Trims, collapses spaces, and turns blank text into null.
create function private.clean(p_text text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(p_text, '\s+', ' ', 'g')), '');
$$;

create function private.to_ms(p_time timestamptz) returns bigint
language sql immutable set search_path = '' as $$
  select round(extract(epoch from p_time) * 1000)::bigint;
$$;

create function private.lock_draft(p_draft_id uuid) returns public.drafts
language plpgsql set search_path = '' as $$
declare d public.drafts;
begin
  select * into d from public.drafts where id = p_draft_id for update;
  return d;
end $$;

-- Checks an admin link and locks its draft.
create function private.admin_draft(p_secret text) returns public.drafts
language plpgsql set search_path = '' as $$
declare v_draft uuid; d public.drafts;
begin
  select draft_id into v_draft from public.links where secret = p_secret and team_id is null;
  if v_draft is null then
    perform private.fail('BAD_LINK', 'This admin link no longer works.');
  end if;
  d := private.lock_draft(v_draft);
  -- The link may have been replaced while we waited for the lock.
  if not exists (select 1 from public.links where secret = p_secret and team_id is null) then
    perform private.fail('BAD_LINK', 'This admin link no longer works.');
  end if;
  return d;
end $$;

-- Checks a captain link and locks its draft. Returns the captain's team.
create function private.captain_team(p_secret text) returns public.teams
language plpgsql set search_path = '' as $$
declare t public.teams;
begin
  select tm.* into t from public.links l join public.teams tm on tm.id = l.team_id where l.secret = p_secret;
  if t.id is not null then
    perform private.lock_draft(t.draft_id);
    select tm.* into t from public.links l join public.teams tm on tm.id = l.team_id where l.secret = p_secret;
  end if;
  if t.id is null then
    perform private.fail('BAD_LINK', 'This captain link no longer works. Ask the admin for a new one.');
  end if;
  return t;
end $$;

create function private.need_signup(d public.drafts) returns void
language plpgsql set search_path = '' as $$
begin
  if d.status <> 'signup' then
    perform private.fail('DRAFT_STARTED', 'The draft has already started.');
  end if;
end $$;

-- Marks the draft as changed and tells every open browser to refresh.
-- The message holds only a version number. If it can't be sent, the change
-- still counts, because browsers also check every few seconds.
create function private.changed(p_draft_id uuid) returns void
language plpgsql set search_path = '' as $$
declare v_slug text; v_version bigint;
begin
  update public.drafts set version = version + 1 where id = p_draft_id
    returning slug, version into v_slug, v_version;
  begin
    perform realtime.send(jsonb_build_object('version', v_version), 'changed', 'draft:' || v_slug, false);
  exception when others then
    raise warning 'Live update not sent: %', sqlerrm;
  end;
end $$;

create function private.pick_clock(d public.drafts, p_pick_no int) returns int
language sql stable set search_path = '' as $$
  select case when p_pick_no <= (select count(*) from public.teams where draft_id = d.id)
    then d.first_pick_seconds else d.pick_seconds end;
$$;

-- Approved players who aren't captains and haven't been picked.
create function private.available(p_draft_id uuid) returns setof uuid
language sql stable set search_path = '' as $$
  select p.id from public.players p
  where p.draft_id = p_draft_id and p.status = 'approved'
    and not exists (select 1 from public.teams t where t.captain_id = p.id)
    and not exists (select 1 from public.picks k where k.draft_id = p_draft_id and k.player_id = p.id);
$$;

-- Puts a pick on the clock after a short lead-in, or on hold if paused.
create function private.begin_turn(d public.drafts, p_pick_no int, p_lead_seconds int) returns void
language plpgsql set search_path = '' as $$
declare v_clock int := private.pick_clock(d, p_pick_no);
        v_start timestamptz := clock_timestamp() + make_interval(secs => p_lead_seconds);
begin
  if d.status = 'paused' then
    update public.drafts set current_pick = p_pick_no, turn_starts_at = null, turn_ends_at = null,
      paused_ms = v_clock * 1000 where id = d.id;
  else
    update public.drafts set current_pick = p_pick_no, turn_starts_at = v_start,
      turn_ends_at = v_start + make_interval(secs => v_clock), paused_ms = null where id = d.id;
  end if;
end $$;

-- Saves the current pick and moves on. The caller has already locked the draft.
create function private.record_pick(d public.drafts, p_player_id uuid, p_by text) returns void
language plpgsql set search_path = '' as $$
declare v_next int;
begin
  if p_player_id is null or p_player_id not in (select private.available(d.id)) then
    perform private.fail('PLAYER_TAKEN', 'That player isn''t available. Pick someone else.');
  end if;

  update public.picks set player_id = p_player_id, picked_by = p_by, picked_at = clock_timestamp()
    where draft_id = d.id and pick_no = d.current_pick;

  select min(pick_no) into v_next from public.picks where draft_id = d.id and player_id is null;
  if v_next is null then
    update public.drafts set status = 'done', current_pick = null, turn_starts_at = null,
      turn_ends_at = null, paused_ms = null where id = d.id;
  else
    perform private.begin_turn(d, v_next, 3); -- 3 seconds to show off the pick
  end if;
  perform private.changed(d.id);
end $$;

-- Gives a team a fresh link. The old one stops working at once.
create function private.replace_link(p_draft_id uuid, p_team_id uuid) returns text
language plpgsql set search_path = '' as $$
declare v_secret text := private.new_secret();
begin
  delete from public.links where draft_id = p_draft_id and team_id is not distinct from p_team_id;
  insert into public.links (draft_id, team_id, secret) values (p_draft_id, p_team_id, v_secret);
  return v_secret;
end $$;

-- Adds or removes teams, from the last one, to reach the wanted number.
create function private.set_team_count(p_draft_id uuid, p_count int) returns void
language plpgsql set search_path = '' as $$
declare i int; v_team uuid;
  v_colours text[] := array['#d6333a', '#3b82f6', '#22a06b', '#e0a526', '#8b5cf6',
                            '#ea6a1f', '#0ea5b7', '#d6478f', '#7a8b2f', '#64748b'];
begin
  if p_count is null or p_count not between 2 and 10 then
    perform private.fail('BAD_INPUT', 'Choose between 2 and 10 teams.');
  end if;
  delete from public.teams where draft_id = p_draft_id and slot > p_count;
  for i in 1..p_count loop
    if not exists (select 1 from public.teams where draft_id = p_draft_id and slot = i) then
      insert into public.teams (draft_id, slot, name, colour)
        values (p_draft_id, i, 'Team ' || chr(64 + i), v_colours[i]) returning id into v_team;
      perform private.replace_link(p_draft_id, v_team);
    end if;
  end loop;
end $$;

-- Run this in the Supabase dashboard to make a new draft. It returns the admin secret:
--   select private.create_draft('BAC Indoor Cup', 'indoor-cup');
create function private.create_draft(p_name text, p_slug text, p_team_count int default 4) returns text
language plpgsql set search_path = '' as $$
declare v_draft uuid;
begin
  insert into public.drafts (name, slug) values (private.clean(p_name), p_slug) returning id into v_draft;
  perform private.set_team_count(v_draft, p_team_count);
  return private.replace_link(v_draft, null);
end $$;

------------------------------------------------------------------ anyone

-- Everything a screen needs, in one go. Pass any secrets this device holds.
-- Skill levels are included only for captains and the admin of this draft.
create function public.get_draft_state(
  p_slug text default null, p_secrets text[] default '{}', p_known_version bigint default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_admin boolean; v_team uuid; v_insider boolean;
begin
  if p_slug is not null then
    select * into d from public.drafts where slug = p_slug;
    if d.id is null then perform private.fail('NOT_FOUND', 'We couldn''t find that draft. Check the link.'); end if;
  else
    select dr.* into d from public.links l join public.drafts dr on dr.id = l.draft_id
      where l.secret = any (p_secrets) limit 1;
    if d.id is null then
      perform private.fail('BAD_LINK', 'This link no longer works. Ask the admin for a new one.');
    end if;
  end if;

  if p_known_version = d.version then
    return jsonb_build_object('unchanged', true, 'version', d.version, 'serverNow', private.to_ms(clock_timestamp()));
  end if;

  v_admin := exists (select 1 from public.links
    where draft_id = d.id and team_id is null and secret = any (p_secrets));
  select team_id into v_team from public.links
    where draft_id = d.id and team_id is not null and secret = any (p_secrets) limit 1;
  v_insider := v_admin or v_team is not null;

  return jsonb_build_object(
    'version', d.version,
    'serverNow', private.to_ms(clock_timestamp()),
    'me', jsonb_build_object('isAdmin', v_admin, 'teamId', v_team),
    'draft', jsonb_build_object(
      'slug', d.slug, 'name', d.name, 'status', d.status, 'squadSize', d.squad_size,
      'firstPickSeconds', d.first_pick_seconds, 'pickSeconds', d.pick_seconds,
      'reactionsOn', d.reactions_on, 'currentPick', d.current_pick,
      'turnStartsAt', private.to_ms(d.turn_starts_at), 'turnEndsAt', private.to_ms(d.turn_ends_at),
      'pausedMs', d.paused_ms),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'slot', t.slot, 'name', t.name, 'colour', t.colour,
        'captainId', t.captain_id, 'draftOrder', t.draft_order) order by t.slot), '[]')
      from public.teams t where t.draft_id = d.id),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'nickname', p.nickname, 'funFact', p.fun_fact,
        'position', p.position, 'position2', p.position2)
        || case when v_insider then jsonb_build_object('skill', p.skill) else '{}' end
        || case when v_admin then jsonb_build_object('status', p.status) else '{}' end
        order by lower(p.name)), '[]')
      from public.players p where p.draft_id = d.id and (p.status = 'approved' or v_admin)),
    'picks', (select coalesce(jsonb_agg(jsonb_build_object(
        'pickNo', k.pick_no, 'teamId', k.team_id, 'playerId', k.player_id, 'by', k.picked_by)
        order by k.pick_no), '[]')
      from public.picks k where k.draft_id = d.id),
    'wishlist', (select coalesce(jsonb_agg(w.player_id order by w.rank), '[]')
      from public.wishlists w where w.team_id = v_team)
  );
end $$;

create function public.register_player(
  p_slug text, p_name text, p_position text, p_skill text,
  p_position2 text default null, p_nickname text default null, p_fun_fact text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_id uuid; v_name text := private.clean(p_name);
  v_nick text := private.clean(p_nickname); v_fact text := private.clean(p_fun_fact);
begin
  select * into d from public.drafts where slug = p_slug for update;
  if d.id is null then perform private.fail('NOT_FOUND', 'We couldn''t find that draft. Check the link.'); end if;
  if d.status <> 'signup' then perform private.fail('SIGNUPS_CLOSED', 'Signups are closed because the draft has started.'); end if;
  if v_name is null or length(v_name) not between 2 and 60 then
    perform private.fail('BAD_INPUT', 'Enter your full name, up to 60 characters.');
  end if;
  if length(v_nick) > 30 then perform private.fail('BAD_INPUT', 'Keep your nickname under 30 characters.'); end if;
  if length(v_fact) > 140 then perform private.fail('BAD_INPUT', 'Keep your fun fact under 140 characters.'); end if;
  if (select count(*) from public.players where draft_id = d.id) >= 100 then
    perform private.fail('FULL', 'Signups are full. Contact the admin.');
  end if;
  begin
    insert into public.players (draft_id, name, position, position2, skill, nickname, fun_fact)
      values (d.id, v_name, p_position, nullif(private.clean(p_position2), p_position), p_skill, v_nick, v_fact)
      returning id into v_id;
  exception
    when unique_violation then
      perform private.fail('NAME_TAKEN', 'Someone already signed up with that name. If it wasn''t you, add a middle initial.');
    when check_violation or not_null_violation then
      perform private.fail('BAD_INPUT', 'Choose a position and a skill level.');
  end;
  perform private.changed(d.id);
  return v_id;
end $$;

-- Any open browser calls this when the clock runs out. The database checks the
-- time itself, and only the first call for a pick does anything.
create function public.resolve_timeout(p_slug text, p_pick_no int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_player uuid;
begin
  select * into d from public.drafts where slug = p_slug for update;
  if d.id is null or d.status <> 'live' or d.current_pick is distinct from p_pick_no
     or clock_timestamp() < d.turn_ends_at + interval '1 second' then
    return false;
  end if;

  select w.player_id into v_player
    from public.wishlists w join public.picks k on k.team_id = w.team_id
    where k.draft_id = d.id and k.pick_no = d.current_pick
      and w.player_id in (select private.available(d.id))
    order by w.rank limit 1;
  if v_player is null then
    select a into v_player from private.available(d.id) a order by gen_random_uuid() limit 1;
  end if;
  perform private.record_pick(d, v_player, 'auto');
  return true;
end $$;

------------------------------------------------------------------ captains

create function public.make_pick(p_secret text, p_pick_no int, p_player_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; d public.drafts;
begin
  t := private.captain_team(p_secret);
  select * into d from public.drafts where id = t.draft_id;

  -- A repeat of a pick that already went through (double tap, or a retry on bad signal).
  if exists (select 1 from public.picks where draft_id = d.id and pick_no = p_pick_no
             and team_id = t.id and player_id = p_player_id) then
    return;
  end if;
  if d.status = 'paused' then perform private.fail('PAUSED', 'The draft is paused.'); end if;
  if d.status <> 'live' then perform private.fail('NOT_LIVE', 'The draft isn''t running.'); end if;
  if d.current_pick is distinct from p_pick_no then
    perform private.fail('PICK_CHANGED', 'The draft has moved on to another pick.');
  end if;
  if not exists (select 1 from public.picks where draft_id = d.id and pick_no = p_pick_no and team_id = t.id) then
    perform private.fail('NOT_YOUR_TURN', 'It isn''t your turn yet.');
  end if;
  if clock_timestamp() < d.turn_starts_at then
    perform private.fail('TOO_EARLY', 'Your clock hasn''t started yet.');
  end if;
  if clock_timestamp() >= d.turn_ends_at + interval '1 second' then
    perform private.fail('TOO_LATE', 'Time ran out on this pick.');
  end if;
  perform private.record_pick(d, p_player_id, 'captain');
end $$;

-- Replaces the captain's whole wishlist, best first. Only that captain can see it.
create function public.save_wishlist(p_secret text, p_player_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  t := private.captain_team(p_secret);
  if cardinality(p_player_ids) > 100 then perform private.fail('BAD_INPUT', 'That wishlist is too long.'); end if;
  delete from public.wishlists where team_id = t.id;
  insert into public.wishlists (team_id, player_id, rank)
    select t.id, p.id, min(x.rank)
    from unnest(p_player_ids) with ordinality x (id, rank)
    join public.players p on p.id = x.id and p.draft_id = t.draft_id and p.status = 'approved'
    group by p.id;
end $$;

-- A captain names their own team. The admin can do it for any team in their draft.
create function public.update_team(p_secret text, p_name text, p_colour text, p_team_id uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_draft uuid; v_team uuid; v_name text := private.clean(p_name);
begin
  if p_team_id is null then
    select id, draft_id into v_team, v_draft from private.captain_team(p_secret);
  else
    select id into v_draft from private.admin_draft(p_secret);
    select id into v_team from public.teams where id = p_team_id and draft_id = v_draft;
    if v_team is null then perform private.fail('NOT_FOUND', 'That team isn''t in this draft.'); end if;
  end if;
  if v_name is null or length(v_name) > 30 then
    perform private.fail('BAD_INPUT', 'Give the team a name of up to 30 characters.');
  end if;
  if p_colour is null or lower(p_colour) !~ '^#[0-9a-f]{6}$' then
    perform private.fail('BAD_INPUT', 'Choose a team colour.');
  end if;
  update public.teams set name = v_name, colour = lower(p_colour) where id = v_team;
  perform private.changed(v_draft);
end $$;

------------------------------------------------------------------ admin

create function public.admin_configure(
  p_secret text, p_name text, p_team_count int, p_squad_size int, p_first_pick_seconds int, p_pick_seconds int
) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  perform private.need_signup(d);
  begin
    update public.drafts set name = private.clean(p_name), squad_size = p_squad_size,
      first_pick_seconds = p_first_pick_seconds, pick_seconds = p_pick_seconds where id = d.id;
  exception when check_violation or not_null_violation then
    perform private.fail('BAD_INPUT', 'Use a name, a squad size from 2 to 20, and clocks from 5 to 300 seconds.');
  end;
  perform private.set_team_count(d.id, p_team_count);
  perform private.changed(d.id);
end $$;

create function public.admin_set_reactions(p_secret text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  update public.drafts set reactions_on = coalesce(p_on, false) where id = d.id;
  perform private.changed(d.id);
end $$;

create function public.admin_set_player_status(p_secret text, p_player_ids uuid[], p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  perform private.need_signup(d);
  if p_status is null or p_status not in ('pending', 'approved', 'declined') then
    perform private.fail('BAD_INPUT', 'Unknown player status.');
  end if;
  if p_status <> 'approved' and exists (select 1 from public.teams where draft_id = d.id and captain_id = any (p_player_ids)) then
    perform private.fail('IS_CAPTAIN', 'That player is a captain. Choose another captain first.');
  end if;
  update public.players set status = p_status where draft_id = d.id and id = any (p_player_ids);
  perform private.changed(d.id);
end $$;

-- Fixes a typo or tidies up a silly nickname. Allowed at any time.
create function public.admin_edit_player(
  p_secret text, p_player_id uuid, p_name text, p_position text, p_skill text,
  p_position2 text default null, p_nickname text default null, p_fun_fact text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  begin
    update public.players set name = private.clean(p_name), position = p_position, skill = p_skill,
      position2 = nullif(private.clean(p_position2), p_position),
      nickname = private.clean(p_nickname), fun_fact = private.clean(p_fun_fact)
      where id = p_player_id and draft_id = d.id;
  exception
    when unique_violation then perform private.fail('NAME_TAKEN', 'Another player already has that name.');
    when check_violation or not_null_violation then
      perform private.fail('BAD_INPUT', 'Check the name, position and skill level, and shorten any long text.');
  end;
  perform private.changed(d.id);
end $$;

-- Pass a null player to leave a team without a captain.
-- Changing the captain gives the team a new link and clears its wishlist.
create function public.admin_set_captain(p_secret text, p_team_id uuid, p_player_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; t public.teams;
begin
  d := private.admin_draft(p_secret);
  perform private.need_signup(d);
  select * into t from public.teams where id = p_team_id and draft_id = d.id;
  if t.id is null then perform private.fail('NOT_FOUND', 'That team isn''t in this draft.'); end if;
  if t.captain_id is not distinct from p_player_id then return; end if;
  if p_player_id is not null then
    if not exists (select 1 from public.players where id = p_player_id and draft_id = d.id and status = 'approved') then
      perform private.fail('NOT_APPROVED', 'Approve that player before making them captain.');
    end if;
    if exists (select 1 from public.teams where captain_id = p_player_id) then
      perform private.fail('IS_CAPTAIN', 'That player is already captain of another team.');
    end if;
  end if;
  update public.teams set captain_id = p_player_id where id = t.id;
  delete from public.wishlists where team_id = t.id;
  perform private.replace_link(d.id, t.id);
  perform private.changed(d.id);
end $$;

create function public.admin_get_links(p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  return (select coalesce(jsonb_object_agg(team_id, secret), '{}') from public.links
          where draft_id = d.id and team_id is not null);
end $$;

-- Leave the team out to replace the admin link itself.
create function public.admin_replace_link(p_secret text, p_team_id uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_new text;
begin
  d := private.admin_draft(p_secret);
  if p_team_id is not null and not exists (select 1 from public.teams where id = p_team_id and draft_id = d.id) then
    perform private.fail('NOT_FOUND', 'That team isn''t in this draft.');
  end if;
  v_new := private.replace_link(d.id, p_team_id);
  perform private.changed(d.id);
  return v_new;
end $$;

create function public.admin_start(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_teams int; v_total int;
begin
  d := private.admin_draft(p_secret);
  perform private.need_signup(d);
  select count(*) into v_teams from public.teams where draft_id = d.id;
  if exists (select 1 from public.teams where draft_id = d.id and captain_id is null) then
    perform private.fail('NEED_CAPTAINS', 'Choose a captain for every team first.');
  end if;
  select least(count(*), v_teams * (d.squad_size - 1)) into v_total from private.available(d.id);
  if v_total < 1 then perform private.fail('NEED_PLAYERS', 'Approve some players first.'); end if;

  update public.teams t set draft_order = o.n
    from (select id, row_number() over (order by gen_random_uuid()) n from public.teams where draft_id = d.id) o
    where t.id = o.id;

  -- Snake order: 1 2 3 4, then 4 3 2 1, and so on.
  insert into public.picks (draft_id, pick_no, team_id)
    select d.id, n, t.id
    from generate_series(1, v_total) n
    join public.teams t on t.draft_id = d.id and t.draft_order =
      case when ((n - 1) / v_teams) % 2 = 0 then (n - 1) % v_teams + 1 else v_teams - (n - 1) % v_teams end;

  update public.drafts set status = 'live' where id = d.id returning * into d;
  perform private.begin_turn(d, 1, 8); -- 8 seconds to reveal the captain order
  perform private.changed(d.id);
end $$;

create function public.admin_pause(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  if d.status = 'paused' then return; end if;
  if d.status <> 'live' then perform private.fail('NOT_LIVE', 'The draft isn''t running.'); end if;
  update public.drafts set status = 'paused', turn_starts_at = null, turn_ends_at = null,
    -- Always leave at least 5 seconds, so nobody comes back to an instant auto-pick.
    paused_ms = greatest(5000, extract(epoch from
      turn_ends_at - greatest(clock_timestamp(), turn_starts_at)) * 1000)::int
    where id = d.id;
  perform private.changed(d.id);
end $$;

create function public.admin_resume(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_start timestamptz;
begin
  d := private.admin_draft(p_secret);
  if d.status = 'live' then return; end if;
  if d.status <> 'paused' then perform private.fail('NOT_LIVE', 'The draft isn''t paused.'); end if;
  v_start := clock_timestamp() + interval '3 seconds'; -- get ready
  update public.drafts set status = 'live', turn_starts_at = v_start,
    turn_ends_at = v_start + make_interval(secs => paused_ms / 1000.0), paused_ms = null where id = d.id;
  perform private.changed(d.id);
end $$;

-- Takes back the last pick and pauses, with a full clock ready for that captain.
-- The pick number must match, so a double tap can't undo two picks.
create function public.admin_undo(p_secret text, p_pick_no int) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts; v_last int;
begin
  d := private.admin_draft(p_secret);
  select max(pick_no) into v_last from public.picks where draft_id = d.id and player_id is not null;
  if v_last is null then perform private.fail('NOTHING_TO_UNDO', 'There are no picks to undo.'); end if;
  if v_last is distinct from p_pick_no then
    perform private.fail('PICK_CHANGED', 'The last pick has changed. Check the board and try again.');
  end if;
  update public.picks set player_id = null, picked_by = null, picked_at = null
    where draft_id = d.id and pick_no = v_last;
  update public.drafts set status = 'paused' where id = d.id returning * into d;
  perform private.begin_turn(d, v_last, 0);
  perform private.changed(d.id);
end $$;

-- Picks for whichever captain is on the clock. Also works while paused.
create function public.admin_pick(p_secret text, p_pick_no int, p_player_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  if exists (select 1 from public.picks where draft_id = d.id and pick_no = p_pick_no and player_id = p_player_id) then
    return;
  end if;
  if d.status not in ('live', 'paused') then perform private.fail('NOT_LIVE', 'The draft isn''t running.'); end if;
  if d.current_pick is distinct from p_pick_no then
    perform private.fail('PICK_CHANGED', 'The draft has moved on to another pick.');
  end if;
  perform private.record_pick(d, p_player_id, 'admin');
end $$;

-- Clears every pick and reopens signups. Players, captains, links and wishlists stay.
create function public.admin_reset(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.drafts;
begin
  d := private.admin_draft(p_secret);
  delete from public.picks where draft_id = d.id;
  update public.teams set draft_order = null where draft_id = d.id;
  update public.drafts set status = 'signup', current_pick = null, turn_starts_at = null,
    turn_ends_at = null, paused_ms = null where id = d.id;
  perform private.changed(d.id);
end $$;

------------------------------------------------------------------ permissions

revoke all on all functions in schema private from public, anon, authenticated;

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in (
      'get_draft_state', 'register_player', 'resolve_timeout',
      'make_pick', 'save_wishlist', 'update_team',
      'admin_configure', 'admin_set_reactions', 'admin_set_player_status', 'admin_edit_player',
      'admin_set_captain', 'admin_get_links', 'admin_replace_link', 'admin_start', 'admin_pause',
      'admin_resume', 'admin_undo', 'admin_pick', 'admin_reset')
  loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
