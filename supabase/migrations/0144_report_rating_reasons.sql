-- Reporting a rating's "why" note (0143). A report's target_id is the
-- peer_ratings row's id; from the queue an admin can clear the note
-- (sets reason to null), which leaves the stars themselves alone.
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'vehicle', 'shop_review', 'daily_submission', 'rating_reason'));

create policy "admins clear any rating note"
  on peer_ratings for update
  using (exists (select 1 from profiles where id = auth.uid() and is_admin = true))
  with check (exists (select 1 from profiles where id = auth.uid() and is_admin = true));
