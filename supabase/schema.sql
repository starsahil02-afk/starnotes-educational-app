-- ============================================================
--  STARNOTES · STARSAHIL — database schema
--  Run this once in Supabase → SQL Editor → New query → Run.
--  Safe to re-run: every statement is idempotent.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. PROFILES  (one row per account; email/password sign-in)
--    phone is optional and NULL for email accounts.
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  phone       text,
  full_name   text,
  college     text,
  branch      text,
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now()
);

-- upgrade path for databases created by the older phone-OTP schema
alter table public.profiles add column if not exists email text;
alter table public.profiles alter column phone drop not null;

update public.profiles p
   set email = u.email
  from auth.users u
 where u.id = p.id and p.email is null and u.email is not null;

-- create the profile automatically for every new auth user.
-- The role is NEVER read from user-supplied metadata: every new account is a student.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, phone, full_name, role)
  values (
    new.id,
    new.email,
    nullif(new.phone, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. ROLE SECURITY
--    is_admin() is the single source of truth for permissions.
--    It is SECURITY DEFINER so policies can call it safely.
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- A signed-in user can never change a role through the API.
-- auth.uid() is NULL only for trusted server-side connections (the Supabase
-- SQL Editor / service_role), which is how the owner is promoted the first time.
-- Browser requests always carry a user JWT, so they are always checked.
create or replace function public.protect_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_role();

-- admin-only role change, callable from the admin panel
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorised';
  end if;
  if p_role not in ('student', 'admin') then
    raise exception 'Invalid role';
  end if;
  if p_role = 'student'
     and (select role from public.profiles where id = p_user) = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'Cannot remove the last administrator';
  end if;
  update public.profiles set role = p_role where id = p_user;
end;
$$;

revoke all on function public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text) to authenticated;

alter table public.profiles enable row level security;

-- Column-level privileges: even before RLS and the trigger run, the API roles
-- simply have no permission to write role, email or phone.
revoke all on public.profiles from anon;
revoke update on public.profiles from authenticated;
grant update (full_name, college, branch) on public.profiles to authenticated;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and role = 'student');

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ------------------------------------------------------------
-- 3. CONTENT: subjects → units → chapters → notes
-- ------------------------------------------------------------
create table if not exists public.subjects (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text,
  syllabus      text,
  icon          text default 'book',
  cover_url     text,
  is_extra      boolean not null default false,
  is_published  boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists public.units (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  unit_number integer not null default 1,
  title       text not null,
  created_at  timestamptz not null default now(),
  unique (subject_id, unit_number)
);

create table if not exists public.chapters (
  id             uuid primary key default gen_random_uuid(),
  subject_id     uuid not null references public.subjects (id) on delete cascade,
  unit_id        uuid not null references public.units (id) on delete cascade,
  chapter_number integer not null default 1,
  title          text not null,
  description    text,
  topics         text[] not null default '{}',
  topics_text    text not null default '',
  is_published   boolean not null default true,
  created_at     timestamptz not null default now()
);

-- keep topics_text in sync so search can use a single ilike
create or replace function public.sync_topics_text()
returns trigger
language plpgsql
as $$
begin
  new.topics_text := array_to_string(coalesce(new.topics, '{}'::text[]), ' ');
  return new;
end;
$$;

drop trigger if exists chapters_topics_text on public.chapters;
create trigger chapters_topics_text
  before insert or update on public.chapters
  for each row execute function public.sync_topics_text();

create table if not exists public.notes (
  id             uuid primary key default gen_random_uuid(),
  chapter_id     uuid not null references public.chapters (id) on delete cascade,
  title          text not null,
  storage_path   text not null,
  page_count     integer,
  file_size      bigint,
  download_count integer not null default 0,
  is_published   boolean not null default true,
  uploaded_at    timestamptz not null default now()
);

create index if not exists chapters_subject_idx on public.chapters (subject_id);
create index if not exists chapters_unit_idx on public.chapters (unit_id);
create index if not exists notes_chapter_idx on public.notes (chapter_id);
create index if not exists notes_uploaded_idx on public.notes (uploaded_at desc);
create index if not exists notes_popular_idx on public.notes (download_count desc);

-- ------------------------------------------------------------
-- 4. STUDENT ACTIVITY
-- ------------------------------------------------------------
create table if not exists public.bookmarks (
  user_id    uuid not null references auth.users (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

create table if not exists public.downloads (
  id         bigserial primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  note_id    uuid not null references public.notes (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.reading_progress (
  user_id    uuid not null references auth.users (id) on delete cascade,
  note_id    uuid not null references public.notes (id) on delete cascade,
  page       integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, note_id)
);

create table if not exists public.chapter_views (
  user_id    uuid not null references auth.users (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  viewed_at  timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

-- ------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ------------------------------------------------------------
alter table public.subjects        enable row level security;
alter table public.units           enable row level security;
alter table public.chapters        enable row level security;
alter table public.notes           enable row level security;
alter table public.bookmarks       enable row level security;
alter table public.downloads       enable row level security;
alter table public.reading_progress enable row level security;
alter table public.chapter_views   enable row level security;

-- subjects
drop policy if exists "subjects read" on public.subjects;
create policy "subjects read" on public.subjects
  for select to authenticated
  using (is_published or public.is_admin());

drop policy if exists "subjects admin write" on public.subjects;
create policy "subjects admin write" on public.subjects
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- units
drop policy if exists "units read" on public.units;
create policy "units read" on public.units
  for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.subjects s where s.id = subject_id and s.is_published
    )
  );

drop policy if exists "units admin write" on public.units;
create policy "units admin write" on public.units
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- chapters
drop policy if exists "chapters read" on public.chapters;
create policy "chapters read" on public.chapters
  for select to authenticated
  using (
    public.is_admin() or (
      is_published and exists (
        select 1 from public.subjects s where s.id = subject_id and s.is_published
      )
    )
  );

drop policy if exists "chapters admin write" on public.chapters;
create policy "chapters admin write" on public.chapters
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- notes
drop policy if exists "notes read" on public.notes;
create policy "notes read" on public.notes
  for select to authenticated
  using (
    public.is_admin() or (
      is_published and exists (
        select 1 from public.chapters c
        where c.id = chapter_id and c.is_published
      )
    )
  );

drop policy if exists "notes admin write" on public.notes;
create policy "notes admin write" on public.notes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- bookmarks: own rows only
drop policy if exists "bookmarks own" on public.bookmarks;
create policy "bookmarks own" on public.bookmarks
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- downloads: insert + read own
drop policy if exists "downloads own read" on public.downloads;
create policy "downloads own read" on public.downloads
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "downloads own insert" on public.downloads;
create policy "downloads own insert" on public.downloads
  for insert to authenticated with check (user_id = auth.uid());

-- reading progress
drop policy if exists "progress own" on public.reading_progress;
create policy "progress own" on public.reading_progress
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- recently viewed
drop policy if exists "views own" on public.chapter_views;
create policy "views own" on public.chapter_views
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ------------------------------------------------------------
-- 6. RPCs
-- ------------------------------------------------------------
create or replace function public.increment_note_download(p_note uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  update public.notes set download_count = download_count + 1 where id = p_note;
end;
$$;

create or replace function public.subject_stats()
returns table (subject_id uuid, chapter_count bigint, unit_count bigint, note_count bigint)
language sql
stable
as $$
  select s.id,
         (select count(*) from public.chapters c where c.subject_id = s.id and c.is_published),
         (select count(*) from public.units u where u.subject_id = s.id),
         (select count(*) from public.notes n
            join public.chapters c2 on c2.id = n.chapter_id
           where c2.subject_id = s.id and n.is_published)
  from public.subjects s
  where s.is_published;
$$;

-- ------------------------------------------------------------
-- 7. STORAGE BUCKETS
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('notes', 'notes', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('covers', 'covers', true)
on conflict (id) do nothing;

-- PDFs: any signed-in student may read (served via short-lived signed URLs),
-- only an administrator may upload, replace or delete.
drop policy if exists "notes files read" on storage.objects;
create policy "notes files read" on storage.objects
  for select to authenticated
  using (bucket_id = 'notes');

drop policy if exists "notes files admin insert" on storage.objects;
create policy "notes files admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'notes' and public.is_admin());

drop policy if exists "notes files admin update" on storage.objects;
create policy "notes files admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'notes' and public.is_admin());

drop policy if exists "notes files admin delete" on storage.objects;
create policy "notes files admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'notes' and public.is_admin());

-- cover images: public read, admin write
drop policy if exists "covers read" on storage.objects;
create policy "covers read" on storage.objects
  for select using (bucket_id = 'covers');

drop policy if exists "covers admin write" on storage.objects;
create policy "covers admin write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'covers' and public.is_admin());

drop policy if exists "covers admin delete" on storage.objects;
create policy "covers admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'covers' and public.is_admin());

-- ------------------------------------------------------------
-- 8. REGISTRATION GATE  (single-owner app)
--    Public sign-up is OPEN by default so you can create your owner account.
--    After that, close it in the database (enforced even if someone calls the
--    Supabase API directly, bypassing the app):
--        select public.set_registration_open(false);
--    Re-open it any time with  select public.set_registration_open(true);
--    set_registration_open can only be run from the SQL Editor / service role.
-- ------------------------------------------------------------
create table if not exists public.app_settings (
  key   text primary key,
  value jsonb not null
);

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
-- no policies on purpose: the table is invisible to the API

insert into public.app_settings (key, value)
values ('registration_open', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.registration_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select (value)::text = 'true' from public.app_settings where key = 'registration_open'),
    true
  );
$$;

revoke all on function public.registration_open() from public;
grant execute on function public.registration_open() to anon, authenticated;

create or replace function public.set_registration_open(p_open boolean)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.app_settings (key, value)
  values ('registration_open', to_jsonb(p_open))
  on conflict (key) do update set value = excluded.value;
$$;

revoke all on function public.set_registration_open(boolean) from public, anon, authenticated;

create or replace function public.enforce_registration_gate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.registration_open() then
    raise exception 'Registration is closed';
  end if;
  return new;
end;
$$;

drop trigger if exists before_auth_user_created on auth.users;
create trigger before_auth_user_created
  before insert on auth.users
  for each row execute function public.enforce_registration_gate();

-- ------------------------------------------------------------
-- 9. MAKE YOURSELF THE ADMINISTRATOR  (do this once)
--    1. Create your account in the app with your email + password.
--    2. In the SQL Editor run (replace the email):
--         update public.profiles set role = 'admin' where email = 'you@example.com';
--    3. Close registration:  select public.set_registration_open(false);
--    Nobody can do step 2 from the browser: roles cannot be written by the API.
-- ------------------------------------------------------------
