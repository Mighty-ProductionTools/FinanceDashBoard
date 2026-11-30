-- Run once in a NEW Supabase project dedicated to this dashboard.
-- No accounts, passwords or finance figures are contained in this file.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.dashboard_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true
);
alter table private.dashboard_access enable row level security;
revoke all on private.dashboard_access from public, anon, authenticated;

create function public.can_read_dashboard()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from private.dashboard_access a where a.user_id = auth.uid() and a.enabled); $$;
revoke all on function public.can_read_dashboard() from public, anon;
grant execute on function public.can_read_dashboard() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance', 'finance', false, 1048576, array['application/json']);

create policy "Authorized dashboard readers"
on storage.objects for select to authenticated
using (bucket_id = 'finance' and name = 'dashboard.json' and (select public.can_read_dashboard()));
-- End users have no INSERT, UPDATE, DELETE or public SELECT policy.
commit;

-- After creating a user in Supabase Auth, grant access with their actual UUID:
-- insert into private.dashboard_access(user_id) values ('USER_UUID');
-- To revoke: update private.dashboard_access set enabled = false where user_id = 'USER_UUID';
