-- MindGames platform: everything game-specific in the database becomes generic, so a new
-- game needs no database change. Games are identified by their manifest key
-- (lowercase letters, digits and dashes). Safe to run more than once.

-- ------------------------------------------------------------
-- Any registered game can save scores and play time
-- ------------------------------------------------------------
alter table public.game_scores drop constraint if exists game_scores_game_key_check;
alter table public.game_scores add constraint game_scores_game_key_check check (game_key ~ '^[a-z][a-z0-9-]{1,29}$');
alter table public.game_scores drop constraint if exists game_scores_mode_check;
alter table public.game_scores add constraint game_scores_mode_check check (char_length(mode) between 1 and 40);
-- Untimed games (points only) record 0 ms.
alter table public.game_scores drop constraint if exists game_scores_time_ms_check;
alter table public.game_scores add constraint game_scores_time_ms_check check (time_ms between 0 and 86400000);

alter table public.play_time drop constraint if exists play_time_game_key_check;
alter table public.play_time add constraint play_time_game_key_check check (game_key ~ '^[a-z][a-z0-9-]{1,29}$');

-- A buggy or edited client can't flood the scores table.
create or replace function public.game_scores_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from game_scores where user_id = new.user_id and created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Too many results saved in the last hour. Take a break!';
  end if;
  return new;
end;
$$;
drop trigger if exists game_scores_rate_limit on public.game_scores;
create trigger game_scores_rate_limit before insert on public.game_scores for each row execute function public.game_scores_rate_limit();

-- ------------------------------------------------------------
-- Leaderboards for any game
-- ------------------------------------------------------------
drop function if exists public.score_leaderboard(text, text, int);
create or replace function public.score_leaderboard(p_game text, p_mode text, p_limit int default 50, p_higher_better boolean default false)
returns table (rank bigint, user_id uuid, username text, time_ms int, score int, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  with best as (
    select distinct on (s.user_id) s.user_id, s.time_ms, s.score, s.created_at
    from game_scores s
    where s.game_key = p_game and s.mode = p_mode
    order by s.user_id, case when p_higher_better then -s.score else s.score end nulls last, s.time_ms
  )
  select rank() over (order by case when p_higher_better then -b.score else b.score end nulls last, b.time_ms),
         b.user_id, p.username, b.time_ms, b.score, b.created_at
  from best b join profiles p on p.id = b.user_id
  where not p.fair_play_hold and p.username is not null
  order by case when p_higher_better then -b.score else b.score end nulls last, b.time_ms
  limit least(greatest(p_limit, 1), 200);
$$;
grant execute on function public.score_leaderboard(text, text, int, boolean) to anon, authenticated;

-- Rating boards (Glicko-2 `ratings` table) for any game, not just chess.
drop function if exists public.leaderboard(text, boolean, int);
create or replace function public.leaderboard(p_category text, p_friends_only boolean default false, p_limit int default 50, p_game text default 'chess')
returns table (rank bigint, user_id uuid, username text, rating int, games int, online boolean)
language sql stable security definer set search_path = public as $$
  with board as (
    select r.user_id, p.username, round(r.rating)::int as rating, r.games_played as games,
      coalesce(p.last_seen_at > now() - interval '2 minutes', false) as online
    from ratings r join profiles p on p.id = r.user_id
    where r.game_key = p_game and r.category = p_category and not p.fair_play_hold and p.username is not null
      and r.games_played >= case when p_category = 'puzzle' then 20 else 5 end
      and r.rd < 150
      and (not p_friends_only or r.user_id = auth.uid() or exists (
        select 1 from friendships f where f.status = 'accepted'
          and ((f.requester_id = auth.uid() and f.addressee_id = r.user_id) or (f.addressee_id = auth.uid() and f.requester_id = r.user_id))))
  )
  select rank() over (order by rating desc), user_id, username, rating, games, online
  from board order by rating desc, username limit least(greatest(p_limit, 1), 200);
$$;
grant execute on function public.leaderboard(text, boolean, int, text) to anon, authenticated;

-- ------------------------------------------------------------
-- Cloud saves: any game can keep a player's progress (unfinished puzzle, unlocked
-- levels…) in named slots. Small JSON only.
-- ------------------------------------------------------------
create table if not exists public.game_saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_key text not null check (game_key ~ '^[a-z][a-z0-9-]{1,29}$'),
  slot text not null default 'main' check (char_length(slot) between 1 and 40),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_key, slot),
  constraint game_saves_size check (pg_column_size(data) <= 262144)
);
alter table public.game_saves enable row level security;
drop policy if exists "Players read their own saves" on public.game_saves;
create policy "Players read their own saves" on public.game_saves for select using (auth.uid() = user_id);
drop policy if exists "Players write their own saves" on public.game_saves;
create policy "Players write their own saves" on public.game_saves for insert with check (auth.uid() = user_id);
drop policy if exists "Players update their own saves" on public.game_saves;
create policy "Players update their own saves" on public.game_saves for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Players delete their own saves" on public.game_saves;
create policy "Players delete their own saves" on public.game_saves for delete using (auth.uid() = user_id);

