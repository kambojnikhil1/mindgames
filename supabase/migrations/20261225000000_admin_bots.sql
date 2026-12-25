-- MindGames: owner-only admin dashboard, and computer players ("bots").
-- Safe to run more than once.
--
-- Bots are always marked as bots. They live in their own tables, so they can never be
-- counted as people: no real-player number anywhere in this file includes them.

-- ------------------------------------------------------------
-- Who is an admin. Only this SQL editor can add one:
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;
-- ------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.require_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.require_admin() from public, anon, authenticated;

-- ------------------------------------------------------------
-- Bots
-- ------------------------------------------------------------
create table if not exists public.bots (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name ~ '^[A-Za-z][A-Za-z .''-]{1,23}$'),
  skill real not null default 0.5 check (skill between 0 and 1),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.bot_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,          -- master switch
  on_leaderboards boolean not null default true,  -- show bot scores as targets
  show_online boolean not null default true,      -- show the bot count on the home page
  activity int not null default 35 check (activity between 0 and 100) -- about how many % are awake at a time
);
insert into public.bot_settings (id) values (true) on conflict do nothing;

-- The range of results bots get on each leaderboard. `best` is a top bot, `worst` a beginner.
-- kind: time = fastest wins, low = fewest points wins, high = most points wins.
create table if not exists public.bot_boards (
  game_key text not null,
  mode text not null,       -- 'daily' covers every daily board
  kind text not null check (kind in ('time', 'low', 'high')),
  best int not null, worst int not null,          -- milliseconds for time, points otherwise
  best_ms int not null default 60000, worst_ms int not null default 60000, -- time shown beside points
  primary key (game_key, mode)
);
alter table public.bots enable row level security;
alter table public.bot_settings enable row level security;
alter table public.bot_boards enable row level security;
revoke all on public.bots, public.bot_settings, public.bot_boards from anon, authenticated;

insert into public.bots (name, skill)
select n, round((0.15 + 0.8 * ((row_number() over () * 37) % 61) / 61.0)::numeric, 2) from unnest(array[
  'Aarav Mehta','Sofia Rossi','Liam Carter','Priya Nair','Mateo Alvarez','Emma Schmidt','Kenji Mori','Fatima Zahra','Noah Bennett','Ananya Iyer',
  'Lucas Moreau','Chloe Dubois','Omar Haddad','Isla Murphy','Rohan Kapoor','Mia Lindqvist','Diego Torres','Zara Ahmed','Ethan Brooks','Yuki Tanaka',
  'Kavya Reddy','Oliver Grant','Leila Karimi','Tomas Novak','Amara Okafor','Hugo Laurent','Sana Sheikh','Jonas Weber','Ishaan Verma','Grace Kim',
  'Viktor Petrov','Neha Joshi','Samuel Osei','Elena Popa','Arjun Rao','Maya Cohen','Felipe Costa','Hana Suzuki','Jack Turner','Diya Patel',
  'Anders Berg','Nadia Hassan','Vikram Singh','Lena Fischer','Marco Bianchi','Tara Menon','Kofi Mensah','Alina Kowalska','Dev Malhotra','Ruby Walsh',
  'Minh Tran','Carla Mendes','Rahul Desai','Freya Nielsen','Ali Demir','Pooja Bhatt','Ivan Horvat','Nina Sokol','Aditya Ghosh','Lucy Harris'
]) as n
on conflict (name) do nothing;

