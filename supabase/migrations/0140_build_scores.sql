-- The SORZA score grows with the community. Run after 0139.
--
-- A car's score is its AI rating plus a bonus it earns from battle wins
-- and other people's star ratings. Nothing new is stored: build_scores
-- works the bonus out from peer_ratings and build_battles every time
-- it's read, the same "aggregates computed, never stored" rule as every
-- other number here. The rules mirror src/lib/rating/score-bonus.ts:
--
--   points  = each rating (5 stars 1, 4 stars 0.6, 3 stars 0.25,
--             1-2 stars 0; ratings only ever add) + 3 per battle win,
--             every event fading by half each 30 days
--   bonus   = 2 * ln(1 + points / 2), to two places (no cap of its own)
--   score   = least(100, ai score + bonus)
--
-- p_at asks for the board as it stood at some moment (the leaderboard's
-- "moved up 2 today" compares now with 24 hours ago). Ratings from banned
-- accounts don't count. A tied battle has no winner.
--
-- Security definer because a battle's winner comes from its votes, which
-- are private row by row; only finished battles count, the same totals
-- build_battle_counts already makes public. Everything else it returns
-- (active builds, their scores, public ratings) is already readable.
--
-- Until this runs the app falls back to plain AI scores.
--
-- Also: the weekly "your score is slipping" push (the bonus fades when a
-- car's owner goes quiet) is logged in daily_push_log as 'slipping'.

create or replace function public.build_scores(p_at timestamptz default now())
returns table (
  build_id uuid,
  vehicle_id uuid,
  ai_score numeric,
  points numeric,
  bonus numeric,
  score numeric
)
language sql
stable
security definer
set search_path = public
as $$
  with rating_points as (
    select r.vehicle_id,
           sum(
             (case r.stars when 5 then 1.0 when 4 then 0.6 when 3 then 0.25 else 0 end)
             * power(0.5, greatest(0, extract(epoch from (p_at - r.updated_at))) / 86400.0 / 30)
           ) as pts
    from peer_ratings r
    join profiles p on p.id = r.rater_id
    where r.updated_at <= p_at and not p.is_banned
    group by r.vehicle_id
  ),
  battle_results as (
    select b.ends_at,
           case
             when c.va > c.vb then b.vehicle_a_id
             when c.vb > c.va then b.vehicle_b_id
           end as winner_id
    from build_battles b
    cross join lateral (
      select count(*) filter (where v.vehicle_id = b.vehicle_a_id) as va,
             count(*) filter (where v.vehicle_id = b.vehicle_b_id) as vb
      from build_battle_votes v
      where v.battle_id = b.id
    ) c
    where b.ends_at <= p_at
  ),
  battle_points as (
    select winner_id as vehicle_id,
           sum(3 * power(0.5, greatest(0, extract(epoch from (p_at - ends_at))) / 86400.0 / 30)) as pts
    from battle_results
    where winner_id is not null
    group by winner_id
  )
  select bu.id as build_id,
         bu.vehicle_id,
         bu.ai_rating_score as ai_score,
         round(t.pts::numeric, 4) as points,
         k.bonus,
         least(100, round(bu.ai_rating_score + k.bonus, 2)) as score
  from builds bu
  left join rating_points rp on rp.vehicle_id = bu.vehicle_id
  left join battle_points bp on bp.vehicle_id = bu.vehicle_id
  cross join lateral (select coalesce(rp.pts, 0) + coalesce(bp.pts, 0) as pts) t
  cross join lateral (select round((2 * ln(1 + t.pts / 2))::numeric, 2) as bonus) k
  where bu.status = 'active' and bu.ai_rating_score is not null
$$;

revoke all on function public.build_scores(timestamptz) from public;
grant execute on function public.build_scores(timestamptz) to anon, authenticated, service_role;

alter table daily_push_log drop constraint if exists daily_push_log_kind_check;
alter table daily_push_log add constraint daily_push_log_kind_check
  check (kind in ('morning', 'evening', 'vote', 'rank', 'add_car', 'rate_car', 'drop', 'battle', 'announce', 'slipping'));
