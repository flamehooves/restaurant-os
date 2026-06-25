-- ============================================================
-- Restos Restaurant OS — Schema v2
-- Run in Supabase SQL Editor AFTER 001 (schema.sql)
-- ============================================================

-- Expand organizations
alter table organizations
  add column if not exists address      text,
  add column if not exists city         text,
  add column if not exists state        text,
  add column if not exists pincode      text,
  add column if not exists country      text default 'India',
  add column if not exists phone        text,
  add column if not exists email        text,
  add column if not exists website      text,
  add column if not exists gstin        text,
  add column if not exists logo_url     text,
  add column if not exists currency     text default 'INR',
  add column if not exists timezone     text default 'Asia/Kolkata';

-- Expand staff
alter table staff
  add column if not exists email        text,
  add column if not exists avatar_url   text,
  add column if not exists joining_date date;

-- is_demo flag for seeded demo data
alter table orders    add column if not exists is_demo boolean default false;
alter table customers add column if not exists is_demo boolean default false;

-- -----------------------------------------------
-- Invitations (team member invite-by-email flow)
-- -----------------------------------------------
create table if not exists invitations (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  outlet_id        uuid references outlets(id),
  email            text not null,
  role             text not null default 'cashier',
  token            text unique not null default gen_random_uuid()::text,
  invited_by       uuid references staff(id),
  accepted_at      timestamptz,
  expires_at       timestamptz default now() + interval '7 days',
  created_at       timestamptz default now()
);

alter table invitations enable row level security;
create policy "auth_all"            on invitations for all    to authenticated using (true) with check (true);
create policy "anon_read_invites"   on invitations for select to anon           using (true);
