-- A car's battle video: the clip Build Battles plays in place of its
-- photo. Null means "use the car's latest video post, if it has one";
-- pointing at the car's cover photo means "just the photo". The owner
-- sets it from the Build Battles card on their car's page; the server
-- action checks the media is theirs (a video posted with this car, or
-- the cover photo). The vehicles table's existing RLS (anyone reads,
-- only the owner updates) covers the new column.
alter table public.vehicles
  add column if not exists battle_media_id uuid references public.media(id) on delete set null;
