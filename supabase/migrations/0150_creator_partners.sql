-- Creator partners: creators SORZA has a revenue-share deal with.
--
-- A partner earns a share of what the people they invited (referrals,
-- 0121) spend in the app, for a set number of months after each person
-- joins. That figure is never stored: lib/creators/earnings.ts works it
-- out at read time from referrals and the purchase tables. What is
-- stored is the deal itself, and a ledger of money that changes hands
-- by hand: extra credits (a merch split, a sponsorship share) and
-- payouts actually sent.

create table creator_partners (
  user_id uuid primary key references profiles (id) on delete cascade,
  -- An extra invite code besides their username, for a link like
  -- sorza.net/download?ref=sixgarage. Lowercase, same shape as a username.
  ref_code text unique check (ref_code is null or ref_code ~ '^[a-z0-9_]{3,24}$'),
  -- Shares in basis points: 1500 = 15%.
  referral_share_bps integer not null default 1500 check (referral_share_bps between 0 and 10000),
  referral_months integer not null default 12 check (referral_months between 1 and 120),
  sponsorship_share_bps integer not null default 2000 check (sponsorship_share_bps between 0 and 10000),
  merch_share_bps integer not null default 5000 check (merch_share_bps between 0 and 10000),
  -- Purchases before the deal started don't count.
  started_at timestamptz not null default now(),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

alter table creator_partners enable row level security;

create policy "creators read their own deal"
  on creator_partners for select
  using (auth.uid() = user_id);

create policy "admins read every creator deal"
  on creator_partners for select
  using (exists (select 1 from profiles where id = auth.uid() and is_admin = true));

create policy "admins add creator deals"
  on creator_partners for insert
  with check (exists (select 1 from profiles where id = auth.uid() and is_admin = true));

create policy "admins change creator deals"
  on creator_partners for update
  using (exists (select 1 from profiles where id = auth.uid() and is_admin = true))
  with check (exists (select 1 from profiles where id = auth.uid() and is_admin = true));

create table creator_ledger (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references creator_partners (user_id) on delete cascade,
  -- credit: earned outside referrals (merch split, sponsorship share).
  -- payout: money sent to the creator.
  kind text not null check (kind in ('credit', 'payout')),
  amount_cents integer not null check (amount_cents > 0),
  note text not null check (char_length(note) between 1 and 300),
  happened_at timestamptz not null default now(),
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index creator_ledger_partner_idx on creator_ledger (partner_id, happened_at desc);

alter table creator_ledger enable row level security;

create policy "creators read their own ledger"
  on creator_ledger for select
  using (auth.uid() = partner_id);

create policy "admins read every creator ledger"
  on creator_ledger for select
  using (exists (select 1 from profiles where id = auth.uid() and is_admin = true));

-- Append-only: a mistake is fixed with another entry, never an edit.
create policy "admins add creator ledger entries"
  on creator_ledger for insert
  with check (
    created_by = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and is_admin = true)
  );

-- Who an invite code belongs to, so an invite link with a creator's code
-- credits them. Only answers the one question: the deal's terms stay
-- private.
create function public.creator_for_ref_code(code text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select user_id from creator_partners where ref_code = lower(trim(code));
$$;

revoke all on function public.creator_for_ref_code(text) from public;
grant execute on function public.creator_for_ref_code(text) to anon, authenticated;
