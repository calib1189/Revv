-- Share SORZA bonus: post about SORZA on any social account, send a
-- screenshot (and the link, if there is one), and an admin who checks it
-- grants the points. Run after 0085 (is_admin policies) and 0081 (ledger).
--
-- A proof is only a request. The points are an admin grant in
-- points_ledger under the offer's id, so the ledger's own
-- unique(user_id, source_type, source_id) pays each person once however
-- many proofs they send. One proof waits at a time per person; after a
-- rejection they can send another.

create table if not exists share_proofs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  media_id uuid not null references media(id) on delete cascade,
  link text check (link is null or char_length(link) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists share_proofs_status_created_idx on share_proofs (status, created_at);
create index if not exists share_proofs_user_idx on share_proofs (user_id, created_at desc);
create unique index if not exists share_proofs_one_pending_idx on share_proofs (user_id) where status = 'pending';

alter table share_proofs enable row level security;

-- People see and send their own; only a new, pending proof with their own
-- picture. Reviewing is admin-only.
create policy "people read their own share proofs"
  on share_proofs for select
  using (user_id = auth.uid());

create policy "people send their own share proofs"
  on share_proofs for insert
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (select 1 from media where media.id = media_id and media.owner_id = auth.uid())
  );

create policy "admins read every share proof"
  on share_proofs for select
  using (exists (select 1 from profiles where id = auth.uid() and is_admin = true));

create policy "admins review share proofs"
  on share_proofs for update
  using (exists (select 1 from profiles where id = auth.uid() and is_admin = true))
  with check (exists (select 1 from profiles where id = auth.uid() and is_admin = true));