create or replace function public.game_saves_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from game_saves where user_id = new.user_id and game_key = new.game_key) >= 20 then
    raise exception 'A game can keep at most 20 save slots.';
  end if;
  return new;
end;
$$;
drop trigger if exists game_saves_limit on public.game_saves;
create trigger game_saves_limit before insert on public.game_saves for each row execute function public.game_saves_limit();

-- ------------------------------------------------------------
-- Dashboard: chess keeps its own block; every score-based game is summarised
-- generically as scores[game][mode] = {plays, best_time, best_low, best_high}.
-- ------------------------------------------------------------
create or replace function public.my_dashboard()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id),
  g as (
    select g.* from games g, me
    where g.status = 'finished' and g.game_key = 'chess' and me.id in (g.created_by, g.white_id, g.black_id)
  ),
  gr as (
    select
      count(*) as games,
      count(*) filter (where opponent_type = 'human') as online_games,
      count(*) filter (where
        (coalesce(user_color, case when white_id = (select id from me) then 'w' else 'b' end) = 'w' and result = '1-0') or
        (coalesce(user_color, case when white_id = (select id from me) then 'w' else 'b' end) = 'b' and result = '0-1')) as wins,
      count(*) filter (where result = '1/2-1/2') as draws
    from g
  )
  select jsonb_build_object(
    'chess', jsonb_build_object(
      'games', gr.games, 'wins', gr.wins, 'draws', gr.draws, 'online_games', gr.online_games,
      'puzzles_solved', (select count(*) from puzzle_attempts, me where user_id = me.id and solved),
      'puzzles_failed', (select count(*) from puzzle_attempts, me where user_id = me.id and not solved),
      'lessons', (select count(*) from lesson_progress, me where user_id = me.id and completed),
      'drills', (select coalesce(sum(reviews), 0) from repertoire_lines, me where user_id = me.id),
      'ratings', coalesce((select jsonb_object_agg(category, round(rating)) from ratings, me where user_id = me.id and game_key = 'chess'), '{}'::jsonb)
    ),
    'scores', coalesce((
      select jsonb_object_agg(game_key, modes) from (
        select game_key, jsonb_object_agg(mode, jsonb_build_object('plays', n, 'best_time', bt, 'best_low', lo, 'best_high', hi)) as modes
        from (
          select s.game_key, s.mode, count(*) as n, min(s.time_ms) as bt, min(s.score) as lo, max(s.score) as hi
          from game_scores s, me where s.user_id = me.id group by s.game_key, s.mode
        ) x group by game_key
      ) y), '{}'::jsonb),
    'time', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'game', game_key, 'seconds', seconds) order by day)
                      from play_time, me where user_id = me.id and day > (now() at time zone 'utc')::date - 400), '[]'::jsonb),
    'streak', current_streak((select id from me)),
    'achievements', (select count(*) from user_achievements, me where user_id = me.id)
  )
  from gr;
$$;
grant execute on function public.my_dashboard() to authenticated;

-- ------------------------------------------------------------
-- Portal stats: add totals across every game
-- ------------------------------------------------------------
create or replace function public.portal_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'players', (select count(*) from profiles),
    'online_now', (select count(*) from profiles where last_seen_at > now() - interval '5 minutes'),
    'chess_games', (select count(*) from games where status = 'finished'),
    'puzzles_solved', (select count(*) from puzzle_attempts where solved),
    'sudoku_solved', (select count(*) from game_scores where game_key = 'sudoku'),
    'memory_played', (select count(*) from game_scores where game_key = 'memory'),
    'rounds_played', (select count(*) from game_scores),
    'games_with_players', (select count(distinct game_key) from play_time),
    'lessons_done', (select count(*) from lesson_progress where completed),
    'hours_played', (select round(coalesce(sum(seconds), 0) / 3600.0, 1) from play_time)
  );
$$;
grant execute on function public.portal_stats() to anon, authenticated;
