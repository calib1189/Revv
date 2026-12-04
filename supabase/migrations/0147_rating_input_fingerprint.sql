-- What the saved rating was judged on (lib/rating/score-hold.ts): a hash
-- of the rated photos and the build summary. A re-rate of an unchanged
-- build that comes back lower keeps the saved score, so a score only
-- drops when the build itself changed.
alter table builds add column ai_rating_input_hash text;

-- Same protection as every other ai_rating_ column (0088): only the
-- service role writes it, so an owner can't fake "nothing changed".
create or replace function public.protect_ai_rating_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated' then
    new.ai_rating_score := old.ai_rating_score;
    new.ai_rating_strengths := old.ai_rating_strengths;
    new.ai_rating_limiting_factors := old.ai_rating_limiting_factors;
    new.ai_rating_subscores := old.ai_rating_subscores;
    new.ai_rating_rated_at := old.ai_rating_rated_at;
    new.ai_rating_pending_score := old.ai_rating_pending_score;
    new.ai_rating_pending_strengths := old.ai_rating_pending_strengths;
    new.ai_rating_pending_limiting_factors := old.ai_rating_pending_limiting_factors;
    new.ai_rating_pending_subscores := old.ai_rating_pending_subscores;
    new.ai_rating_pending_is_mock := old.ai_rating_pending_is_mock;
    new.ai_rating_input_hash := old.ai_rating_input_hash;
  end if;
  return new;
end;
$$;
