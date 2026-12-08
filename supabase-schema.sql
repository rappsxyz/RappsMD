-- RAPPSMD COMMUNITY DATABASE
-- Run this entire script in Supabase Dashboard > SQL Editor.
-- Security model: Supabase Auth + Row Level Security. Never expose service_role keys.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 24),
  avatar_url text,
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  description text not null default '',
  visibility text not null default 'public' check (visibility in ('public','private')),
  invite_code text unique,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id,user_id)
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1500),
  created_at timestamptz not null default now()
);

create table if not exists public.watch_states (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  video_id text not null default '',
  current_time double precision not null default 0 check (current_time >= 0),
  is_playing boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists messages_room_created_idx on public.messages(room_id,created_at desc);
create index if not exists room_members_user_idx on public.room_members(user_id);

-- New auth users automatically receive a profile.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  desired_username text;
begin
  desired_username := coalesce(
    nullif(new.raw_user_meta_data->>'username',''),
    split_part(new.email,'@',1),
    'member'
  );
  desired_username := regexp_replace(lower(desired_username),'[^a-z0-9_]','','g');
  if char_length(desired_username) < 3 then
    desired_username := 'user' || substr(replace(new.id::text,'-',''),1,8);
  end if;
  if exists(select 1 from public.profiles where username=left(desired_username,24)) then
    desired_username := left(desired_username,15) || '_' || substr(replace(new.id::text,'-',''),1,8);
  end if;
  insert into public.profiles(id,username)
  values(new.id, left(desired_username,24))
  on conflict (id) do nothing;

  -- Bootstrap the shared public room on the first registration.
  if not exists(select 1 from public.rooms where name='general' and visibility='public') then
    insert into public.rooms(name,description,visibility,owner_id)
    values('general','Obrolan umum komunitas RappsMD.','public',new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_rappsmd on auth.users;
create trigger on_auth_user_created_rappsmd
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Add a default public room once.
insert into public.rooms(name,description,visibility,owner_id)
select 'general','Obrolan umum komunitas RappsMD.','public',p.id
from public.profiles p
where not exists (select 1 from public.rooms where name='general' and visibility='public')
order by p.created_at
limit 1;

-- Create owner membership automatically for new rooms.
create or replace function public.add_room_owner()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.room_members(room_id,user_id) values(new.id,new.owner_id)
  on conflict do nothing;
  insert into public.watch_states(room_id) values(new.id) on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists on_room_created_rappsmd on public.rooms;
create trigger on_room_created_rappsmd after insert on public.rooms
for each row execute procedure public.add_room_owner();

-- Backfill owner membership and watch-state rows for rooms created before this trigger.
insert into public.room_members(room_id,user_id)
select id,owner_id from public.rooms
on conflict do nothing;
insert into public.watch_states(room_id)
select id from public.rooms
on conflict do nothing;

-- Join a public room or a private room using its invite code.
create or replace function public.join_room_by_code(code text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare target_room uuid;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  select id into target_room from public.rooms
  where invite_code = code and visibility = 'private';
  if target_room is null then raise exception 'Invite code not found'; end if;
  insert into public.room_members(room_id,user_id) values(target_room,auth.uid())
  on conflict do nothing;
  return target_room;
end;
$$;

create or replace function public.join_public_room(target_room uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if not exists(select 1 from public.rooms where id=target_room and visibility='public') then
    raise exception 'Public room not found';
  end if;
  insert into public.room_members(room_id,user_id) values(target_room,auth.uid())
  on conflict do nothing;
end;
$$;

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.watch_states enable row level security;

-- Profiles are visible to authenticated community members. Users edit only themselves.
drop policy if exists "profiles read authenticated" on public.profiles;
create policy "profiles read authenticated" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role='member');

-- Public rooms can be discovered. Private rooms are visible only to their members.
drop policy if exists "rooms read public or member" on public.rooms;
create policy "rooms read public or member" on public.rooms for select to authenticated
using (visibility='public' or exists(select 1 from public.room_members rm where rm.room_id=id and rm.user_id=auth.uid()));
drop policy if exists "rooms create own" on public.rooms;
create policy "rooms create own" on public.rooms for insert to authenticated
with check (owner_id=auth.uid());
drop policy if exists "rooms owner update" on public.rooms;
create policy "rooms owner update" on public.rooms for update to authenticated
using (owner_id=auth.uid()) with check (owner_id=auth.uid());

drop policy if exists "members read room" on public.room_members;
create policy "members read own membership" on public.room_members for select to authenticated
using (user_id=auth.uid());
-- Membership insertion is performed through the two SECURITY DEFINER join functions or room-owner trigger.

drop policy if exists "messages read room members" on public.messages;
create policy "messages read room members" on public.messages for select to authenticated
using (exists(select 1 from public.room_members rm where rm.room_id=messages.room_id and rm.user_id=auth.uid()));
drop policy if exists "messages insert as self member" on public.messages;
create policy "messages insert as self member" on public.messages for insert to authenticated
with check (user_id=auth.uid() and exists(select 1 from public.room_members rm where rm.room_id=messages.room_id and rm.user_id=auth.uid()));

drop policy if exists "watch state read members" on public.watch_states;
create policy "watch state read members" on public.watch_states for select to authenticated
using (exists(select 1 from public.room_members rm where rm.room_id=watch_states.room_id and rm.user_id=auth.uid()));
drop policy if exists "watch state update host" on public.watch_states;
create policy "watch state update host" on public.watch_states for update to authenticated
using (exists(select 1 from public.rooms r where r.id=watch_states.room_id and r.owner_id=auth.uid()))
with check (exists(select 1 from public.rooms r where r.id=watch_states.room_id and r.owner_id=auth.uid()));
drop policy if exists "watch state insert host" on public.watch_states;
create policy "watch state insert host" on public.watch_states for insert to authenticated
with check (exists(select 1 from public.rooms r where r.id=watch_states.room_id and r.owner_id=auth.uid()));

-- Realtime: add tables only when they are not already in the publication.
do $
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='watch_states') then
    alter publication supabase_realtime add table public.watch_states;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='room_members') then
    alter publication supabase_realtime add table public.room_members;
  end if;
end $;
