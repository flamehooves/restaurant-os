-- Migration 006: Waste logs table for waste management feature
-- Run in Supabase SQL Editor

create table if not exists waste_logs (
  id              uuid primary key default gen_random_uuid(),
  outlet_id       uuid not null references outlets(id) on delete cascade,
  staff_id        uuid references staff(id),
  staff_name      text not null default '',
  item_name       text not null,
  menu_item_id    uuid references menu_items(id),
  quantity        numeric(10,3) not null,
  unit            text not null default 'portions',  -- kg, g, portions, pieces, litres, ml
  reason          text not null default 'other',     -- spoilage, overcooking, dropped, expired, preparation, other
  cost            numeric(10,2) not null default 0,
  notes           text,
  logged_at       timestamptz not null default now()
);

-- Index for outlet + date range queries
create index if not exists waste_logs_outlet_logged_at on waste_logs (outlet_id, logged_at desc);

-- RLS
alter table waste_logs enable row level security;

create policy "auth_all" on waste_logs
  for all to authenticated
  using (true) with check (true);
