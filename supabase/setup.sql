-- MindGames: complete database setup (all migrations in order).
-- Supabase Dashboard -> SQL Editor -> New query -> paste this whole file -> Run.
-- Safe to run more than once, and safe on a database where some parts already exist.

-- ============================================================================
-- 20261224000000_init.sql
-- ============================================================================
-- MindGames: initial schema
-- Run in Supabase: SQL Editor -> paste -> Run (or `supabase db push` with the CLI).
-- Safe to run more than once.
-- Every table has Row Level Security enabled.

-- ============================================================
-- Profiles (one per auth user, created automatically on sign-up)
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar_url text,
  country text,
  bio text check (char_length(bio) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);
drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
begin
  -- Keep the username only if it is valid and free; otherwise leave it null.
  if wanted is not null
     and (wanted !~ '^[A-Za-z0-9_]{3,20}$'
          or exists (select 1 from public.profiles where username = wanted)) then
    wanted := null;
  end if;
  insert into public.profiles (id, username, avatar_url)
  values (new.id, wanted, new.raw_user_meta_data ->> 'avatar_url');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ============================================================
-- Ratings (per user, per game, per category e.g. blitz / puzzles)
-- Glicko-2 fields. Written only by server code (Edge Functions with
-- the service role), so clients get read-only access.
-- ============================================================
create table if not exists public.ratings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_key text not null default 'chess',
  category text not null,            -- 'bullet' | 'blitz' | 'rapid' | 'classical' | 'puzzle' | 'ai'
  rating numeric not null default 1500,
  rd numeric not null default 350,
  volatility numeric not null default 0.06,
  games_played int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_key, category)
);

alter table public.ratings enable row level security;
drop policy if exists "Ratings are viewable by everyone" on public.ratings;
create policy "Ratings are viewable by everyone" on public.ratings for select using (true);

create table if not exists public.rating_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_key text not null default 'chess',
  category text not null,
  rating numeric not null,
  recorded_at timestamptz not null default now()
);
create index if not exists rating_history_user_id_game_key_category_recorded_at_idx on public.rating_history (user_id, game_key, category, recorded_at);
alter table public.rating_history enable row level security;
drop policy if exists "Rating history is viewable by everyone" on public.rating_history;
create policy "Rating history is viewable by everyone" on public.rating_history for select using (true);

-- ============================================================
-- Games (vs AI now; vs humans in phase 3)
-- ============================================================
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  game_key text not null default 'chess',
  status text not null default 'active' check (status in ('waiting', 'active', 'finished', 'aborted')),
  opponent_type text not null check (opponent_type in ('ai', 'human')),
  created_by uuid not null references public.profiles (id) on delete cascade,
  white_id uuid references public.profiles (id) on delete set null,
  black_id uuid references public.profiles (id) on delete set null,
  user_color text check (user_color in ('w', 'b')),        -- for AI games: the human's side
  ai_level int,
  time_control text,                                         -- e.g. '5+3' (minutes + increment)
  rated boolean not null default false,
  result text not null default '*' check (result in ('1-0', '0-1', '1/2-1/2', '*')),
  termination text,
  pgn text not null default '',
  fen text,
  accuracy_white numeric,
  accuracy_black numeric,
  analysis jsonb,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists games_created_by_created_at_idx on public.games (created_by, created_at desc);
create index if not exists games_white_id_idx on public.games (white_id);
create index if not exists games_black_id_idx on public.games (black_id);

alter table public.games enable row level security;

drop policy if exists "Players can view their games" on public.games;
create policy "Players can view their games"
  on public.games for select
  using (auth.uid() in (created_by, white_id, black_id));
drop policy if exists "Finished human games are public" on public.games;
create policy "Finished human games are public"
  on public.games for select
  using (opponent_type = 'human' and status = 'finished');
drop policy if exists "Users create their own AI games" on public.games;
create policy "Users create their own AI games"
  on public.games for insert
  with check (auth.uid() = created_by and opponent_type = 'ai');
