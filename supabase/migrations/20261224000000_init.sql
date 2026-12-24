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
