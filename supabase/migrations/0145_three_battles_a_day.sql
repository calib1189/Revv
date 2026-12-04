-- Build Battle: three matchups a day instead of one. Run after 0131.
--
-- With one battle a day only two cars got a turn, so a car waited
-- months for its first. Each Sorza day now has up to three battles,
-- numbered by `slot` (0, 1, 2), all running the same hours. A car and an
-- owner are in at most one of a day's battles (lib/battles/match).
--
-- Existing battles become slot 0 of their day; nothing else changes.
-- The app works before this runs too: it just finds one battle a day.

alter table build_battles add column slot smallint not null default 0;
alter table build_battles add constraint build_battles_slot_check check (slot between 0 and 2);

alter table build_battles drop constraint if exists build_battles_battle_date_key;
alter table build_battles add constraint build_battles_battle_date_slot_key unique (battle_date, slot);
