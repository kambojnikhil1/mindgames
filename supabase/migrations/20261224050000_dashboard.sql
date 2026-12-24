-- MindGames: one account for every game. Saved theme/preferences, play time per game,
-- and a single dashboard summary. Safe to run more than once.

alter table public.profiles add column if not exists preferences jsonb not null default '{}'::jsonb;

create table if not exists public.play_time (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_key text not null check (game_key in ('chess', 'sudoku', 'memory', 'go')),
  day date not null,
  seconds int not null default 0,
  primary key (user_id, game_key, day)
);
alter table public.play_time enable row level security;
drop policy if exists "See your own play time" on public.play_time;
create policy "See your own play time" on public.play_time for select using (auth.uid() = user_id);

-- The app reports active time about once a minute. Capped so a buggy or edited
-- client can't add more than a day's worth.
create or replace function public.add_play_time(p_game text, p_seconds int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_seconds is null or p_seconds <= 0 then return; end if;
  insert into play_time (user_id, game_key, day, seconds)
  values (auth.uid(), p_game, (now() at time zone 'utc')::date, least(p_seconds, 300))
  on conflict (user_id, game_key, day) do update
    set seconds = least(play_time.seconds + least(excluded.seconds, 300), 86400);
end;
$$;

-- Everything the dashboard needs in one call.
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
    'sudoku', jsonb_build_object(
      'solved', (select count(*) from game_scores, me where user_id = me.id and game_key = 'sudoku'),
      'by_mode', coalesce((select jsonb_object_agg(mode, n) from (select mode, count(*) n from game_scores, me where user_id = me.id and game_key = 'sudoku' group by mode) x), '{}'::jsonb),
      'best', coalesce((select jsonb_object_agg(mode, t) from (select mode, min(time_ms) t from game_scores, me where user_id = me.id and game_key = 'sudoku' group by mode) x), '{}'::jsonb)
    ),
    'memory', jsonb_build_object(
      'played', (select count(*) from game_scores, me where user_id = me.id and game_key = 'memory'),
      'by_mode', coalesce((select jsonb_object_agg(mode, n) from (select mode, count(*) n from game_scores, me where user_id = me.id and game_key = 'memory' group by mode) x), '{}'::jsonb),
      'best_moves', coalesce((select jsonb_object_agg(mode, s) from (select mode, min(score) s from game_scores, me where user_id = me.id and game_key = 'memory' group by mode) x), '{}'::jsonb)
    ),
    'time', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'game', game_key, 'seconds', seconds) order by day)
                      from play_time, me where user_id = me.id and day > (now() at time zone 'utc')::date - 400), '[]'::jsonb),
    'streak', current_streak((select id from me)),
    'achievements', (select count(*) from user_achievements, me where user_id = me.id)
  )
  from gr;
$$;

-- Playing Sudoku or Memory also keeps the training streak going.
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
    union select (created_at at time zone 'utc')::date from game_scores where user_id = p_user and created_at > now() - interval '400 days'
  ) s;
  if days is null then return 0; end if;
  if not (d = any (days)) then d := d - 1; end if;
  while d = any (days) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.current_streak(uuid) from public, anon, authenticated;

grant execute on function public.add_play_time(text, int) to authenticated;
grant execute on function public.my_dashboard() to authenticated;