drop policy if exists "Users update their own AI games" on public.games;
create policy "Users update their own AI games"
  on public.games for update
  using (auth.uid() = created_by and opponent_type = 'ai')
  with check (auth.uid() = created_by and opponent_type = 'ai');
drop policy if exists "Users delete their own AI games" on public.games;
create policy "Users delete their own AI games"
  on public.games for delete
  using (auth.uid() = created_by and opponent_type = 'ai');
-- Human-vs-human games are created and moved by Edge Functions (service role),
-- which validate every move on the server.

-- Moves of live games, streamed to both players via Realtime.
create table if not exists public.game_moves (
  game_id uuid not null references public.games (id) on delete cascade,
  ply int not null,
  san text not null,
  uci text not null,
  fen_after text not null,
  white_ms int,
  black_ms int,
  created_at timestamptz not null default now(),
  primary key (game_id, ply)
);
alter table public.game_moves enable row level security;
drop policy if exists "Players can view moves of their games" on public.game_moves;
create policy "Players can view moves of their games"
  on public.game_moves for select
  using (exists (
    select 1 from public.games g
    where g.id = game_id
      and (auth.uid() in (g.created_by, g.white_id, g.black_id) or g.status = 'finished')
  ));

-- ============================================================
-- Challenges (play a friend via link) - phase 3
-- ============================================================
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  game_key text not null default 'chess',
  challenger_id uuid not null references public.profiles (id) on delete cascade,
  opponent_id uuid references public.profiles (id) on delete cascade,  -- null = open link
  color text not null default 'random' check (color in ('w', 'b', 'random')),
  time_control text,
  rated boolean not null default false,
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'cancelled', 'expired')),
  game_id uuid references public.games (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 day'
);
alter table public.challenges enable row level security;
drop policy if exists "See challenges you sent, received, or open links" on public.challenges;
create policy "See challenges you sent, received, or open links"
  on public.challenges for select
  using (auth.uid() in (challenger_id, opponent_id) or opponent_id is null);
drop policy if exists "Create your own challenges" on public.challenges;
create policy "Create your own challenges"
  on public.challenges for insert with check (auth.uid() = challenger_id);
drop policy if exists "Cancel your own challenges" on public.challenges;
create policy "Cancel your own challenges"
  on public.challenges for update
  using (auth.uid() = challenger_id) with check (auth.uid() = challenger_id);

-- ============================================================
-- Friendships
-- ============================================================
create table if not exists public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
alter table public.friendships enable row level security;
drop policy if exists "See your friendships" on public.friendships;
create policy "See your friendships"
  on public.friendships for select using (auth.uid() in (requester_id, addressee_id));
drop policy if exists "Send friend requests" on public.friendships;
create policy "Send friend requests"
  on public.friendships for insert with check (auth.uid() = requester_id and status = 'pending');
drop policy if exists "Addressee answers a request" on public.friendships;
create policy "Addressee answers a request"
  on public.friendships for update using (auth.uid() = addressee_id) with check (auth.uid() = addressee_id);
drop policy if exists "Either side removes a friendship" on public.friendships;
create policy "Either side removes a friendship"
  on public.friendships for delete using (auth.uid() in (requester_id, addressee_id));

-- ============================================================
-- Puzzles (import the Lichess puzzle DB, CC0) - phase 2
-- ============================================================
create table if not exists public.puzzles (
  id text primary key,                 -- Lichess PuzzleId
  fen text not null,
  moves text[] not null,               -- UCI moves; first move is the opponent's setup move
  rating int not null,
  rating_deviation int,
  popularity int,
  themes text[] not null default '{}',
  opening_tags text[] not null default '{}'
);
create index if not exists puzzles_rating_idx on public.puzzles (rating);
create index if not exists puzzles_themes_idx on public.puzzles using gin (themes);
alter table public.puzzles enable row level security;
drop policy if exists "Puzzles are viewable by everyone" on public.puzzles;
create policy "Puzzles are viewable by everyone" on public.puzzles for select using (true);

