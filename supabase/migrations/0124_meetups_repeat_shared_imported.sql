-- Three ways meets now reach Discover besides a host posting a one-off:
--
-- 1. Repeating meets. A host posts once and picks weekly, every other
--    week, or monthly (the same numbered weekday, like "first Saturday").
--    starts_at always holds the meet's current date: a daily job
--    (/api/cron/meetups) moves it on to the next date once one is over,
--    and clears the "going" list for the new date. Dates are worked out
--    on the meet's local wall clock, so `timezone` (the IANA zone it was
--    posted from) keeps 9am at 9am across daylight saving changes.
--
-- 2. Shared meets. A member who saw a meet on Instagram or Facebook adds
--    it with a link to the original post. It goes through the same free
--    listing review as any meet, and shows as "Shared by @member", never
--    as theirs to host. Shared meets are free listings only.
--
-- 3. Imported car shows. The same daily job lists upcoming car shows from
--    Ticketmaster, with their real venue, time and ticket link.
--    external_source/external_id identify the event so a re-import
--    updates it rather than listing it twice. Only the service role sets
--    these: a member can't label their own meet as imported.

alter table meetups
  add column repeat text check (repeat in ('weekly', 'biweekly', 'monthly')),
  add column timezone text check (timezone is null or char_length(timezone) between 1 and 64),
  add column source_url text check (source_url is null or (source_url ~ '^https://' and char_length(source_url) <= 500)),
  add column shared_by_member boolean not null default false,
  add column external_source text check (external_source in ('ticketmaster')),
  add column external_id text check (external_id is null or char_length(external_id) <= 100);

alter table meetups
  add constraint meetups_repeat_needs_timezone check (repeat is null or timezone is not null),
  add constraint meetups_shared_needs_source check (not shared_by_member or source_url is not null),
  add constraint meetups_shared_is_free check (not shared_by_member or tier = 'free'),
  add constraint meetups_external_pair check ((external_source is null) = (external_id is null));

create unique index meetups_external_idx on meetups (external_source, external_id)
  where external_source is not null;

-- For the daily job: repeating meets whose date has passed.
create index meetups_repeating_idx on meetups (starts_at) where repeat is not null;

-- Restrictive, so it applies on top of both existing insert policies
-- (0043's paid draft and 0090's free listing) without restating them.
create policy "members never create imported meets"
  on meetups as restrictive for insert
  with check (external_source is null and external_id is null);