insert into public.bot_boards (game_key, mode, kind, best, worst, best_ms, worst_ms) values
  ('sudoku','daily','time',240000,1500000,0,0), ('sudoku','easy','time',150000,720000,0,0), ('sudoku','medium','time',270000,1200000,0,0), ('sudoku','hard','time',480000,2100000,0,0), ('sudoku','expert','time',780000,3300000,0,0),
  ('memory','4x4','low',11,24,24000,70000), ('memory','4x6','low',18,42,45000,130000), ('memory','6x6','low',30,70,80000,260000),
  ('word-guess','daily','low',3,6,45000,300000), ('word-guess','free-4','low',3,6,30000,200000), ('word-guess','free-5','low',3,6,40000,260000), ('word-guess','free-6','low',3,6,50000,300000),
  ('starfield','daily','time',50000,420000,0,0), ('starfield','5','time',9000,70000,0,0), ('starfield','6','time',18000,150000,0,0), ('starfield','7','time',38000,320000,0,0), ('starfield','8','time',75000,600000,0,0), ('starfield','9','time',130000,900000,0,0),
  ('reversi','level-1','high',52,6,150000,420000), ('reversi','level-2','high',40,4,170000,460000), ('reversi','level-3','high',26,2,200000,540000), ('reversi','level-4','high',14,2,240000,600000),
  ('number-merge','4','high',26000,1800,480000,150000), ('number-merge','5','high',60000,6000,900000,300000), ('number-merge','3','high',900,120,90000,30000), ('number-merge','rush','high',4200,900,120000,120000),
  ('checkers','level-1','time',110000,480000,0,0), ('checkers','level-2','time',150000,600000,0,0), ('checkers','level-3','time',220000,840000,0,0), ('checkers','level-4','time',320000,1100000,0,0),
  ('mahjong-tiles','daily','time',210000,900000,0,0), ('mahjong-tiles','garden','time',45000,200000,0,0), ('mahjong-tiles','pyramid','time',85000,380000,0,0), ('mahjong-tiles','butterfly','time',160000,700000,0,0), ('mahjong-tiles','bridge','time',190000,800000,0,0), ('mahjong-tiles','turtle','time',220000,950000,0,0), ('mahjong-tiles','fortress','time',250000,1000000,0,0),
  ('minefield','daily','time',38000,260000,0,0), ('minefield','easy','time',12000,110000,0,0), ('minefield','medium','time',55000,420000,0,0), ('minefield','hard','time',110000,700000,0,0), ('minefield','expert','time',170000,900000,0,0),
  ('picture-logic','daily','time',90000,540000,0,0), ('picture-logic','5','time',10000,70000,0,0), ('picture-logic','10','time',80000,480000,0,0), ('picture-logic','15','time',240000,1200000,0,0),
  ('binary-grid','daily','time',60000,420000,0,0), ('binary-grid','6','time',20000,150000,0,0), ('binary-grid','8','time',55000,400000,0,0), ('binary-grid','10','time',120000,780000,0,0), ('binary-grid','12','time',240000,1300000,0,0),
  ('math-sprint','starter','high',1700,200,60000,60000), ('math-sprint','easy','high',1300,150,60000,60000), ('math-sprint','medium','high',950,100,60000,60000), ('math-sprint','hard','high',600,60,60000,60000), ('math-sprint','tables','high',1500,160,60000,60000),
  ('type-race','easy','high',92,24,15000,58000), ('type-race','normal','high',88,22,18000,72000), ('type-race','hard','high',74,18,20000,84000), ('type-race','words60','high',95,24,60000,60000), ('type-race','words30','high',102,26,30000,30000),
  ('solitaire','draw1','time',130000,700000,0,0), ('solitaire','draw3','time',170000,900000,0,0)
on conflict (game_key, mode) do nothing;

-- Repeatable "random" number from 0 to 9999 for a piece of text.
create or replace function public.bot_hash(p text)
returns int language sql immutable as $$ select ('x' || substr(md5(p), 1, 7))::bit(28)::int % 10000 $$;

-- Bots awake right now: a different mix every half hour. Internal.
create or replace function public.bots_awake()
returns table (id uuid, name text, skill real, game_key text) language sql stable security definer set search_path = public as $$
  with slot as (select floor(extract(epoch from now()) / 1800)::bigint as t),
  g as (select array_agg(distinct b.game_key order by b.game_key) as keys from bot_boards b)
  select b.id, b.name, b.skill, g.keys[1 + bot_hash(b.name || slot.t || 'g') % array_length(g.keys, 1)]
  from bots b, slot, g, bot_settings s
  where s.enabled and b.enabled and bot_hash(b.name || slot.t) < s.activity * 100;
$$;
revoke all on function public.bots_awake() from public, anon, authenticated;

