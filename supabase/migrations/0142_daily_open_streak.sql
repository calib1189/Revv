-- The streak now counts opening the app. Opening SORZA (the Garage Pulse
-- checking you in) records an 'opened' row for the Sorza day, which keeps
-- the streak going, and every streak day now earns a garage to open
-- (streak_chests, 0132). There's no longer a 7-day track.
--
-- Until this runs, opening the app records nothing. The Daily and the
-- Build Battle still keep a streak, and still earn the day's garage.
alter table daily_activity drop constraint if exists daily_activity_kind_check;
alter table daily_activity add constraint daily_activity_kind_check
  check (kind in ('entered', 'voted', 'rated_rides', 'placed', 'opened'));
