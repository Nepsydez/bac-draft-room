-- Emoji reactions, and the time of each pick so every screen shows it off together.
--
-- Supabase's free plan allows 100 live messages a second and counts each phone a
-- message reaches. Sending every tap to 40 phones would go past that, and Supabase
-- would then disconnect people in the middle of the draft. So taps are added up
-- here, and the totals go out at most once a second.

create table public.reactions (
  draft_id uuid not null,
  pick_no  int  not null,
  person   text not null check (length(person) between 8 and 40), -- a random id made by each device
  emoji    text not null check (emoji in ('🔥', '👏', '😂', '😱', '🐐')),
  primary key (draft_id, pick_no, person), -- one each per pick
  foreign key (draft_id, pick_no) references public.picks on delete cascade
);
alter table public.reactions enable row level security;
revoke all on public.reactions from public, anon, authenticated;

alter table public.drafts add column reactions_sent_at timestamptz;

-- An undone pick loses its reactions, so they don't move to the next player.
create function private.clear_reactions() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.reactions where draft_id = old.draft_id and pick_no = old.pick_no;
  return null;
end $$;
create trigger clear_reactions after update of player_id on public.picks
  for each row when (old.player_id is not null) execute function private.clear_reactions();

-- Adds one reaction to the newest pick and returns the totals. "shared" says
-- whether they were also sent to everyone. If not, the website asks again a
-- moment later, unless someone else's reaction has sent them by then.
create function public.react(p_slug text, p_pick_no int, p_emoji text, p_person text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_draft uuid; v_totals jsonb; v_shared boolean;
begin
  select id into v_draft from public.drafts where slug = p_slug and reactions_on;
  -- A tap that arrives after the next pick is ignored.
  if v_draft is null or p_pick_no is distinct from (
    select max(pick_no) from public.picks where draft_id = v_draft and player_id is not null) then
    return null;
  end if;
  if (select count(*) from public.reactions where draft_id = v_draft and pick_no = p_pick_no) < 200 then
    begin
      insert into public.reactions (draft_id, pick_no, person, emoji)
        values (v_draft, p_pick_no, p_person, p_emoji) on conflict do nothing;
    exception when check_violation or not_null_violation then
      perform private.fail('BAD_INPUT', 'That reaction isn''t available.');
    end;
  end if;

  -- "skip locked" means a reaction never waits for a pick, or holds one up.
  perform 1 from public.drafts where id = v_draft
    and (reactions_sent_at is null or reactions_sent_at < clock_timestamp() - interval '1 second')
    for update skip locked;
  v_shared := found;
  select coalesce(jsonb_object_agg(emoji, n), '{}') into v_totals from (
    select emoji, count(*) n from public.reactions
    where draft_id = v_draft and pick_no = p_pick_no group by emoji) t;
  if v_shared then
    update public.drafts set reactions_sent_at = clock_timestamp() where id = v_draft;
    begin
      perform realtime.send(jsonb_build_object('pickNo', p_pick_no, 'totals', v_totals), 'reactions', 'room:' || p_slug, false);
    exception when others then
      raise warning 'Reactions not sent: %', sqlerrm;
    end;
  end if;
  return jsonb_build_object('totals', v_totals, 'shared', v_shared);
end $$;

-- The same as in 0002_functions.sql, plus "at" on each pick.
create or replace function public.get_draft_state(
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
        'pickNo', k.pick_no, 'teamId', k.team_id, 'playerId', k.player_id, 'by', k.picked_by,
        'at', private.to_ms(k.picked_at))
        order by k.pick_no), '[]')
      from public.picks k where k.draft_id = d.id),
    'wishlist', (select coalesce(jsonb_agg(w.player_id order by w.rank), '[]')
      from public.wishlists w where w.team_id = v_team)
  );
end $$;

revoke all on function private.clear_reactions() from public, anon, authenticated;
revoke all on function public.react(text, int, text, text) from public;
grant execute on function public.react(text, int, text, text) to anon, authenticated;
