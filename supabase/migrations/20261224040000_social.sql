-- MindGames phase 5: friends, presence, profiles, leaderboards, arena tournaments,
-- fair-play reports, spectating, and scores for more mind games (Sudoku, Memory).
-- Safe to run more than once.

-- ------------------------------------------------------------
-- Presence, fair-play flag
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists last_seen_at timestamptz,
  add column if not exists fair_play_hold boolean not null default false;

-- Users must not set their own fair-play flag or presence directly.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.fair_play_hold := old.fair_play_hold;
    new.last_seen_at := old.last_seen_at;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- Called by the app about once a minute while a signed-in user has it open.
create or replace function public.touch_presence()
returns void language sql security definer set search_path = public as $$
  update profiles set last_seen_at = now() where id = auth.uid()
    and (last_seen_at is null or last_seen_at < now() - interval '30 seconds');
$$;

-- Anyone can watch live games between people (spectating), like on most chess sites.
drop policy if exists "Live human games are public" on public.games;
create policy "Live human games are public" on public.games for select
  using (opponent_type = 'human' and status = 'active');

-- ------------------------------------------------------------
-- Friends
-- ------------------------------------------------------------
create or replace function public.search_players(p_query text)
returns table (id uuid, username text, blitz int, rapid int, online boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.username,
    (select round(rating)::int from ratings r where r.user_id = p.id and r.game_key = 'chess' and r.category = 'blitz'),
    (select round(rating)::int from ratings r where r.user_id = p.id and r.game_key = 'chess' and r.category = 'rapid'),
    coalesce(p.last_seen_at > now() - interval '2 minutes', false)
  from profiles p
  where p.username ilike replace(replace(trim(p_query), '%', ''), '_', '\_') || '%'
    and length(trim(p_query)) >= 2
  order by lower(p.username)
  limit 20;
$$;

create or replace function public.send_friend_request(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  f friendships;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_user = uid then raise exception 'You cannot add yourself'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'Player not found'; end if;
  select * into f from friendships where requester_id = p_user and addressee_id = uid;
  if found then
    if f.status = 'blocked' then raise exception 'You cannot add this player'; end if;
    -- They already asked us: accept.
    update friendships set status = 'accepted' where requester_id = p_user and addressee_id = uid;
    return 'accepted';
  end if;
  select * into f from friendships where requester_id = uid and addressee_id = p_user;
  if found then return f.status; end if;
  if (select count(*) from friendships where requester_id = uid and status = 'pending' and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many friend requests today';
  end if;
  insert into friendships (requester_id, addressee_id) values (uid, p_user);
  return 'pending';
end;
$$;

create or replace function public.respond_friend_request(p_user uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_accept then
    update friendships set status = 'accepted' where requester_id = p_user and addressee_id = auth.uid() and status = 'pending';
  else
    delete from friendships where requester_id = p_user and addressee_id = auth.uid() and status = 'pending';
  end if;
end;
$$;

create or replace function public.remove_friend(p_user uuid)
returns void language sql security definer set search_path = public as $$
  delete from friendships where (requester_id = auth.uid() and addressee_id = p_user)
    or (requester_id = p_user and addressee_id = auth.uid() and status <> 'blocked');
$$;

-- Friends and pending requests, with ratings, presence and any live game.
create or replace function public.my_friends()
returns table (user_id uuid, username text, status text, incoming boolean, online boolean,
               last_seen_at timestamptz, blitz int, rapid int, playing uuid)
language sql stable security definer set search_path = public as $$
  select o.id, o.username, f.status, f.addressee_id = auth.uid(),
    coalesce(o.last_seen_at > now() - interval '2 minutes', false), o.last_seen_at,
    (select round(rating)::int from ratings r where r.user_id = o.id and r.game_key = 'chess' and r.category = 'blitz'),
    (select round(rating)::int from ratings r where r.user_id = o.id and r.game_key = 'chess' and r.category = 'rapid'),
    case when f.status = 'accepted' then
      (select g.id from games g where g.status = 'active' and g.opponent_type = 'human' and o.id in (g.white_id, g.black_id)
       order by g.created_at desc limit 1) end
  from friendships f
  join profiles o on o.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() in (f.requester_id, f.addressee_id) and f.status <> 'blocked'
  order by f.status, 5 desc, lower(o.username);
$$;

-- ------------------------------------------------------------
-- Public profile
-- ------------------------------------------------------------
create or replace function public.player_profile(p_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'username', p.username, 'country', p.country, 'bio', p.bio, 'created_at', p.created_at,
    'online', coalesce(p.last_seen_at > now() - interval '2 minutes', false),
    'last_seen_at', p.last_seen_at,
    'ratings', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'rating', round(rating), 'rd', round(rd), 'games', games_played) order by category)
                         from ratings where user_id = p.id and game_key = 'chess'), '[]'),
    'stats', (select jsonb_build_object(
                'games', count(*),
                'wins', count(*) filter (where (white_id = p.id and result = '1-0') or (black_id = p.id and result = '0-1')),
                'draws', count(*) filter (where result = '1/2-1/2'))
              from games where opponent_type = 'human' and status = 'finished' and p.id in (white_id, black_id)),
    'puzzles_solved', (select count(*) from puzzle_attempts where user_id = p.id and solved),
    'achievements', coalesce((select jsonb_agg(achievement_key order by earned_at) from user_achievements where user_id = p.id), '[]'),
    'friendship', (select jsonb_build_object('status', status, 'incoming', addressee_id = auth.uid()) from friendships
                   where (requester_id = auth.uid() and addressee_id = p.id) or (requester_id = p.id and addressee_id = auth.uid())),
    'playing', (select g.id from games g where g.status = 'active' and g.opponent_type = 'human' and p.id in (g.white_id, g.black_id)
                order by g.created_at desc limit 1)
  )
  from profiles p where lower(p.username) = lower(p_username);
