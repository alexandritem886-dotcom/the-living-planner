-- The Living Planner — optional Supabase schema
-- Run this once in your Supabase project's SQL editor (or `supabase db push`).
-- It creates a snapshot table and a private proof-files bucket, both protected
-- with row-level security so each signed-in user can only access their own data.
-- Nothing here weakens Supabase's defaults: anon access is explicitly revoked.

-- ---------------------------------------------------------------------------
-- 1. Planner snapshots (one JSON snapshot per user)
-- ---------------------------------------------------------------------------
create table if not exists public.planner_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  updated_at timestamptz not null default now()
);

comment on table public.planner_snapshots is
  'Per-user snapshot of The Living Planner. Private journal entries are stripped by the client before upload.';

alter table public.planner_snapshots enable row level security;

revoke all on table public.planner_snapshots from anon;
grant select, insert, update, delete on table public.planner_snapshots to authenticated;

drop policy if exists "planner_snapshots_select_own" on public.planner_snapshots;
create policy "planner_snapshots_select_own"
  on public.planner_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "planner_snapshots_insert_own" on public.planner_snapshots;
create policy "planner_snapshots_insert_own"
  on public.planner_snapshots
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "planner_snapshots_update_own" on public.planner_snapshots;
create policy "planner_snapshots_update_own"
  on public.planner_snapshots
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "planner_snapshots_delete_own" on public.planner_snapshots;
create policy "planner_snapshots_delete_own"
  on public.planner_snapshots
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Proof Log attachments (private storage bucket)
-- Files are uploaded to `<auth.uid()>/<file>`; policies only allow a user to
-- read or write files inside their own top-level folder.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('proof-files', 'proof-files', false)
on conflict (id) do update set public = false;

drop policy if exists "proof_files_select_own" on storage.objects;
create policy "proof_files_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'proof-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "proof_files_insert_own" on storage.objects;
create policy "proof_files_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'proof-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "proof_files_update_own" on storage.objects;
create policy "proof_files_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'proof-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'proof-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "proof_files_delete_own" on storage.objects;
create policy "proof_files_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'proof-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
