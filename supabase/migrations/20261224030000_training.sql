-- MindGames phase 4: opening repertoire reviews, lessons, matchmaking, achievements & streaks.
-- Safe to run more than once.

-- ------------------------------------------------------------
-- Repertoire review tracking (SM-2 fields exist since phase 1)
-- ------------------------------------------------------------
alter table public.repertoire_lines
  add column if not exists reviews int not null default 0,
  add column if not exists lapses int not null default 0,
  add column if not exists last_reviewed_at timestamptz;
create index if not exists repertoire_lines_user_next_idx on public.repertoire_lines (user_id, next_review_at);

-- ------------------------------------------------------------
-- Activity & streaks: any training counts (puzzles, games, lessons, opening drills)
-- ------------------------------------------------------------
create or replace function public.activity_days(p_days int default 120)
returns table (day date, puzzles bigint, games bigint)
language sql stable security definer set search_path = public
as $$
  with acts as (
    select (created_at at time zone 'utc')::date as day, 'p' as kind from puzzle_attempts
      where user_id = auth.uid() and created_at > now() - make_interval(days => p_days)
    union all
    select (coalesce(ended_at, created_at) at time zone 'utc')::date, 'g' from games
      where auth.uid() in (created_by, white_id, black_id) and status = 'finished'
        and created_at > now() - make_interval(days => p_days)
    union all
    select (updated_at at time zone 'utc')::date, 'o' from lesson_progress
      where user_id = auth.uid() and updated_at > now() - make_interval(days => p_days)
    union all
    select (last_reviewed_at at time zone 'utc')::date, 'o' from repertoire_lines
      where user_id = auth.uid() and last_reviewed_at > now() - make_interval(days => p_days)
  )
  select day, count(*) filter (where kind in ('p', 'o')), count(*) filter (where kind = 'g')
  from acts group by day order by day;
$$;

create or replace function public.current_streak(p_user uuid default auth.uid())
returns int
language plpgsql stable security definer set search_path = public
as $$
declare
  d date := (now() at time zone 'utc')::date;
  n int := 0;
  days date[];
begin
  select array_agg(distinct x) into days from (
    select (created_at at time zone 'utc')::date as x from puzzle_attempts where user_id = p_user and created_at > now() - interval '400 days'
    union select (coalesce(ended_at, created_at) at time zone 'utc')::date from games where p_user in (created_by, white_id, black_id) and status = 'finished' and created_at > now() - interval '400 days'
    union select (updated_at at time zone 'utc')::date from lesson_progress where user_id = p_user and updated_at > now() - interval '400 days'
    union select (last_reviewed_at at time zone 'utc')::date from repertoire_lines where user_id = p_user and last_reviewed_at > now() - interval '400 days'
  ) s;
  if days is null then return 0; end if;
  if not (d = any (days)) then d := d - 1; end if; -- today not done yet doesn't break the streak
  while d = any (days) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end;
$$;

-- ------------------------------------------------------------
-- Achievements
-- ------------------------------------------------------------
insert into public.achievements (key, game_key, name, description, icon) values
  ('first_game', 'chess', 'First move', 'Finish your first chess game', '♟'),
  ('first_win_ai', 'chess', 'Machine tamer', 'Beat the computer for the first time', '🤖'),
  ('beat_expert', 'chess', 'Giant slayer', 'Beat the computer on Expert or higher', '🏆'),
  ('accuracy_90', 'chess', 'Precision', 'Play a reviewed game with 90%+ accuracy', '🎯'),
  ('first_online_win', 'chess', 'Real rival', 'Win your first game against a person', '⚔️'),
  ('rated_10', 'chess', 'Competitor', 'Finish 10 rated online games', '📊'),
  ('puzzles_10', 'chess', 'Warm-up', 'Solve 10 puzzles', '🧩'),
  ('puzzles_100', 'chess', 'Tactician', 'Solve 100 puzzles', '🧠'),
  ('puzzles_500', 'chess', 'Pattern master', 'Solve 500 puzzles', '💎'),
  ('puzzle_1800', 'chess', 'Sharp eye', 'Reach a puzzle rating of 1800', '🦅'),
  ('lesson_first', 'chess', 'Student', 'Complete your first lesson', '📘'),
  ('path_beginner', 'chess', 'Foundations', 'Complete every Beginner lesson', '🎓'),
  ('path_intermediate', 'chess', 'Tactics school', 'Complete every Intermediate lesson', '🏅'),
  ('path_advanced', 'chess', 'Endgame expert', 'Complete every Advanced lesson', '👑'),
  ('repertoire_5', 'chess', 'Opening book', 'Save 5 lines to your repertoire', '📖'),
  ('drills_25', 'chess', 'Booked up', 'Complete 25 opening drills', '🔁'),
  ('streak_3', null, 'Habit forming', 'Train 3 days in a row', '✨'),
  ('streak_7', null, 'On a roll', 'Train 7 days in a row', '🔥'),
  ('streak_30', null, 'Unstoppable', 'Train 30 days in a row', '🌋')