$$;

-- ------------------------------------------------------------
-- Leaderboards
-- ------------------------------------------------------------
-- Established players only: enough games and a settled rating (RD < 150).
create or replace function public.leaderboard(p_category text, p_friends_only boolean default false, p_limit int default 50)
returns table (rank bigint, user_id uuid, username text, rating int, games int, online boolean)
language sql stable security definer set search_path = public as $$
  with board as (
    select r.user_id, p.username, round(r.rating)::int as rating, r.games_played as games,
      coalesce(p.last_seen_at > now() - interval '2 minutes', false) as online
    from ratings r join profiles p on p.id = r.user_id
    where r.game_key = 'chess' and r.category = p_category and not p.fair_play_hold and p.username is not null
      and r.games_played >= case when p_category = 'puzzle' then 20 else 5 end
      and r.rd < 150
      and (not p_friends_only or r.user_id = auth.uid() or exists (
        select 1 from friendships f where f.status = 'accepted'
          and ((f.requester_id = auth.uid() and f.addressee_id = r.user_id) or (f.addressee_id = auth.uid() and f.requester_id = r.user_id))))
  )
  select rank() over (order by rating desc), user_id, username, rating, games, online
  from board order by rating desc, username limit least(greatest(p_limit, 1), 200);
$$;

-- Scores for other mind games (Sudoku times, Memory moves).
create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_key text not null check (game_key in ('sudoku', 'memory')),
  mode text not null check (char_length(mode) <= 20),
  time_ms int not null check (time_ms between 1000 and 86400000),
  score int,
  created_at timestamptz not null default now()
);
create index if not exists game_scores_board_idx on public.game_scores (game_key, mode, time_ms);
create index if not exists game_scores_user_idx on public.game_scores (user_id, game_key, created_at desc);
alter table public.game_scores enable row level security;
drop policy if exists "Scores are viewable by everyone" on public.game_scores;
create policy "Scores are viewable by everyone" on public.game_scores for select using (true);
drop policy if exists "Users add their own scores" on public.game_scores;
create policy "Users add their own scores" on public.game_scores for insert with check (auth.uid() = user_id);

