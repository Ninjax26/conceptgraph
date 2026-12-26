-- Run once in the Supabase SQL editor of the project used for sign-in.
--
-- Lets a signed-in person delete their own sign-in record (name, email, Google
-- link). It takes no arguments, so nobody can name another account, and the API
-- never needs a Supabase secret key.
--
-- Accounts younger than 24 hours are kept and the function returns false:
-- otherwise deleting and signing in again would reset the daily limits.
create or replace function public.delete_own_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  delete from auth.users
  where id = auth.uid() and created_at < now() - interval '24 hours';
  return found;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