on conflict (key) do update set name = excluded.name, description = excluded.description, icon = excluded.icon;

-- Check every achievement for the current user, record new ones, return the new keys.
-- Lesson-path achievements depend on the lesson list, which lives in the app, so the
-- client passes those it has verified in p_claims (only those keys are accepted).
create or replace function public.refresh_achievements(p_claims text[] default '{}')
returns text[]
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  earned text[] := '{}';
  have text[];
  k text;
  streak int;
  claimable constant text[] := array['path_beginner', 'path_intermediate', 'path_advanced'];
begin
  if uid is null then return '{}'; end if;
  select coalesce(array_agg(achievement_key), '{}') into have from user_achievements where user_id = uid;
  streak := current_streak(uid);

  if exists (select 1 from games where status = 'finished' and uid in (created_by, white_id, black_id)) then earned := array_append(earned, 'first_game'); end if;
  if exists (select 1 from games where status = 'finished' and opponent_type = 'ai' and created_by = uid
             and ((user_color = 'w' and result = '1-0') or (user_color = 'b' and result = '0-1'))) then earned := array_append(earned, 'first_win_ai'); end if;
  if exists (select 1 from games where status = 'finished' and opponent_type = 'ai' and created_by = uid and ai_level >= 6
             and ((user_color = 'w' and result = '1-0') or (user_color = 'b' and result = '0-1'))) then earned := array_append(earned, 'beat_expert'); end if;
  if exists (select 1 from games where status = 'finished' and uid in (created_by, white_id, black_id)
             and ((coalesce(user_color, case when white_id = uid then 'w' else 'b' end) = 'w' and accuracy_white >= 90)
               or (coalesce(user_color, case when white_id = uid then 'w' else 'b' end) = 'b' and accuracy_black >= 90))
             and length(pgn) > 60) then earned := array_append(earned, 'accuracy_90'); end if;
  if exists (select 1 from games where status = 'finished' and opponent_type = 'human'
             and ((white_id = uid and result = '1-0') or (black_id = uid and result = '0-1'))) then earned := array_append(earned, 'first_online_win'); end if;
  if (select count(*) from games where status = 'finished' and opponent_type = 'human' and rated and uid in (white_id, black_id)) >= 10 then earned := array_append(earned, 'rated_10'); end if;
  if (select count(*) from puzzle_attempts where user_id = uid and solved) >= 10 then earned := array_append(earned, 'puzzles_10'); end if;
  if (select count(*) from puzzle_attempts where user_id = uid and solved) >= 100 then earned := array_append(earned, 'puzzles_100'); end if;
  if (select count(*) from puzzle_attempts where user_id = uid and solved) >= 500 then earned := array_append(earned, 'puzzles_500'); end if;
  if exists (select 1 from ratings where user_id = uid and category = 'puzzle' and rating >= 1800) then earned := array_append(earned, 'puzzle_1800'); end if;
  if exists (select 1 from lesson_progress where user_id = uid and completed) then earned := array_append(earned, 'lesson_first'); end if;
  if (select count(*) from repertoire_lines where user_id = uid) >= 5 then earned := array_append(earned, 'repertoire_5'); end if;
  if (select coalesce(sum(reviews), 0) from repertoire_lines where user_id = uid) >= 25 then earned := array_append(earned, 'drills_25'); end if;
  if streak >= 3 then earned := array_append(earned, 'streak_3'); end if;
  if streak >= 7 then earned := array_append(earned, 'streak_7'); end if;
  if streak >= 30 then earned := array_append(earned, 'streak_30'); end if;
  foreach k in array coalesce(p_claims, '{}') loop
    if k = any (claimable) then earned := array_append(earned, k); end if;
  end loop;

  earned := array(select unnest(earned) except select unnest(have));
  insert into user_achievements (user_id, achievement_key)
    select uid, unnest(earned) on conflict do nothing;
  return earned;
end;
$$;

-- ------------------------------------------------------------
-- Matchmaking: quick pairing by time control and rating
-- ------------------------------------------------------------
create table if not exists public.match_queue (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  initial_ms int,
  increment_ms int not null default 0,
  rated boolean not null default true,
  rating int not null default 1500,
  joined_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  game_id uuid references public.games (id) on delete set null
);
alter table public.match_queue enable row level security;
drop policy if exists "See your own queue entry" on public.match_queue;
create policy "See your own queue entry" on public.match_queue for select using (auth.uid() = user_id);

