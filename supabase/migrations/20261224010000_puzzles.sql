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
