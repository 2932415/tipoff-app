-- run this once in the supabase sql editor

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('coach', 'player')),
  player_number int            -- jersey number
);

create table app_state (
  id int primary key default 1 check (id = 1),
  data jsonb not null          -- all the team data
);

grant usage on schema public to authenticated;
grant select on profiles to authenticated;
grant select, insert, update on app_state to authenticated;

alter table profiles enable row level security;
alter table app_state enable row level security;

create policy "read own profile" on profiles
  for select to authenticated using (id = auth.uid());

create policy "members read data" on app_state
  for select to authenticated
  using (exists (select 1 from profiles where id = auth.uid()));

create policy "coach inserts data" on app_state
  for insert to authenticated
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'coach'));

create policy "coach updates data" on app_state
  for update to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role = 'coach'))
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'coach'));