-- Call every ~2 seconds while searching. Returns {game_id} once paired, else {waiting, range}.
create or replace function public.find_match(p_initial_ms int, p_increment_ms int, p_rated boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mine match_queue;
  opp match_queue;
  my_rating int;
  my_range int;
  cid uuid;
  gid uuid;
  tc text;
  has_row boolean;
  v_rated boolean := p_rated and p_initial_ms is not null;
begin
  if uid is null then raise exception 'Sign in to play'; end if;
  if p_initial_ms is not null and (p_initial_ms < 30000 or p_initial_ms > 10800000) then raise exception 'Bad time control'; end if;
  -- One matcher at a time keeps two players from pairing with each other twice.
  perform pg_advisory_xact_lock(hashtext('mindgames.match_queue'));

  select * into mine from match_queue where user_id = uid;
  has_row := found;
  if has_row and mine.game_id is not null then
    delete from match_queue where user_id = uid;
    return jsonb_build_object('game_id', mine.game_id);
  end if;

  select round(rating) into my_rating from ratings
    where user_id = uid and game_key = 'chess' and category = rating_category(p_initial_ms, p_increment_ms);
  my_rating := coalesce(my_rating, 1500);

  if not has_row or mine.initial_ms is distinct from p_initial_ms or mine.increment_ms <> p_increment_ms or mine.rated <> v_rated then
    insert into match_queue (user_id, initial_ms, increment_ms, rated, rating, joined_at, seen_at)
    values (uid, p_initial_ms, p_increment_ms, v_rated, my_rating, now(), now())
    on conflict (user_id) do update set initial_ms = excluded.initial_ms, increment_ms = excluded.increment_ms,
      rated = excluded.rated, rating = excluded.rating, joined_at = now(), seen_at = now(), game_id = null;
    select * into mine from match_queue where user_id = uid;
  else
    update match_queue set seen_at = now(), rating = my_rating where user_id = uid;
  end if;

  -- Rating range widens the longer you wait: ±100, +50 every 5 seconds, up to ±600.
  my_range := least(600, 100 + 50 * floor(extract(epoch from now() - mine.joined_at) / 5)::int);

  select * into opp from match_queue q
  where q.user_id <> uid and q.game_id is null
    and q.initial_ms is not distinct from p_initial_ms and q.increment_ms = p_increment_ms and q.rated = v_rated
    and q.seen_at > now() - interval '10 seconds'
    and abs(q.rating - my_rating) <= greatest(my_range, least(600, 100 + 50 * floor(extract(epoch from now() - q.joined_at) / 5)::int))
  order by abs(q.rating - my_rating), q.joined_at
  limit 1;

  if not found then
    return jsonb_build_object('waiting', true, 'range', my_range, 'rating', my_rating);
  end if;

  tc := case when p_initial_ms is null then null
             else (p_initial_ms / 60000)::text || '+' || (p_increment_ms / 1000)::text end;
  insert into challenges (game_key, challenger_id, opponent_id, color, time_control, rated, initial_ms, increment_ms)
  values ('chess', opp.user_id, uid, 'random', tc, v_rated, p_initial_ms, p_increment_ms)
  returning id into cid;
  gid := accept_challenge(cid);

  update match_queue set game_id = gid where user_id = opp.user_id;
  delete from match_queue where user_id = uid;
  return jsonb_build_object('game_id', gid);
end;
$$;

create or replace function public.leave_queue()
returns void
language sql security definer set search_path = public
as $$ delete from match_queue where user_id = auth.uid() and game_id is null $$;

-- How many people are searching, per time control (for the lobby).
create or replace function public.queue_counts()
returns table (initial_ms int, increment_ms int, players bigint)
language sql stable security definer set search_path = public
as $$
  select initial_ms, increment_ms, count(*) from match_queue
  where game_id is null and seen_at > now() - interval '10 seconds'
  group by 1, 2
$$;

grant execute on function public.refresh_achievements(text[]) to authenticated;
create or replace function public.my_streak() returns int
language sql stable security definer set search_path = public as $$ select current_streak(auth.uid()) $$;
revoke execute on function public.current_streak(uuid) from public, anon, authenticated;
grant execute on function public.my_streak() to authenticated;
grant execute on function public.find_match(int, int, boolean) to authenticated;
grant execute on function public.leave_queue() to authenticated;
grant execute on function public.queue_counts() to anon, authenticated;