-- ------------------------------------------------------------
-- Leaderboard with bots mixed in as targets. `is_bot` marks them, and only people get a rank.
-- ------------------------------------------------------------
create or replace function public.score_board(p_game text, p_mode text, p_limit int default 100, p_higher_better boolean default false)
returns table (rank bigint, user_id uuid, username text, time_ms int, score int, created_at timestamptz, is_bot boolean)
language sql stable security definer set search_path = public as $$
  with cfg as (
    select b.* from bot_boards b, bot_settings s
    where s.enabled and s.on_leaderboards and b.game_key = p_game
      and b.mode = case when p_mode like 'daily-%' then 'daily' else p_mode end
  ),
  people as (
    select l.rank, l.user_id, l.username, l.time_ms, l.score, l.created_at, false as is_bot
    from score_leaderboard(p_game, p_mode, p_limit, p_higher_better) l
  ),
  -- About a dozen bots play each board; the same ones every time for a given board.
  chosen as (
    select b.*, bot_hash(b.name || p_game || p_mode) as h from bots b where b.enabled and exists (select 1 from cfg)
    order by h limit 12
  ),
  tuned as (
    select c.*, least(1, greatest(c.h / 150000.0, 1 - c.skill + (bot_hash(c.name || p_mode || 'n') - 5000) / 25000.0)) as gap from chosen c
  ),
  robots as (
    select null::bigint, t.id, t.name,
      case when cfg.kind = 'time' then cfg.best + ((cfg.worst - cfg.best) * t.gap)::int + t.h % 1000
           else cfg.best_ms + ((cfg.worst_ms - cfg.best_ms) * t.gap)::int + case when cfg.best_ms = cfg.worst_ms then 0 else t.h % 1000 end end,
      case when cfg.kind = 'time' then null
           -- Number Merge scores are always multiples of 4, Math Sprint's of 5.
           when p_game = 'number-merge' then (cfg.best + (cfg.worst - cfg.best) * t.gap)::int / 4 * 4
           when p_game = 'math-sprint' then (cfg.best + (cfg.worst - cfg.best) * t.gap)::int / 5 * 5
           else (cfg.best + (cfg.worst - cfg.best) * t.gap)::int end,
      now(), true
    from tuned t, cfg
  )
  select * from (select * from people union all select * from robots) x (rank, user_id, username, time_ms, score, created_at, is_bot)
  order by case when p_higher_better then -x.score else x.score end nulls last, x.time_ms, x.is_bot
  limit least(greatest(p_limit, 1), 200);
$$;
grant execute on function public.score_board(text, text, int, boolean) to anon, authenticated;

-- ------------------------------------------------------------
-- Portal numbers: people only, with bots counted separately
-- ------------------------------------------------------------
create or replace function public.portal_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'players', (select count(*) from profiles),
    'online_now', (select count(*) from profiles where last_seen_at > now() - interval '5 minutes'),
    'bots_online', (select case when s.show_online then (select count(*) from bots_awake()) else 0 end from bot_settings s),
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

-- ------------------------------------------------------------
-- History of how many people were online (highest number seen each hour)
-- ------------------------------------------------------------
create table if not exists public.online_history (hour timestamptz primary key, peak int not null);
alter table public.online_history enable row level security;
revoke all on public.online_history from anon, authenticated;
create index if not exists profiles_last_seen_idx on public.profiles (last_seen_at desc);
create index if not exists game_scores_created_idx on public.game_scores (created_at desc);

create or replace function public.touch_presence()
returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles set last_seen_at = now() where id = auth.uid()
    and (last_seen_at is null or last_seen_at < now() - interval '30 seconds');
  if found then
    insert into online_history (hour, peak)
      select date_trunc('hour', now()), count(*) from profiles where last_seen_at > now() - interval '5 minutes'
    on conflict (hour) do update set peak = greatest(online_history.peak, excluded.peak);
  end if;
end;
$$;
grant execute on function public.touch_presence() to authenticated;

