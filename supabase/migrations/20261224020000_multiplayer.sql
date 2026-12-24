-- MindGames phase 3: real-time games between people.
-- Run after the first two migrations.
--
-- How it fits together:
--  * Challenges are created by players (RLS) and accepted with accept_challenge().
--  * Moves go through the `chess-game` Edge Function, which checks legality with
--    chess.js and then calls apply_move() with the service role. apply_move()
--    owns the clock, turn order and game end, so clients can't cheat on time.
--  * Everything else (resign, draw, takeback, abort, timeouts, abandonment,
--    rematch) is a security-definer function players call directly.
--  * Clients watch their game row through Supabase Realtime.

-- ------------------------------------------------------------
-- Columns
-- ------------------------------------------------------------
alter table public.games
  add column if not exists initial_ms int,                 -- null = untimed
  add column if not exists increment_ms int not null default 0,
  add column if not exists white_ms int,
  add column if not exists black_ms int,
  add column if not exists last_move_at timestamptz,
  add column if not exists ply int not null default 0,
  add column if not exists turn text not null default 'w' check (turn in ('w', 'b')),
  add column if not exists draw_offer text check (draw_offer in ('w', 'b')),
  add column if not exists takeback_offer text check (takeback_offer in ('w', 'b')),
  add column if not exists white_seen_at timestamptz,
  add column if not exists black_seen_at timestamptz,
  add column if not exists rating_category text,
  add column if not exists white_rating int,
  add column if not exists black_rating int,
  add column if not exists white_rating_diff int,
  add column if not exists black_rating_diff int,
  add column if not exists challenge_id uuid references public.challenges (id) on delete set null;

alter table public.challenges
  add column if not exists initial_ms int,
  add column if not exists increment_ms int not null default 0,
  add column if not exists rematch_of uuid references public.games (id) on delete set null;

create index if not exists games_active_white_idx on public.games (white_id) where status = 'active';
create index if not exists games_active_black_idx on public.games (black_id) where status = 'active';
create index if not exists challenges_open_idx on public.challenges (created_at desc) where status = 'open';

-- Players' clients must not write games or moves directly (only via functions).
-- (Phase 1 policies already restrict inserts/updates to AI games.)

-- Challenges: only open challenges can be created by players; status changes go through functions.
drop policy if exists "Create your own challenges" on public.challenges;
create policy "Create your own challenges"
  on public.challenges for insert
  with check (
    auth.uid() = challenger_id
    and status = 'open'
    and game_id is null
    and (opponent_id is null or opponent_id <> challenger_id)
    and (initial_ms is null or (initial_ms between 30000 and 10800000))
    and increment_ms between 0 and 180000
  );
drop policy if exists "Cancel your own challenges" on public.challenges;

-- ------------------------------------------------------------
-- Helpers
-- ------------------------------------------------------------
create or replace function public.server_now() returns timestamptz
language sql stable as $$ select now() $$;

-- Lichess-style categories from estimated game length (initial + 40 * increment).
create or replace function public.rating_category(p_initial_ms int, p_increment_ms int)
returns text language sql immutable as $$
  select case
    when p_initial_ms is null then 'correspondence'
    when p_initial_ms + 40 * p_increment_ms < 180000 then 'bullet'
    when p_initial_ms + 40 * p_increment_ms < 480000 then 'blitz'
    when p_initial_ms + 40 * p_increment_ms < 1500000 then 'rapid'
    else 'classical'
  end
$$;

create or replace function public.my_color(g public.games, uid uuid)
returns text language sql immutable as $$
  select case when uid = g.white_id then 'w' when uid = g.black_id then 'b' else null end
$$;

-- Rebuild PGN movetext from stored moves.
create or replace function public.movetext(p_game uuid)
returns text language sql stable as $$
  select coalesce(string_agg(
    case when ply % 2 = 1 then ((ply + 1) / 2)::text || '. ' || san else san end, ' ' order by ply), '')
  from public.game_moves where game_id = p_game
