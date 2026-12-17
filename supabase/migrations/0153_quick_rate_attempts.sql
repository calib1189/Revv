-- The no-sign-up "Rate my car" page (/rate): one row per rating attempt,
-- so a visitor gets a few free ratings a day and the whole page has a
-- daily ceiling on what it can spend on the AI. The address is stored
-- only as a keyed hash.
create table quick_rate_attempts (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);

alter table quick_rate_attempts enable row level security;
-- No policies: only the server (service role) reads or writes this table.

create index quick_rate_attempts_ip_hash_created_at_idx on quick_rate_attempts (ip_hash, created_at);
create index quick_rate_attempts_created_at_idx on quick_rate_attempts (created_at);
