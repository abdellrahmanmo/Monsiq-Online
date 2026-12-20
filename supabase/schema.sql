-- Monsiq — Supabase schema
-- Run this once in your project's SQL editor (Supabase dashboard -> SQL editor -> New query).
-- Safe to re-run: every statement either creates-if-missing or replaces.

-- IMPORTANT: Row Level Security policies alone are NOT enough — Postgres
-- also requires the base GRANT privileges on a table for a role before RLS
-- even gets a chance to filter rows. Without these, every request fails
-- with "permission denied for table ..." even though the RLS policies
-- below are completely correct. (This bit most Supabase projects by
-- default, so it's included explicitly here rather than assumed.)
grant usage on schema public to authenticated, anon;
grant usage, select on all sequences in schema public to authenticated;

-- ───────────────────────── profiles ─────────────────────────
-- One row per signed-up teacher. Created automatically on signup by the
-- trigger below — the app never has to write to this table directly.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select, update on public.profiles to authenticated;

drop policy if exists "profiles are readable by their owner" on public.profiles;
create policy "profiles are readable by their owner"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles are editable by their owner" on public.profiles;
create policy "profiles are editable by their owner"
  on public.profiles for update
  using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

-- This only needs to run as the auth.users insert trigger (as postgres).
-- It's SECURITY DEFINER, so without this it would also be directly
-- callable over the API by anyone via /rest/v1/rpc/handle_new_user —
-- needless exposure of a privileged function.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ───────────────────────── projects ─────────────────────────
-- A teacher's own worksheet/exam project. snap holds the same JSON shape the
-- original app already saved into IndexedDB (selected pages, questions,
-- preset, editor scene, …), so porting the rest of the editor later does not
-- require a new data model.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  name text not null default 'مشروع',
  snap jsonb not null default '{}'::jsonb,
  pdf_path text, -- path inside the "project-files" storage bucket, if a PDF was uploaded
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_idx on public.projects(owner);

alter table public.projects enable row level security;
grant select, insert, update, delete on public.projects to authenticated;

drop policy if exists "projects are managed by their owner" on public.projects;
create policy "projects are managed by their owner"
  on public.projects for all
  using (auth.uid() = owner)
  with check (auth.uid() = owner);

create or replace function public.touch_updated_at()
returns trigger language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
  before update on public.projects
  for each row execute procedure public.touch_updated_at();

-- ───────────────────────── question bank ─────────────────────────
-- Shared across every signed-in teacher, as asked for: any teacher can add a
-- question, every teacher can read and reuse the whole bank. Each row keeps
-- who added it (added_by) purely for attribution/moderation later — it does
-- not restrict who can read it.
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  added_by uuid references auth.users(id) on delete set null,
  subject text,
  lesson text,
  difficulty text check (difficulty in ('easy', 'medium', 'hard')) default 'medium',
  text text not null,
  image_path text, -- optional path inside "project-files" if the question is an image crop
  created_at timestamptz not null default now()
);

create index if not exists questions_subject_idx on public.questions(subject);
create index if not exists questions_lesson_idx on public.questions(lesson);

alter table public.questions enable row level security;
grant select, insert, update, delete on public.questions to authenticated;

drop policy if exists "questions are readable by any signed-in teacher" on public.questions;
create policy "questions are readable by any signed-in teacher"
  on public.questions for select
  using (auth.role() = 'authenticated');

drop policy if exists "questions are insertable by any signed-in teacher" on public.questions;
create policy "questions are insertable by any signed-in teacher"
  on public.questions for insert
  with check (auth.uid() = added_by);

drop policy if exists "questions are editable only by whoever added them" on public.questions;
create policy "questions are editable only by whoever added them"
  on public.questions for update
  using (auth.uid() = added_by);

drop policy if exists "questions are deletable only by whoever added them" on public.questions;
create policy "questions are deletable only by whoever added them"
  on public.questions for delete
  using (auth.uid() = added_by);

-- ───────────────────────── storage ─────────────────────────
-- Run once: creates a private bucket for uploaded PDFs/images. Files are kept
-- under <user_id>/<filename> so the policies below can tell owners apart.
insert into storage.buckets (id, name, public)
values ('project-files', 'project-files', false)
on conflict (id) do nothing;

drop policy if exists "users read their own files" on storage.objects;
create policy "users read their own files"
  on storage.objects for select
  using (bucket_id = 'project-files' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "users upload their own files" on storage.objects;
create policy "users upload their own files"
  on storage.objects for insert
  with check (bucket_id = 'project-files' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "users delete their own files" on storage.objects;
create policy "users delete their own files"
  on storage.objects for delete
  using (bucket_id = 'project-files' and auth.uid()::text = (storage.foldername(name))[1]);
