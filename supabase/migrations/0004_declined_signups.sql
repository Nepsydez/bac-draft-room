-- Declined signups stop using up a place and a name. Before this, anyone with the
-- signup link could fill all 100 places with made-up names, and declining them
-- didn't let real players back in.

drop index public.players_one_name_per_draft;
create unique index players_one_name_per_draft on public.players (draft_id, lower(name)) where status <> 'declined';

-- The same as in 0002_functions.sql, but declined players don't count towards the 100.
create or replace function public.register_player(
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
  if (select count(*) from public.players where draft_id = d.id and status <> 'declined') >= 100 then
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

-- The same as in 0002_functions.sql, plus a clear message when approving someone
-- whose name has been taken since they were declined.
create or replace function public.admin_set_player_status(p_secret text, p_player_ids uuid[], p_status text) returns void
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
  begin
    update public.players set status = p_status where draft_id = d.id and id = any (p_player_ids);
  exception when unique_violation then
    perform private.fail('NAME_TAKEN', 'Two players can''t have the same name. Edit one of the names first.');
  end;
  perform private.changed(d.id);
end $$;
