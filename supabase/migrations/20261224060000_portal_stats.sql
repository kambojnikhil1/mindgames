-- MindGames: public portal statistics for the home page (totals only, no personal data).
-- Safe to run more than once.

create or replace function public.portal_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'players', (select count(*) from profiles),
    'online_now', (select count(*) from profiles where last_seen_at > now() - interval '5 minutes'),
    'chess_games', (select count(*) from games where status = 'finished'),
    'puzzles_solved', (select count(*) from puzzle_attempts where solved),
    'sudoku_solved', (select count(*) from game_scores where game_key = 'sudoku'),
    'memory_played', (select count(*) from game_scores where game_key = 'memory'),
    'lessons_done', (select count(*) from lesson_progress where completed),
    'hours_played', (select round(coalesce(sum(seconds), 0) / 3600.0, 1) from play_time)
  );
$$;

grant execute on function public.portal_stats() to anon, authenticated;
