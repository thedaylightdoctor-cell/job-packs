-- DD Site Visits: database for syncing jobs between devices.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run.
-- Safe to run again: it only adds what is missing and refreshes the rules.

-- 1. People who can use the app, and what they can see.
--    admin     = Ian: every job, prices and quotes.
--    installer = Steve and Karl: only job packs for jobs they are booked on, no prices.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role text not null check (role in ('admin', 'installer'))
);
alter table public.profiles enable row level security;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

drop policy if exists "profiles: own or admin" on public.profiles;
create policy "profiles: own or admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.my_role() = 'admin');

-- Keeps updated_at current on every change, so devices can fetch only what changed.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- 2. Full jobs, with prices. Admin only.
create table if not exists public.jobs (
  id text primary key,
  data jsonb not null,
  updated bigint not null,              -- when the job was last edited, from the app
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.jobs enable row level security;
drop trigger if exists jobs_touch on public.jobs;
create trigger jobs_touch before insert or update on public.jobs
  for each row execute function public.touch_updated_at();

drop policy if exists "jobs: admin" on public.jobs;
create policy "jobs: admin" on public.jobs
  for all to authenticated
  using (public.my_role() = 'admin')
  with check (public.my_role() = 'admin');

-- 3. Job packs: the same job with every price removed, shared with the installers booked on it.
--    The admin app writes pack/status/assigned. Installers write only their notes, photos and
--    "job complete", through installer_update() below.
create table if not exists public.job_packs (
  id text primary key,
  pack jsonb not null,
  status text not null,
  assigned uuid[] not null default '{}',
  updated bigint not null,
  deleted boolean not null default false,
  installer_notes text not null default '',
  installer_photos jsonb not null default '[]',
  installer_updated bigint not null default 0,
  completed_at timestamptz,
  completed_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.job_packs enable row level security;
drop trigger if exists job_packs_touch on public.job_packs;
create trigger job_packs_touch before insert or update on public.job_packs
  for each row execute function public.touch_updated_at();

create or replace function public.can_see_pack(job_id text) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.job_packs p
    where p.id = job_id and not p.deleted
      and auth.uid() = any (p.assigned)
      and p.status in ('booked', 'done')
  )
$$;

drop policy if exists "job_packs: admin" on public.job_packs;
create policy "job_packs: admin" on public.job_packs
  for all to authenticated
  using (public.my_role() = 'admin')
  with check (public.my_role() = 'admin');

drop policy if exists "job_packs: assigned installer reads" on public.job_packs;
create policy "job_packs: assigned installer reads" on public.job_packs
  for select to authenticated
  using (public.can_see_pack(id));

create or replace function public.installer_update(
  p_id text, p_notes text, p_photos jsonb, p_complete boolean, p_updated bigint
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.can_see_pack(p_id) then
    raise exception 'This job pack is not shared with you.';
  end if;
  update public.job_packs set
    installer_notes = coalesce(p_notes, ''),
    installer_photos = coalesce(p_photos, '[]'::jsonb),
    installer_updated = p_updated,
    completed_at = case when p_complete then coalesce(completed_at, now()) else null end,
    completed_by = case when p_complete then coalesce(completed_by, auth.uid()) else null end
  where id = p_id;
end $$;
revoke all on function public.installer_update(text, text, jsonb, boolean, bigint) from public, anon;
grant execute on function public.installer_update(text, text, jsonb, boolean, bigint) to authenticated;

-- Table access for signed-in users. The row rules above still decide which rows each person
-- can see or change. Nobody who is signed out can reach any of these tables.
revoke all on public.profiles, public.jobs, public.job_packs from anon;
grant select on public.profiles to authenticated;
grant select, insert, update on public.jobs, public.job_packs to authenticated;

-- 4. Photos, in a private storage bucket. Files are stored as <job id>/<photo id>.jpg.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "photos: admin" on storage.objects;
create policy "photos: admin" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and public.my_role() = 'admin')
  with check (bucket_id = 'photos' and public.my_role() = 'admin');

drop policy if exists "photos: installer reads" on storage.objects;
create policy "photos: installer reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and public.can_see_pack((storage.foldername(name))[1]));

drop policy if exists "photos: installer adds" on storage.objects;
create policy "photos: installer adds" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and public.can_see_pack((storage.foldername(name))[1]));
