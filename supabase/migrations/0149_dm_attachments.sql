-- Photos and voice notes in DMs.
--
-- Files live in their own PRIVATE bucket, 'dm-media', never the public
-- 'media' bucket: a DM photo is for the two people in the conversation,
-- so it must not be readable by anyone who learns its URL. The app shows
-- them through short-lived signed URLs made with the viewer's own
-- session, which storage only grants when the policies below let that
-- viewer read the file.
--
-- Path shape: <conversation_id>/<sender_id>/<random>.<ext>. Storage
-- policies key off the first two folders: you can only upload into a
-- conversation you're in, under your own id, and only the conversation's
-- two participants can read. The messages row repeats the same rule in a
-- check, so a message can't point at a file from another conversation or
-- another sender.
--
-- A photo or voice note is sent on its own, like a GIF (0130), so its row
-- has an empty body. The existing messages RLS policies (participants
-- only, blocks, bans, rate limits) already cover these columns.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dm-media',
  'dm-media',
  false,
  10485760, -- 10MB: a phone photo after the app shrinks it, or a minute of voice
  array['image/jpeg', 'image/png', 'image/webp', 'audio/mp4', 'audio/webm', 'audio/mpeg', 'audio/aac']
)
on conflict (id) do nothing;

create policy "dm participants upload their own attachments"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dm-media'
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1 from conversations c
      where c.id::text = (storage.foldername(name))[1]
        and auth.uid() in (c.user_a_id, c.user_b_id)
    )
  );

create policy "dm participants read attachments"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'dm-media'
    and exists (
      select 1 from conversations c
      where c.id::text = (storage.foldername(name))[1]
        and auth.uid() in (c.user_a_id, c.user_b_id)
    )
  );

alter table messages
  add column attachment_kind text,
  add column attachment_path text,
  add column attachment_width int,
  add column attachment_height int,
  add column attachment_duration_ms int;

alter table messages add constraint messages_attachment_shape check (
  (attachment_kind is null and attachment_path is null)
  or (
    attachment_kind = 'image'
    and attachment_path like conversation_id::text || '/' || sender_id::text || '/%'
    and attachment_width between 1 and 10000
    and attachment_height between 1 and 10000
  )
  or (
    attachment_kind = 'audio'
    and attachment_path like conversation_id::text || '/' || sender_id::text || '/%'
    and attachment_duration_ms between 1 and 120000
  )
);

-- One kind of content per message: text, a GIF, or an attachment.
alter table messages drop constraint if exists messages_body_or_gif;
alter table messages add constraint messages_body_or_gif check (
  (gif_id is null and attachment_kind is null and char_length(body) between 1 and 4000)
  or (gif_id is not null and attachment_kind is null and body = '')
  or (attachment_kind is not null and gif_id is null and body = '')
);
