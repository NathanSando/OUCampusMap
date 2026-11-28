-- Prototype OU email access. Passwords remain exclusively in Supabase Auth.
begin;

create function public.require_ou_email()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.email is null or new.email !~* '^[^[:space:]@]+@ou\.edu$' then
    raise exception 'An @ou.edu email address is required.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.require_ou_email() from public, anon, authenticated;
create trigger require_ou_email
  before insert or update of email on auth.users
  for each row execute function public.require_ou_email();

-- Read the authoritative Auth record, not user-editable profile metadata.
create function public.is_verified_ou_user()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and email ~* '^[^[:space:]@]+@ou\.edu$'
      and email_confirmed_at is not null
      and not coalesce(is_anonymous, false)
  );
$$;
revoke all on function public.is_verified_ou_user() from public;
grant execute on function public.is_verified_ou_user() to anon, authenticated;

-- Restrictive policies combine with existing ownership/visibility policies using AND.
-- The API's service role bypasses RLS; its auth verifier enforces the same OU checks.
do $$
declare table_name text;
begin
  foreach table_name in array array[
    'buildings', 'accessibility_features', 'dining_locations', 'printers',
    'study_spaces', 'reports', 'report_votes', 'profiles', 'schedule_entries'
  ] loop
    execute format(
      'create policy "Verified OU access" on public.%I as restrictive for all to anon, authenticated '
      || 'using ((select public.is_verified_ou_user())) '
      || 'with check ((select public.is_verified_ou_user()))', table_name);
  end loop;
end;
$$;
commit;
