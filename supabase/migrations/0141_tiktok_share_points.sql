-- TikTok share bonus: the first time an owner shares a car's SORZA score
-- to TikTok ("Post to TikTok" under the score), they get 250 points. Once
-- per car: source_id is the vehicle's id, and the ledger's own
-- unique(user_id, source_type, source_id) keeps a second share (or a
-- re-rate's share) from paying again. Written only by the server
-- (service role), like every points_ledger write since 0081.
--
-- Until this runs, the button still shares; claiming the points just
-- says they aren't switched on yet.
alter table points_ledger drop constraint if exists points_ledger_source_type_check;
alter table points_ledger add constraint points_ledger_source_type_check
  check (source_type in ('achievement', 'challenge', 'purchase', 'admin_grant', 'daily', 'points_pack', 'points_refund', 'instant_rerate', 'referral', 'battle_priority', 'streak_repair', 'tiktok_share'));
