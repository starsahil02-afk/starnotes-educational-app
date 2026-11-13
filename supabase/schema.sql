-- ============================================================
--  STARNOTES · STARSAHIL — database schema
--  Run this once in Supabase → SQL Editor → New query → Run.
--  Safe to re-run: every statement is idempotent.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. PROFILES  (one row per verified phone number)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  phone       text,
  full_name   text,
  college     text,
  branch      text,
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now()
);

-- create the profile automatically for every new auth user
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, phone, full_name)
  values (new.id, new.phone, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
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

-- a user can never promote themselves by editing their own row
create or replace function public.protect_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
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
  update public.profiles set role = p_role where id = p_user;
end;
$$;

alter table public.profiles enable row level security;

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
-- 8. MAKE YOURSELF THE ADMINISTRATOR
--    Sign in once with your phone number in the app, then run:
--      update public.profiles set role = 'admin' where phone = '+919876543210';
--    Nobody can do this from the browser.
-- ------------------------------------------------------------