$$;

-- ------------------------------------------------------------
-- Ending a game (internal): sets the result and updates Glicko-2 ratings.
-- ------------------------------------------------------------
create or replace function public.finish_game(p_game uuid, p_result text, p_termination text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  g games;
  rw ratings;
  rb ratings;
  nw record;
  nb record;
  sw double precision;
begin
  select * into g from games where id = p_game for update;
  if g.status <> 'active' then return; end if;

  if p_result is null then
    -- Abort: no result, no rating change.
    update games set status = 'aborted', termination = p_termination, ended_at = now(),
      draw_offer = null, takeback_offer = null
      where id = p_game;
    return;
  end if;

  update games set status = 'finished', result = p_result, termination = p_termination, ended_at = now(),
    draw_offer = null, takeback_offer = null,
    white_ms = case when initial_ms is not null and turn = 'w' and p_termination = 'timeout' then 0 else white_ms end,
    black_ms = case when initial_ms is not null and turn = 'b' and p_termination = 'timeout' then 0 else black_ms end
    where id = p_game;

  if not g.rated or g.white_id is null or g.black_id is null then return; end if;

  insert into ratings (user_id, game_key, category) values
    (g.white_id, 'chess', g.rating_category), (g.black_id, 'chess', g.rating_category)
    on conflict do nothing;
  select * into rw from ratings where user_id = g.white_id and game_key = 'chess' and category = g.rating_category for update;
  select * into rb from ratings where user_id = g.black_id and game_key = 'chess' and category = g.rating_category for update;

  sw := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
  select * into nw from glicko2_update(rw.rating, rw.rd, rw.volatility, rb.rating, rb.rd, sw);
  select * into nb from glicko2_update(rb.rating, rb.rd, rb.volatility, rw.rating, rw.rd, 1 - sw);

  update ratings set rating = nw.rating, rd = nw.rd, volatility = nw.volatility, games_played = games_played + 1, updated_at = now()
    where user_id = g.white_id and game_key = 'chess' and category = g.rating_category;
  update ratings set rating = nb.rating, rd = nb.rd, volatility = nb.volatility, games_played = games_played + 1, updated_at = now()
    where user_id = g.black_id and game_key = 'chess' and category = g.rating_category;
  insert into rating_history (user_id, game_key, category, rating) values
    (g.white_id, 'chess', g.rating_category, nw.rating), (g.black_id, 'chess', g.rating_category, nb.rating);

  update games set
    white_rating_diff = round(nw.rating) - round(rw.rating),
    black_rating_diff = round(nb.rating) - round(rb.rating)
    where id = p_game;
end;
$$;

-- Time left for the side to move, right now (null when untimed or clock not running).
create or replace function public.clock_left(g public.games)
returns int language sql stable as $$
  select case
    when g.initial_ms is null or g.ply < 2 then null
    when g.turn = 'w' then g.white_ms - (extract(epoch from (now() - g.last_move_at)) * 1000)::int
    else g.black_ms - (extract(epoch from (now() - g.last_move_at)) * 1000)::int
  end
$$;

-- ------------------------------------------------------------
-- Challenges
-- ------------------------------------------------------------
create or replace function public.accept_challenge(p_challenge uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  c challenges;
  white uuid;
  black uuid;
  cat text;
  gid uuid;
begin
  if uid is null then raise exception 'Sign in to play'; end if;
  select * into c from challenges where id = p_challenge for update;
  if not found then raise exception 'Challenge not found'; end if;
  if c.status = 'accepted' and c.game_id is not null then return c.game_id; end if;
  if c.status <> 'open' then raise exception 'This challenge is no longer open'; end if;
  if c.expires_at < now() then
    update challenges set status = 'expired' where id = p_challenge;
    raise exception 'This challenge has expired';
  end if;
  if c.challenger_id = uid then raise exception 'You cannot accept your own challenge'; end if;
  if c.opponent_id is not null and c.opponent_id <> uid then raise exception 'This challenge is for someone else'; end if;

  if c.color = 'w' or (c.color = 'random' and random() < 0.5) then
    white := c.challenger_id; black := uid;
  else
    white := uid; black := c.challenger_id;
  end if;
  cat := rating_category(c.initial_ms, c.increment_ms);

  insert into games (game_key, status, opponent_type, created_by, white_id, black_id, time_control, rated,
                     initial_ms, increment_ms, white_ms, black_ms, last_move_at, rating_category,
                     white_rating, black_rating, challenge_id, fen, pgn)
  values ('chess', 'active', 'human', c.challenger_id, white, black, c.time_control, c.rated,
          c.initial_ms, c.increment_ms, c.initial_ms, c.initial_ms, now(), cat,
          (select round(rating) from ratings where user_id = white and game_key = 'chess' and category = cat),
          (select round(rating) from ratings where user_id = black and game_key = 'chess' and category = cat),
          c.id, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', '')
  returning id into gid;

  update challenges set status = 'accepted', game_id = gid, opponent_id = uid where id = p_challenge;
  return gid;
end;
$$;

create or replace function public.decline_challenge(p_challenge uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update challenges set status = case when challenger_id = auth.uid() then 'cancelled' else 'declined' end
  where id = p_challenge and status = 'open'
    and (challenger_id = auth.uid() or opponent_id = auth.uid());
end;
$$;

-- Offer a rematch (colors swapped). If the opponent already offered one, accept it.
-- Returns {challenge_id} for a new offer, or {game_id} when a game starts.
create or replace function public.create_rematch(p_game uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  g games;
  me text;
  opp uuid;
  cid uuid;
begin
  select * into g from games where id = p_game;
  me := my_color(g, uid);
  if me is null then raise exception 'Not your game'; end if;
  if g.status = 'active' then raise exception 'Game still in progress'; end if;
  opp := case when me = 'w' then g.black_id else g.white_id end;

  select id into cid from challenges
    where rematch_of = p_game and challenger_id = opp and opponent_id = uid and status = 'open' and expires_at > now()
    limit 1;
  if cid is not null then
    return jsonb_build_object('game_id', accept_challenge(cid));
  end if;

  select id into cid from challenges
    where rematch_of = p_game and challenger_id = uid and status = 'open' and expires_at > now() limit 1;
  if cid is null then
    insert into challenges (game_key, challenger_id, opponent_id, color, time_control, rated, initial_ms, increment_ms, rematch_of, expires_at)
    values ('chess', uid, opp, case when me = 'w' then 'b' else 'w' end, g.time_control, g.rated, g.initial_ms, g.increment_ms, p_game, now() + interval '10 minutes')
    returning id into cid;
  end if;
  return jsonb_build_object('challenge_id', cid);
end;
$$;

-- ------------------------------------------------------------
-- Moves (called by the Edge Function with the service role only)
-- ------------------------------------------------------------
create or replace function public.apply_move(
  p_game uuid, p_user uuid, p_ply int, p_san text, p_uci text, p_fen text,
  p_result text default null, p_termination text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  g games;
  me text;
  left_ms int;
  new_w int;
  new_b int;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Game not found'; end if;
  if g.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'Game is over'); end if;
  me := my_color(g, p_user);
  if me is null then return jsonb_build_object('ok', false, 'error', 'Not your game'); end if;
  if me <> g.turn then return jsonb_build_object('ok', false, 'error', 'Not your turn'); end if;
  if p_ply <> g.ply + 1 then return jsonb_build_object('ok', false, 'error', 'Out of sync'); end if;

  new_w := g.white_ms;
  new_b := g.black_ms;
  if g.initial_ms is not null and g.ply >= 2 then
    left_ms := clock_left(g);
    if left_ms <= 0 then
      perform finish_game(p_game, case when g.turn = 'w' then '0-1' else '1-0' end, 'timeout');
      return jsonb_build_object('ok', false, 'error', 'Time ran out');
    end if;
    if me = 'w' then new_w := left_ms + g.increment_ms; else new_b := left_ms + g.increment_ms; end if;
  end if;

  insert into game_moves (game_id, ply, san, uci, fen_after, white_ms, black_ms)
  values (p_game, p_ply, p_san, p_uci, p_fen, new_w, new_b);

  update games set
    fen = p_fen,
    pgn = trim(pgn || ' ' || case when me = 'w' then ((p_ply + 1) / 2)::text || '. ' || p_san else p_san end),
    ply = p_ply,
    turn = case when me = 'w' then 'b' else 'w' end,
    white_ms = new_w,
    black_ms = new_b,
    last_move_at = now(),
    -- Moving declines the opponent's draw offer; your own offer stands.
    draw_offer = case when draw_offer = me then draw_offer else null end,
    takeback_offer = null,
    white_seen_at = case when me = 'w' then now() else white_seen_at end,
    black_seen_at = case when me = 'b' then now() else black_seen_at end
  where id = p_game;

  if p_result is not null then
    perform finish_game(p_game, p_result, p_termination);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ------------------------------------------------------------
-- Player actions
-- ------------------------------------------------------------
create or replace function public.lock_my_game(p_game uuid, out g public.games, out me text)
language plpgsql security definer set search_path = public
as $$
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Game not found'; end if;
  me := my_color(g, auth.uid());
  if me is null then raise exception 'Not your game'; end if;
end;
$$;

create or replace function public.resign_game(p_game uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' then return; end if;
  if (r.g).ply < 2 then
    perform finish_game(p_game, null, 'aborted');
  else
    perform finish_game(p_game, case when r.me = 'w' then '0-1' else '1-0' end, 'resignation');
  end if;
end;
$$;

create or replace function public.abort_game(p_game uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' then return; end if;
  if (r.g).ply >= 2 then raise exception 'Too late to abort: resign instead'; end if;
  perform finish_game(p_game, null, 'aborted');
end;
$$;

create or replace function public.offer_draw(p_game uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' or (r.g).ply < 2 then return; end if;
  if (r.g).draw_offer is not null and (r.g).draw_offer <> r.me then
    perform finish_game(p_game, '1/2-1/2', 'agreement');
  else
    update games set draw_offer = r.me where id = p_game;
  end if;
end;
$$;

create or replace function public.respond_draw(p_game uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' or (r.g).draw_offer is null or (r.g).draw_offer = r.me then return; end if;
  if p_accept then
    perform finish_game(p_game, '1/2-1/2', 'agreement');
  else
    update games set draw_offer = null where id = p_game;
  end if;
end;
$$;

create or replace function public.offer_takeback(p_game uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' then return; end if;
  -- You must have made at least one move.
  if (r.me = 'w' and (r.g).ply < 1) or (r.me = 'b' and (r.g).ply < 2) then return; end if;
  update games set takeback_offer = r.me where id = p_game;
end;
$$;

create or replace function public.respond_takeback(p_game uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  r record;
  n int;
  new_ply int;
  last_row game_moves;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' or (r.g).takeback_offer is null or (r.g).takeback_offer = r.me then return; end if;
  if not p_accept then
    update games set takeback_offer = null where id = p_game;
    return;
  end if;
  -- Undo the requester's last move: 1 ply if it's my (the responder's) turn, else 2.
  n := case when (r.g).turn = r.me then 1 else 2 end;
  new_ply := greatest(0, (r.g).ply - n);
  delete from game_moves where game_id = p_game and ply > new_ply;
  select * into last_row from game_moves where game_id = p_game and ply = new_ply;
  update games set
    ply = new_ply,
    turn = case when new_ply % 2 = 0 then 'w' else 'b' end,
    fen = coalesce(last_row.fen_after, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    pgn = movetext(p_game),
    takeback_offer = null,
    draw_offer = null,
    -- Freeze the clocks at their current values, then restart from now.
    white_ms = case when initial_ms is not null and ply >= 2 and turn = 'w' then clock_left(games) else white_ms end,
    black_ms = case when initial_ms is not null and ply >= 2 and turn = 'b' then clock_left(games) else black_ms end,
    last_move_at = now()
  where id = p_game;
end;
$$;

-- Ping every ~15s while the game page is open; used to detect abandonment.
create or replace function public.game_heartbeat(p_game uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update games set
    white_seen_at = case when white_id = auth.uid() then now() else white_seen_at end,
    black_seen_at = case when black_id = auth.uid() then now() else black_seen_at end
  where id = p_game and status = 'active' and auth.uid() in (white_id, black_id);
end;
$$;

-- Either player can ask the server to check the clock. Ends the game if the side to
-- move has run out of time, or aborts if a player never makes a first move.
create or replace function public.claim_timeout(p_game uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' then return (r.g).status; end if;
  if (r.g).ply < 2 then
    if now() - (r.g).last_move_at > interval '45 seconds' then
      perform finish_game(p_game, null, 'aborted');
      return 'aborted';
    end if;
    return 'active';
  end if;
  if (r.g).initial_ms is not null and clock_left(r.g) <= 0 then
    perform finish_game(p_game, case when (r.g).turn = 'w' then '0-1' else '1-0' end, 'timeout');
    return 'finished';
  end if;
  return 'active';
end;
$$;

-- Claim the win if the opponent has been gone for over 60 seconds.
create or replace function public.claim_abandoned(p_game uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  r record;
  opp_seen timestamptz;
begin
  select * into r from lock_my_game(p_game);
  if (r.g).status <> 'active' then return (r.g).status; end if;
  opp_seen := case when r.me = 'w' then (r.g).black_seen_at else (r.g).white_seen_at end;
  if coalesce(opp_seen, (r.g).created_at) > now() - interval '60 seconds' then
    raise exception 'Your opponent is still connected';
  end if;
  if (r.g).ply < 2 then
    perform finish_game(p_game, null, 'aborted');
    return 'aborted';
  end if;
  perform finish_game(p_game, case when r.me = 'w' then '1-0' else '0-1' end, 'abandonment');
  return 'finished';
end;
$$;

-- ------------------------------------------------------------
-- Permissions. Supabase grants EXECUTE on new functions to anon/authenticated
-- by default, so internal functions must be revoked explicitly.
-- ------------------------------------------------------------
revoke execute on function public.finish_game(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.apply_move(uuid, uuid, int, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.lock_my_game(uuid) from public, anon, authenticated;
grant execute on function public.apply_move(uuid, uuid, int, text, text, text, text, text) to service_role;

grant execute on function public.server_now() to anon, authenticated;
grant execute on function public.accept_challenge(uuid) to authenticated;
grant execute on function public.decline_challenge(uuid) to authenticated;
grant execute on function public.create_rematch(uuid) to authenticated;
grant execute on function public.resign_game(uuid) to authenticated;
grant execute on function public.abort_game(uuid) to authenticated;
grant execute on function public.offer_draw(uuid) to authenticated;
grant execute on function public.respond_draw(uuid, boolean) to authenticated;
grant execute on function public.offer_takeback(uuid) to authenticated;
grant execute on function public.respond_takeback(uuid, boolean) to authenticated;
grant execute on function public.game_heartbeat(uuid) to authenticated;
grant execute on function public.claim_timeout(uuid) to authenticated;
grant execute on function public.claim_abandoned(uuid) to authenticated;

-- Also lock down the phase 2 internal Glicko function for API roles.
revoke execute on function public.glicko2_update(double precision, double precision, double precision, double precision, double precision, double precision) from anon, authenticated;
