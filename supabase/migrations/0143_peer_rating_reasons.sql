-- An optional "why" on a star rating: after rating someone's build, the
-- rater can say in a line why they gave it what they did. It shows on
-- the car's page under the community rating, publicly, like a comment.
-- Optional: null means they just gave stars.
--
-- Existing policies already cover it: anyone reads ratings, a rater
-- updates only their own row. Saving a reason only sets this column, so
-- it never touches updated_at (which the score bonus fades from, 0140).
alter table peer_ratings add column if not exists reason text
  check (reason is null or char_length(reason) between 1 and 280);