-- ------------------------------------------------------------
-- Admin dashboard. Every function checks the caller first.
-- ------------------------------------------------------------
create or replace function public.admin_overview(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d int := least(greatest(p_days, 7), 90);
  today date := (now() at time zone 'utc')::date;
begin
  perform require_admin();
  return jsonb_build_object(
    'people', jsonb_build_object(
      'total', (select count(*) from profiles),
      'online_now', (select count(*) from profiles where last_seen_at > now() - interval '5 minutes'),
      'last_24h', (select count(*) from profiles where last_seen_at > now() - interval '24 hours'),
      'last_7d', (select count(*) from profiles where last_seen_at > now() - interval '7 days'),
      'last_30d', (select count(*) from profiles where last_seen_at > now() - interval '30 days'),
      'new_7d', (select count(*) from profiles where created_at > now() - interval '7 days'),
      'new_prev_7d', (select count(*) from profiles where created_at > now() - interval '14 days' and created_at <= now() - interval '7 days'),
      'hours_7d', (select round(coalesce(sum(seconds), 0) / 3600.0, 1) from play_time where day > today - 7),
      'results_24h', (select count(*) from game_scores where created_at > now() - interval '24 hours')
    ),
    'bots', jsonb_build_object(
      'total', (select count(*) from bots),
      'enabled', (select count(*) from bots where enabled),
      'awake', (select count(*) from bots_awake())
    ),
    'settings', (select to_jsonb(s) - 'id' from bot_settings s),
    'days', (
      select jsonb_agg(jsonb_build_object('day', x.day,
        'active', (select count(distinct p.user_id) from play_time p where p.day = x.day),
        'joined', (select count(*) from profiles pr where (pr.created_at at time zone 'utc')::date = x.day),
        'hours', (select round(coalesce(sum(p.seconds), 0) / 3600.0, 1) from play_time p where p.day = x.day)) order by x.day)
      from (select generate_series(today - d + 1, today, interval '1 day')::date as day) x
    ),
    'online_hours', (
      select jsonb_agg(jsonb_build_object('hour', x.h, 'peak', coalesce(o.peak, 0)) order by x.h)
      from (select generate_series(date_trunc('hour', now()) - interval '23 hours', date_trunc('hour', now()), interval '1 hour') as h) x
      left join online_history o on o.hour = x.h
    ),
    'games', coalesce((
      select jsonb_agg(to_jsonb(y) order by y.hours desc, y.game) from (
        select coalesce(t.game_key, s.game_key) as game, coalesce(t.players, 0) as players, coalesce(t.hours, 0) as hours, coalesce(s.results, 0) as results,
          (select count(*) from bots_awake() b where b.game_key = coalesce(t.game_key, s.game_key)) as bots_now
        from (select game_key, count(distinct user_id) as players, round(sum(seconds) / 3600.0, 1) as hours from play_time where day > today - d group by game_key) t
        full join (select game_key, count(*) as results from game_scores where created_at > now() - make_interval(days => d) group by game_key) s on s.game_key = t.game_key
      ) y), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(r)) from (
        select p.username, s.game_key as game, s.mode, s.time_ms, s.score, s.created_at
        from game_scores s join profiles p on p.id = s.user_id order by s.created_at desc limit 15
      ) r), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_players(p_search text default '', p_online_only boolean default false, p_limit int default 50)
returns table (id uuid, username text, created_at timestamptz, last_seen_at timestamptz, online boolean, hours numeric, results bigint, top_game text, on_hold boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return query
  select p.id, p.username, p.created_at, p.last_seen_at, coalesce(p.last_seen_at > now() - interval '5 minutes', false),
    (select round(coalesce(sum(t.seconds), 0) / 3600.0, 1) from play_time t where t.user_id = p.id),
    (select count(*) from game_scores s where s.user_id = p.id),
    (select t.game_key from play_time t where t.user_id = p.id group by t.game_key order by sum(t.seconds) desc limit 1),
    p.fair_play_hold
  from profiles p
  where (p_search = '' or position(lower(p_search) in lower(coalesce(p.username, ''))) > 0)
    and (not p_online_only or p.last_seen_at > now() - interval '5 minutes')
  order by p.last_seen_at desc nulls last, p.created_at desc
  limit least(greatest(p_limit, 1), 200);
end;
$$;

create or replace function public.admin_bots()
returns table (id uuid, name text, skill real, enabled boolean, awake boolean, game_key text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return query select b.id, b.name, b.skill, b.enabled, a.id is not null, a.game_key
    from bots b left join bots_awake() a on a.id = b.id order by (a.id is null), b.name;
end;
$$;

create or replace function public.admin_bot_settings(p_enabled boolean, p_on_leaderboards boolean, p_show_online boolean, p_activity int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update bot_settings set enabled = p_enabled, on_leaderboards = p_on_leaderboards, show_online = p_show_online, activity = least(greatest(p_activity, 0), 100) where id;
end;
$$;

-- Adds a bot, or changes one when the id is given.
create or replace function public.admin_save_bot(p_id uuid, p_name text, p_skill real, p_enabled boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform require_admin();
  if p_id is null then
    if (select count(*) from bots) >= 500 then raise exception 'You already have 500 bots.'; end if;
    insert into bots (name, skill, enabled) values (trim(p_name), p_skill, p_enabled) returning id into v;
  else
    update bots set name = trim(p_name), skill = p_skill, enabled = p_enabled where id = p_id returning id into v;
  end if;
  return v;
end;
$$;
create or replace function public.admin_delete_bot(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  delete from bots where id = p_id;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_overview(int)', 'admin_players(text, boolean, int)', 'admin_bots()', 'admin_bot_settings(boolean, boolean, boolean, int)', 'admin_save_bot(uuid, text, real, boolean)', 'admin_delete_bot(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
