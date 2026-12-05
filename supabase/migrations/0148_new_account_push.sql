-- Push the admins the moment someone creates an account.
--
-- Every sign-up (email, Google, Apple) creates a profiles row through
-- handle_new_user (0001). This trigger asks the app to send the push,
-- through pg_net, with the CRON_SECRET already stored in the vault for
-- the hourly scheduler (0107). Run 0107's one-time setup first.
--
-- pg_net only sends the request after the sign-up commits, and never
-- waits on it, so a slow or failing push can't slow down or block
-- anyone creating an account.

create extension if not exists pg_net;

create or replace function public.notify_new_account()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  begin
    perform net.http_post(
      url := 'https://sorza.net/api/admin/new-account-push',
      body := jsonb_build_object('user_id', new.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization',
        'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'sorza_cron_secret')
      ),
      timeout_milliseconds := 10000
    );
  exception when others then
    -- Never let the push stop an account being created.
    raise warning 'new account push not queued: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function public.notify_new_account() from public, anon, authenticated;

drop trigger if exists on_profile_created_notify on public.profiles;
create trigger on_profile_created_notify
  after insert on public.profiles
  for each row execute function public.notify_new_account();
