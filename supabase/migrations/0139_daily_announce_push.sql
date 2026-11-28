-- A custom Sorza Daily's announcement push (lib/daily/announce.ts): one
-- per person per challenge day, logged in daily_push_log like every other
-- Daily push so the hourly job can never send it twice. Adds "announce"
-- to the log's allowed kinds (last set in 0131).

alter table daily_push_log drop constraint if exists daily_push_log_kind_check;
alter table daily_push_log add constraint daily_push_log_kind_check
  check (kind in ('morning', 'evening', 'vote', 'rank', 'add_car', 'rate_car', 'drop', 'battle', 'announce'));
