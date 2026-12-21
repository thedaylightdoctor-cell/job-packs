-- DD Site Visits: give each person their access.
-- First add each person in Supabase > Authentication > Users > Add user > Create new user
-- (tick "Auto Confirm User"). Then change the emails below to match, and Run this in the SQL Editor.
-- Run it again any time you add someone or change a role.

insert into public.profiles (id, name, role)
select id, v.name, v.role
from auth.users u
join (values
  ('IAN-EMAIL-HERE',   'Ian',   'admin'),
  ('STEVE-EMAIL-HERE', 'Steve', 'installer'),
  ('KARL-EMAIL-HERE',  'Karl',  'installer')
) as v(email, name, role) on lower(u.email) = lower(v.email)
on conflict (id) do update set name = excluded.name, role = excluded.role;

-- Check: this should list everyone with their role.
select u.email, p.name, p.role from public.profiles p join auth.users u on u.id = p.id order by p.role, p.name;