create or replace function public.score_leaderboard(p_game text, p_mode text, p_limit int default 50)
returns table (rank bigint, user_id uuid, username text, time_ms int, score int, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  with best as (
    select distinct on (s.user_id) s.user_id, s.time_ms, s.score, s.created_at
    from game_scores s
    where s.game_key = p_game and s.mode = p_mode
    order by s.user_id, s.score nulls last, s.time_ms
  )
  select rank() over (order by b.score nulls last, b.time_ms), b.user_id, p.username, b.time_ms, b.score, b.created_at
  from best b join profiles p on p.id = b.user_id
  where not p.fair_play_hold and p.username is not null
  order by b.score nulls last, b.time_ms limit least(greatest(p_limit, 1), 200);
$$;

-- ------------------------------------------------------------
-- Fair play: player reports
-- ------------------------------------------------------------
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  game_id uuid references public.games (id) on delete set null,
  reason text not null check (reason in ('engine', 'sandbagging', 'abuse', 'other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);
create unique index if not exists reports_once_per_game_idx on public.reports (reporter_id, reported_id, coalesce(game_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table public.reports enable row level security;
drop policy if exists "See your own reports" on public.reports;
create policy "See your own reports" on public.reports for select using (auth.uid() = reporter_id);

create or replace function public.report_player(p_user uuid, p_game uuid, p_reason text, p_details text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_user = uid then raise exception 'You cannot report yourself'; end if;
  if (select count(*) from reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many reports today';
  end if;
  if p_game is not null and not exists (select 1 from games where id = p_game and uid in (white_id, black_id) and p_user in (white_id, black_id)) then
    raise exception 'You can only report opponents from your own games';
  end if;
  insert into reports (reporter_id, reported_id, game_id, reason, details)
  values (uid, p_user, p_game, p_reason, nullif(trim(p_details), ''))
  on conflict do nothing;
  -- Several independent engine reports put the account on hold (hidden from
  -- leaderboards, no rated tournaments) until a moderator reviews it.
  if p_reason = 'engine' and (select count(distinct reporter_id) from reports
      where reported_id = p_user and reason = 'engine' and status = 'open' and created_at > now() - interval '30 days') >= 3 then
    update profiles set fair_play_hold = true where id = p_user;
  end if;
end;
$$;

-- Moderators review this in the SQL editor (not exposed to the API).
create or replace view public.fair_play_review as
  select p.username, p.fair_play_hold, count(r.*) filter (where r.status = 'open') as open_reports,
    count(distinct r.reporter_id) filter (where r.status = 'open') as reporters,
    array_agg(distinct r.reason) as reasons, max(r.created_at) as last_report, p.id as user_id
  from reports r join profiles p on p.id = r.reported_id
  group by p.id
  order by open_reports desc;
revoke all on public.fair_play_review from public, anon, authenticated;

-- ------------------------------------------------------------
-- Arena tournaments
-- ------------------------------------------------------------
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 60),
  description text check (char_length(description) <= 500),
  created_by uuid references public.profiles (id) on delete set null, -- null = scheduled by the site
  schedule_key text unique,
  initial_ms int not null check (initial_ms between 60000 and 1800000),
  increment_ms int not null default 0 check (increment_ms between 0 and 30000),
  rated boolean not null default true,
  starts_at timestamptz not null,
  duration_min int not null check (duration_min between 10 and 180),
  created_at timestamptz not null default now()
);
create index if not exists tournaments_starts_idx on public.tournaments (starts_at);
alter table public.tournaments enable row level security;
drop policy if exists "Tournaments are viewable by everyone" on public.tournaments;
create policy "Tournaments are viewable by everyone" on public.tournaments for select using (true);

create table if not exists public.tournament_players (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  score int not null default 0,
  games int not null default 0,
  wins int not null default 0,
  streak int not null default 0,          -- consecutive wins: 2+ means double points (on fire)
  results text not null default '',      -- e.g. "2 4 0 1" for the standings table
  active boolean not null default true,  -- false = paused / withdrawn
  waiting_since timestamptz,             -- in the pairing pool since
  seen_at timestamptz,
  pending_game uuid references public.games (id) on delete set null,
  last_opponent uuid,
  rating int not null default 1500,
  joined_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
alter table public.tournament_players enable row level security;
drop policy if exists "Standings are viewable by everyone" on public.tournament_players;
create policy "Standings are viewable by everyone" on public.tournament_players for select using (true);

alter table public.games add column if not exists tournament_id uuid references public.tournaments (id) on delete set null;
create index if not exists games_tournament_idx on public.games (tournament_id) where tournament_id is not null;

create or replace function public.create_tournament(p_name text, p_description text, p_initial_ms int, p_increment_ms int,
                                                    p_rated boolean, p_starts_at timestamptz, p_duration_min int)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  tid uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_starts_at < now() - interval '1 minute' or p_starts_at > now() + interval '14 days' then
    raise exception 'Start time must be within the next 14 days';
  end if;
  if (select count(*) from tournaments where created_by = uid and starts_at + make_interval(mins => duration_min) > now()) >= 3 then
    raise exception 'You can have at most 3 upcoming tournaments';
  end if;
  insert into tournaments (name, description, created_by, initial_ms, increment_ms, rated, starts_at, duration_min)
  values (trim(p_name), nullif(trim(p_description), ''), uid, p_initial_ms, p_increment_ms, p_rated, greatest(p_starts_at, now()), p_duration_min)
  returning id into tid;
  insert into tournament_players (tournament_id, user_id, rating)
  values (tid, uid, coalesce((select round(rating) from ratings where user_id = uid and game_key = 'chess'
                               and category = rating_category(p_initial_ms, p_increment_ms)), 1500));
  return tid;
end;
$$;

-- Site-run arenas, created lazily when someone opens the tournament list.
-- Times are UTC: 14:30 UTC = 8 pm in India.
create or replace function public.ensure_scheduled_tournaments()
returns void language plpgsql security definer set search_path = public as $$
declare
  d date;
begin
  for i in 0..2 loop
    d := (now() at time zone 'utc')::date + i;
    insert into tournaments (name, description, schedule_key, initial_ms, increment_ms, rated, starts_at, duration_min)
    values
      ('Daily Blitz Arena', 'Every day. 3+2, 45 minutes. Join any time and play as many games as you can.', 'daily-blitz-' || d,
       180000, 2000, true, (d + time '14:30') at time zone 'utc', 45),
      ('Bullet Blast', 'Every day. 1+0, 30 minutes. Fast and furious.', 'daily-bullet-' || d,
       60000, 0, true, (d + time '16:00') at time zone 'utc', 30)
    on conflict (schedule_key) do nothing;
    if extract(isodow from d) = 7 then
      insert into tournaments (name, description, schedule_key, initial_ms, increment_ms, rated, starts_at, duration_min)
      values ('Sunday Rapid Arena', 'Every Sunday. 10+0, 90 minutes.', 'sunday-rapid-' || d,
              600000, 0, true, (d + time '11:30') at time zone 'utc', 90)
      on conflict (schedule_key) do nothing;
    end if;
  end loop;
end;
$$;

create or replace function public.join_tournament(p_tournament uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t tournaments;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into t from tournaments where id = p_tournament;
  if not found then raise exception 'Tournament not found'; end if;
  if t.starts_at + make_interval(mins => t.duration_min) < now() then raise exception 'This tournament is over'; end if;
  if t.rated and (select fair_play_hold from profiles where id = uid) then
    raise exception 'Your account is under fair-play review, so you cannot join rated tournaments for now';
  end if;
  insert into tournament_players (tournament_id, user_id, rating)
  values (p_tournament, uid, coalesce((select round(rating) from ratings where user_id = uid and game_key = 'chess'
                                        and category = rating_category(t.initial_ms, t.increment_ms)), 1500))
  on conflict (tournament_id, user_id) do update set active = true;
end;
$$;

create or replace function public.withdraw_tournament(p_tournament uuid)
returns void language sql security definer set search_path = public as $$
  update tournament_players set active = false, waiting_since = null
  where tournament_id = p_tournament and user_id = auth.uid();
$$;

-- Call every ~2 seconds while on the tournament page and not in a game.
-- Returns {game_id} when paired, {waiting} while waiting, {status} otherwise.
create or replace function public.tournament_pair(p_tournament uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t tournaments;
  me tournament_players;
  opp tournament_players;
  cid uuid;
  gid uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('mindgames.tournament.' || p_tournament));
  select * into t from tournaments where id = p_tournament;
  if not found then raise exception 'Tournament not found'; end if;
  select * into me from tournament_players where tournament_id = p_tournament and user_id = uid for update;
  if not found or not me.active then return jsonb_build_object('status', 'not_joined'); end if;

  if me.pending_game is not null then
    update tournament_players set pending_game = null, waiting_since = null where tournament_id = p_tournament and user_id = uid;
    return jsonb_build_object('game_id', me.pending_game);
  end if;
  if now() < t.starts_at then return jsonb_build_object('status', 'upcoming'); end if;
  if now() > t.starts_at + make_interval(mins => t.duration_min) then
    update tournament_players set waiting_since = null where tournament_id = p_tournament and user_id = uid;
    return jsonb_build_object('status', 'finished');
  end if;
  -- Still playing a game in this tournament?
  select id into gid from games where tournament_id = p_tournament and status = 'active' and uid in (white_id, black_id) limit 1;
  if gid is not null then return jsonb_build_object('game_id', gid); end if;

  update tournament_players set seen_at = now(), waiting_since = coalesce(waiting_since, now())
    where tournament_id = p_tournament and user_id = uid
    returning * into me;

  -- Prefer opponents with a similar score; avoid an immediate rematch when anyone else is waiting.
  select * into opp from tournament_players p
  where p.tournament_id = p_tournament and p.user_id <> uid and p.active and p.pending_game is null
    and p.waiting_since is not null and p.seen_at > now() - interval '10 seconds'
    and not exists (select 1 from games g where g.tournament_id = p_tournament and g.status = 'active' and p.user_id in (g.white_id, g.black_id))
  order by (p.user_id = me.last_opponent or p.last_opponent = uid), abs(p.score - me.score), abs(p.rating - me.rating), p.waiting_since
  limit 1;
  if not found then
    return jsonb_build_object('waiting', true);
  end if;

  insert into challenges (game_key, challenger_id, opponent_id, color, time_control, rated, initial_ms, increment_ms)
  values ('chess', opp.user_id, uid, 'random', (t.initial_ms / 60000)::text || '+' || (t.increment_ms / 1000)::text,
          t.rated, t.initial_ms, t.increment_ms)
  returning id into cid;
  gid := accept_challenge(cid);
  update games set tournament_id = p_tournament where id = gid;
  update tournament_players set pending_game = gid, waiting_since = null, last_opponent = uid
    where tournament_id = p_tournament and user_id = opp.user_id;
  update tournament_players set waiting_since = null, last_opponent = opp.user_id
    where tournament_id = p_tournament and user_id = uid;
  return jsonb_build_object('game_id', gid);
end;
$$;

-- Arena scoring when a tournament game finishes: win 2, draw 1, loss 0;
-- doubled while on a streak of 2+ wins.
create or replace function public.score_tournament_game()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pw int; pb int;
  sw text; sb text;
begin
  if new.tournament_id is null or old.status = new.status or new.status <> 'finished' then return new; end if;
  sw := case new.result when '1-0' then 'w' when '0-1' then 'l' else 'd' end;
  sb := case new.result when '1-0' then 'l' when '0-1' then 'w' else 'd' end;
  select case sw when 'w' then case when streak >= 2 then 4 else 2 end when 'd' then case when streak >= 2 then 2 else 1 end else 0 end
    into pw from tournament_players where tournament_id = new.tournament_id and user_id = new.white_id;
  select case sb when 'w' then case when streak >= 2 then 4 else 2 end when 'd' then case when streak >= 2 then 2 else 1 end else 0 end
    into pb from tournament_players where tournament_id = new.tournament_id and user_id = new.black_id;
  update tournament_players set score = score + coalesce(pw, 0), games = games + 1,
    wins = wins + (sw = 'w')::int, streak = case when sw = 'w' then streak + 1 else 0 end,
    results = trim(results || ' ' || coalesce(pw, 0))
    where tournament_id = new.tournament_id and user_id = new.white_id;
  update tournament_players set score = score + coalesce(pb, 0), games = games + 1,
    wins = wins + (sb = 'w')::int, streak = case when sb = 'w' then streak + 1 else 0 end,
    results = trim(results || ' ' || coalesce(pb, 0))
    where tournament_id = new.tournament_id and user_id = new.black_id;
  return new;
end;
$$;
drop trigger if exists score_tournament_game on public.games;
create trigger score_tournament_game after update of status on public.games
  for each row execute function public.score_tournament_game();

-- List with player counts and computed status.
create or replace function public.list_tournaments()
returns table (id uuid, name text, description text, initial_ms int, increment_ms int, rated boolean,
               starts_at timestamptz, duration_min int, players bigint, status text, official boolean, joined boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.description, t.initial_ms, t.increment_ms, t.rated, t.starts_at, t.duration_min,
    (select count(*) from tournament_players p where p.tournament_id = t.id),
    case when now() < t.starts_at then 'upcoming'
         when now() < t.starts_at + make_interval(mins => t.duration_min) then 'running' else 'finished' end,
    t.created_by is null,
    exists (select 1 from tournament_players p where p.tournament_id = t.id and p.user_id = auth.uid() and p.active)
  from tournaments t
  where t.starts_at + make_interval(mins => t.duration_min) > now() - interval '2 days'
    and t.starts_at < now() + interval '14 days'
  order by (now() > t.starts_at + make_interval(mins => t.duration_min)), t.starts_at
  limit 60;
$$;

-- Realtime for live standings.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'tournament_players') then
    alter publication supabase_realtime add table public.tournament_players;
  end if;
end $$;

-- ------------------------------------------------------------
-- Grants
-- ------------------------------------------------------------
grant execute on function public.touch_presence() to authenticated;
grant execute on function public.search_players(text) to anon, authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.my_friends() to authenticated;
grant execute on function public.player_profile(text) to anon, authenticated;
grant execute on function public.leaderboard(text, boolean, int) to anon, authenticated;
grant execute on function public.score_leaderboard(text, text, int) to anon, authenticated;
grant execute on function public.report_player(uuid, uuid, text, text) to authenticated;
grant execute on function public.create_tournament(text, text, int, int, boolean, timestamptz, int) to authenticated;
grant execute on function public.ensure_scheduled_tournaments() to anon, authenticated;
grant execute on function public.join_tournament(uuid) to authenticated;
grant execute on function public.withdraw_tournament(uuid) to authenticated;
grant execute on function public.tournament_pair(uuid) to authenticated;
grant execute on function public.list_tournaments() to anon, authenticated;
revoke execute on function public.score_tournament_game() from public, anon, authenticated;
revoke execute on function public.protect_profile_columns() from public, anon, authenticated;