create table if not exists public.puzzle_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  puzzle_id text not null references public.puzzles (id) on delete cascade,
  solved boolean not null,
  time_ms int,
  rating_before int,
  rating_after int,
  next_review_at timestamptz,          -- spaced repetition for failed puzzles
  created_at timestamptz not null default now()
);
create index if not exists puzzle_attempts_user_id_created_at_idx on public.puzzle_attempts (user_id, created_at desc);
create index if not exists puzzle_attempts_user_id_next_review_at_idx on public.puzzle_attempts (user_id, next_review_at) where next_review_at is not null;
alter table public.puzzle_attempts enable row level security;
drop policy if exists "Users see their attempts" on public.puzzle_attempts;
create policy "Users see their attempts" on public.puzzle_attempts for select using (auth.uid() = user_id);
drop policy if exists "Users record their attempts" on public.puzzle_attempts;
create policy "Users record their attempts" on public.puzzle_attempts for insert with check (auth.uid() = user_id);

-- ============================================================
-- Openings repertoire & lessons - phase 4
-- ============================================================
create table if not exists public.repertoire_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  color text not null check (color in ('w', 'b')),
  name text not null,
  pgn text not null,
  ease numeric not null default 2.5,   -- SM-2 spaced repetition
  interval_days int not null default 0,
  next_review_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.repertoire_lines enable row level security;
drop policy if exists "Users manage their repertoire" on public.repertoire_lines;
create policy "Users manage their repertoire" on public.repertoire_lines
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.lesson_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_key text not null,
  completed boolean not null default false,
  score int,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_key)
);
alter table public.lesson_progress enable row level security;
drop policy if exists "Users manage their lesson progress" on public.lesson_progress;
create policy "Users manage their lesson progress" on public.lesson_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- Achievements
-- ============================================================
create table if not exists public.achievements (
  key text primary key,
  game_key text,                        -- null = portal-wide
  name text not null,
  description text not null,
  icon text
);
alter table public.achievements enable row level security;
drop policy if exists "Achievements are viewable by everyone" on public.achievements;
create policy "Achievements are viewable by everyone" on public.achievements for select using (true);

create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_key text not null references public.achievements (key) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_key)
);
alter table public.user_achievements enable row level security;
drop policy if exists "User achievements are viewable by everyone" on public.user_achievements;
create policy "User achievements are viewable by everyone" on public.user_achievements for select using (true);
-- Granted by server code only.

insert into public.achievements (key, game_key, name, description, icon) values
  ('first_game', 'chess', 'First move', 'Finish your first chess game', '♟'),
  ('first_win_ai', 'chess', 'Machine tamer', 'Beat the computer for the first time', '🤖'),
  ('beat_expert', 'chess', 'Giant slayer', 'Beat the computer on Expert or higher', '🏆'),
  ('accuracy_90', 'chess', 'Precision', 'Play a game with 90%+ accuracy', '🎯'),
  ('puzzles_100', 'chess', 'Tactician', 'Solve 100 puzzles', '🧩'),
  ('streak_7', null, 'On a roll', 'Train 7 days in a row', '🔥')
on conflict (key) do nothing;

-- ============================================================
-- Realtime: stream live moves and challenges
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['game_moves', 'challenges', 'games'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============================================================================
-- 20261224010000_puzzles.sql
-- ============================================================================
-- MindGames phase 2: puzzle trainer, puzzle rating (Glicko-2), spaced repetition, progress stats.
-- Run after 20261224000000_init.sql.

-- Random key for fast random picks without ORDER BY random() over millions of rows.
alter table public.puzzles add column if not exists rnd double precision not null default random();
create index if not exists puzzles_rnd_idx on public.puzzles (rnd);
create index if not exists puzzles_rating_rnd_idx on public.puzzles (rating, rnd);

-- Failed puzzles come back for review: 1, 3, 7, 21 days.
create table if not exists public.puzzle_reviews (
  user_id uuid not null references public.profiles (id) on delete cascade,
  puzzle_id text not null references public.puzzles (id) on delete cascade,
  step int not null default 0,
  next_review_at timestamptz not null,
  primary key (user_id, puzzle_id)
);
create index if not exists puzzle_reviews_user_id_next_review_at_idx on public.puzzle_reviews (user_id, next_review_at);
alter table public.puzzle_reviews enable row level security;
drop policy if exists "Users see their reviews" on public.puzzle_reviews;
create policy "Users see their reviews" on public.puzzle_reviews for select using (auth.uid() = user_id);

-- Attempts are written only through record_puzzle_attempt() so ratings can't be edited directly.
drop policy if exists "Users record their attempts" on public.puzzle_attempts;
alter table public.puzzle_attempts add column if not exists rated boolean not null default true;
alter table public.puzzle_attempts add column if not exists mode text not null default 'rated';

-- ------------------------------------------------------------
-- Glicko-2 (single game). Mirrors src/chess/glicko.ts.
-- ------------------------------------------------------------
create or replace function public.glicko2_update(
  p_rating double precision, p_rd double precision, p_vol double precision,
  o_rating double precision, o_rd double precision, score double precision,
  out rating double precision, out rd double precision, out volatility double precision)
language plpgsql immutable
as $$
declare
  scale constant double precision := 173.7178;
  tau constant double precision := 0.75;
  eps constant double precision := 0.000001;
  mu double precision := (p_rating - 1500) / scale;
  phi double precision := p_rd / scale;
  mu_j double precision := (o_rating - 1500) / scale;
  phi_j double precision := o_rd / scale;
  g double precision; e double precision; v double precision; delta double precision;
  a double precision; big_a double precision; big_b double precision; c double precision;
  f_a double precision; f_b double precision; f_c double precision;
  k int; i int := 0;
  new_sigma double precision; phi_star double precision; new_phi double precision; new_mu double precision;
begin
  g := 1 / sqrt(1 + 3 * phi_j * phi_j / (pi() * pi()));
  e := 1 / (1 + exp(-g * (mu - mu_j)));
  v := 1 / (g * g * e * (1 - e));
  delta := v * g * (score - e);

  a := ln(p_vol * p_vol);
  big_a := a;
  if delta * delta > phi * phi + v then
    big_b := ln(delta * delta - phi * phi - v);
  else
    k := 1;
    while (exp(a - k * tau) * (delta * delta - phi * phi - v - exp(a - k * tau)))
            / (2 * power(phi * phi + v + exp(a - k * tau), 2)) - ((a - k * tau) - a) / (tau * tau) < 0 loop
      k := k + 1;
    end loop;
    big_b := a - k * tau;
  end if;

  f_a := (exp(big_a) * (delta * delta - phi * phi - v - exp(big_a))) / (2 * power(phi * phi + v + exp(big_a), 2)) - (big_a - a) / (tau * tau);
  f_b := (exp(big_b) * (delta * delta - phi * phi - v - exp(big_b))) / (2 * power(phi * phi + v + exp(big_b), 2)) - (big_b - a) / (tau * tau);
  while abs(big_b - big_a) > eps and i < 100 loop
    c := big_a + (big_a - big_b) * f_a / (f_b - f_a);
    f_c := (exp(c) * (delta * delta - phi * phi - v - exp(c))) / (2 * power(phi * phi + v + exp(c), 2)) - (c - a) / (tau * tau);
    if f_c * f_b <= 0 then
      big_a := big_b; f_a := f_b;
    else
      f_a := f_a / 2;
    end if;
    big_b := c; f_b := f_c;
    i := i + 1;
  end loop;
  new_sigma := exp(big_a / 2);

  phi_star := sqrt(phi * phi + new_sigma * new_sigma);
  new_phi := 1 / sqrt(1 / (phi_star * phi_star) + 1 / v);
  new_mu := mu + new_phi * new_phi * g * (score - e);

  rating := greatest(400, least(3500, new_mu * scale + 1500));
  rd := greatest(45, least(350, new_phi * scale));
  volatility := least(0.1, new_sigma);
end;
$$;

-- ------------------------------------------------------------
-- Record an attempt. Only the first attempt at a puzzle changes the rating.
-- ------------------------------------------------------------
create or replace function public.record_puzzle_attempt(
  p_puzzle_id text, p_solved boolean, p_time_ms int default null, p_mode text default 'rated')
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pz record;
  r record;
  upd record;
  first_try boolean;
  is_rated boolean;
  rev record;
  has_rev boolean;
  new_rating double precision;
  new_rd double precision;
  intervals int[] := array[1, 3, 7, 21];
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_mode not in ('rated', 'review', 'rush', 'daily') then raise exception 'Bad mode'; end if;
  select id, rating, coalesce(rating_deviation, 80) as rd into pz from puzzles where id = p_puzzle_id;
  if not found then raise exception 'Unknown puzzle'; end if;

  insert into ratings (user_id, game_key, category) values (uid, 'chess', 'puzzle')
    on conflict do nothing;
  select * into r from ratings where user_id = uid and game_key = 'chess' and category = 'puzzle' for update;

  first_try := not exists (select 1 from puzzle_attempts where user_id = uid and puzzle_id = p_puzzle_id);
  is_rated := first_try and p_mode in ('rated', 'daily');
  new_rating := r.rating;
  new_rd := r.rd;

  if is_rated then
    select * into upd from glicko2_update(r.rating, r.rd, r.volatility, pz.rating, pz.rd, case when p_solved then 1 else 0 end);
    update ratings set rating = upd.rating, rd = upd.rd, volatility = upd.volatility,
      games_played = games_played + 1, updated_at = now()
      where user_id = uid and game_key = 'chess' and category = 'puzzle';
    insert into rating_history (user_id, game_key, category, rating) values (uid, 'chess', 'puzzle', upd.rating);
    new_rating := upd.rating;
    new_rd := upd.rd;
  end if;

  insert into puzzle_attempts (user_id, puzzle_id, solved, time_ms, rating_before, rating_after, rated, mode)
  values (uid, p_puzzle_id, p_solved, p_time_ms, round(r.rating), round(new_rating), is_rated, p_mode);

  -- Spaced repetition
  select * into rev from puzzle_reviews where user_id = uid and puzzle_id = p_puzzle_id;
  has_rev := found;
  if not p_solved then
    insert into puzzle_reviews (user_id, puzzle_id, step, next_review_at)
      values (uid, p_puzzle_id, 0, now() + interval '1 day')
      on conflict (user_id, puzzle_id) do update set step = 0, next_review_at = now() + interval '1 day';
  elsif has_rev and rev.next_review_at <= now() then
    if rev.step + 1 >= array_length(intervals, 1) then
      delete from puzzle_reviews where user_id = uid and puzzle_id = p_puzzle_id;
    else
      update puzzle_reviews set step = rev.step + 1,
        next_review_at = now() + make_interval(days => intervals[rev.step + 2])
        where user_id = uid and puzzle_id = p_puzzle_id;
    end if;
  end if;

  return jsonb_build_object(
    'rated', is_rated,
    'rating_before', round(r.rating),
    'rating_after', round(new_rating),
    'rd', round(new_rd));
end;
$$;

-- ------------------------------------------------------------
-- Pick a puzzle. Defaults to the user's rating ± 150 and puzzles not yet tried.
-- ------------------------------------------------------------
create or replace function public.next_puzzle(
  p_theme text default null, p_min int default null, p_max int default null, p_exclude text[] default '{}')
returns setof public.puzzles
language plpgsql stable security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  my_rating int := 1500;
  lo int; hi int;
  start double precision := random();
  widen int := 0;
begin
  if uid is not null then
    select round(rating) into my_rating from ratings where user_id = uid and game_key = 'chess' and category = 'puzzle';
    my_rating := coalesce(my_rating, 1500);
  end if;
  -- Widen the window step by step if nothing matches (rare themes).
  while widen < 4 loop
    lo := coalesce(p_min, my_rating - 150) - widen * 250;
    hi := coalesce(p_max, my_rating + 150) + widen * 250;
    return query
      select * from puzzles p
      where p.rating between lo and hi
        and (p_theme is null or p.themes @> array[p_theme])
        and not (p.id = any (p_exclude))
        and (uid is null or not exists (select 1 from puzzle_attempts a where a.user_id = uid and a.puzzle_id = p.id))
        and p.rnd >= start
      order by p.rnd
      limit 1;
    if found then return; end if;
    return query
      select * from puzzles p
      where p.rating between lo and hi
        and (p_theme is null or p.themes @> array[p_theme])
        and not (p.id = any (p_exclude))
        and (uid is null or not exists (select 1 from puzzle_attempts a where a.user_id = uid and a.puzzle_id = p.id))
      order by p.rnd
      limit 1;
    if found then return; end if;
    widen := widen + 1;
  end loop;
end;
$$;

-- Next puzzle due for review (failed earlier).
create or replace function public.next_review_puzzle()
returns setof public.puzzles
language sql stable security definer set search_path = public
as $$
  select p.* from puzzle_reviews r join puzzles p on p.id = r.puzzle_id
  where r.user_id = auth.uid() and r.next_review_at <= now()
  order by r.next_review_at
  limit 1;
$$;

-- Same puzzle for everyone each day.
create or replace function public.daily_puzzle()
returns setof public.puzzles
language sql stable security definer set search_path = public
as $$
  select * from puzzles
  where rating between 1300 and 1900 and coalesce(popularity, 0) >= 90
    and rnd >= ('x' || substr(md5(current_date::text), 1, 8))::bit(32)::bigint / 4294967296.0
  order by rnd
  limit 1;
$$;

-- ------------------------------------------------------------
-- Progress stats
-- ------------------------------------------------------------
create or replace function public.puzzle_theme_stats()
returns table (theme text, attempts bigint, solved bigint)
language sql stable security definer set search_path = public
as $$
  select t.theme, count(*), count(*) filter (where a.solved)
  from puzzle_attempts a
  join puzzles p on p.id = a.puzzle_id
  cross join lateral unnest(p.themes) as t(theme)
  where a.user_id = auth.uid()
  group by t.theme
  order by count(*) desc;
$$;

-- Days with any training activity (puzzles or games), for streaks and the heatmap.
create or replace function public.activity_days(p_days int default 120)
returns table (day date, puzzles bigint, games bigint)
language sql stable security definer set search_path = public
as $$
  with p as (
    select (created_at at time zone 'utc')::date as day, count(*) as n
    from puzzle_attempts where user_id = auth.uid() and created_at > now() - make_interval(days => p_days)
    group by 1
  ), g as (
    select (created_at at time zone 'utc')::date as day, count(*) as n
    from games where created_by = auth.uid() and created_at > now() - make_interval(days => p_days)
    group by 1
  )
  select coalesce(p.day, g.day), coalesce(p.n, 0), coalesce(g.n, 0)
  from p full join g on p.day = g.day
  order by 1;
$$;

grant execute on function public.record_puzzle_attempt(text, boolean, int, text) to authenticated;
grant execute on function public.next_review_puzzle() to authenticated;
grant execute on function public.puzzle_theme_stats() to authenticated;
grant execute on function public.activity_days(int) to authenticated;
grant execute on function public.next_puzzle(text, int, int, text[]) to anon, authenticated;
grant execute on function public.daily_puzzle() to anon, authenticated;
revoke execute on function public.glicko2_update(double precision, double precision, double precision, double precision, double precision, double precision) from public;

-- ============================================================================
-- 20261224020000_multiplayer.sql
-- ============================================================================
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
