-- ==============================================
-- Restos Restaurant OS — Supabase Schema
-- Run this entire file in Supabase SQL Editor
-- ==============================================

-- Organizations
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text default 'growth',
  created_at timestamptz default now()
);

-- Outlets
create table if not exists outlets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  address text,
  city text,
  status text default 'active',
  created_at timestamptz default now()
);

-- Staff (linked to auth.users)
create table if not exists staff (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references organizations(id) on delete cascade,
  outlet_id uuid references outlets(id),
  name text not null,
  role text not null default 'owner',
  phone text,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Menu Categories
create table if not exists menu_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  sort_order int default 0
);

-- Menu Items
create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  category_id uuid references menu_categories(id),
  item_code int not null,
  name text not null,
  description text,
  price numeric(10,2) not null,
  image_url text,
  is_available boolean default true,
  is_popular boolean default false,
  created_at timestamptz default now()
);

-- Restaurant Tables
create table if not exists restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets(id) on delete cascade,
  number text not null,
  section text default 'Main',
  capacity int default 4,
  status text default 'available',
  created_at timestamptz default now()
);

-- Customers
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  loyalty_points int default 0,
  total_spend numeric(10,2) default 0,
  visit_count int default 0,
  tier text default 'bronze',
  cashback_balance numeric(10,2) default 0,
  referral_code text,
  referral_count int default 0,
  tags text[],
  joined_at timestamptz default now(),
  last_visit_at timestamptz default now()
);

-- Orders
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets(id),
  order_number text not null,
  type text not null default 'dine_in',
  status text default 'in_progress',
  table_id uuid references restaurant_tables(id),
  table_number text,
  customer_id uuid references customers(id),
  customer_name text,
  customer_phone text,
  source text default 'pos',
  subtotal numeric(10,2) default 0,
  tax_amount numeric(10,2) default 0,
  discount_amount numeric(10,2) default 0,
  tip numeric(10,2) default 0,
  total numeric(10,2) default 0,
  payment_status text default 'pending',
  payment_method text,
  cashier_name text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Order Items
create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid references menu_items(id),
  name text not null,
  quantity int not null,
  unit_price numeric(10,2) not null,
  total numeric(10,2) not null,
  variant text,
  notes text
);

-- Kitchen Orders (real-time display)
create table if not exists kitchen_orders (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id),
  outlet_id uuid not null references outlets(id),
  order_number text not null,
  table_name text not null,
  source text default 'pos',
  status text default 'new',
  customer_name text,
  customer_phone text,
  priority text default 'normal',
  accepted_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  created_at timestamptz default now()
);

-- Kitchen Order Items
create table if not exists kitchen_order_items (
  id uuid primary key default gen_random_uuid(),
  kitchen_order_id uuid not null references kitchen_orders(id) on delete cascade,
  name text not null,
  quantity int not null,
  variant text,
  notes text
);

-- Loyalty Config
create table if not exists loyalty_config (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) unique,
  points_per_rupee numeric(5,2) default 1,
  redemption_threshold int default 500,
  redemption_value numeric(10,2) default 50,
  points_expiry_days int default 365,
  referral_bonus int default 200,
  birthday_multiplier numeric(3,1) default 2.0
);

-- Loyalty Tiers
create table if not exists loyalty_tiers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  label text not null,
  min_points int not null,
  multiplier numeric(3,2) default 1.0,
  color text,
  perks text[],
  sort_order int default 0
);

-- =====================
-- Row Level Security
-- =====================

alter table organizations enable row level security;
alter table outlets enable row level security;
alter table staff enable row level security;
alter table menu_categories enable row level security;
alter table menu_items enable row level security;
alter table restaurant_tables enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table kitchen_orders enable row level security;
alter table kitchen_order_items enable row level security;
alter table loyalty_config enable row level security;
alter table loyalty_tiers enable row level security;

-- Permissive policies for authenticated users (single-tenant MVP)
create policy "auth_all" on organizations for all to authenticated using (true) with check (true);
create policy "auth_all" on outlets for all to authenticated using (true) with check (true);
create policy "auth_all" on staff for all to authenticated using (true) with check (true);
create policy "auth_all" on menu_categories for all to authenticated using (true) with check (true);
create policy "auth_all" on menu_items for all to authenticated using (true) with check (true);
create policy "auth_all" on restaurant_tables for all to authenticated using (true) with check (true);
create policy "auth_all" on customers for all to authenticated using (true) with check (true);
create policy "auth_all" on orders for all to authenticated using (true) with check (true);
create policy "auth_all" on order_items for all to authenticated using (true) with check (true);
create policy "auth_all" on kitchen_orders for all to authenticated using (true) with check (true);
create policy "auth_all" on kitchen_order_items for all to authenticated using (true) with check (true);
create policy "auth_all" on loyalty_config for all to authenticated using (true) with check (true);
create policy "auth_all" on loyalty_tiers for all to authenticated using (true) with check (true);

-- Guest (anon) policies for QR ordering
create policy "anon_read_menu" on menu_items for select to anon using (is_available = true);
create policy "anon_read_categories" on menu_categories for select to anon using (true);
create policy "anon_read_tables" on restaurant_tables for select to anon using (true);
create policy "anon_insert_orders" on orders for insert to anon with check (true);
create policy "anon_insert_order_items" on order_items for insert to anon with check (true);
create policy "anon_insert_kitchen_orders" on kitchen_orders for insert to anon with check (true);
create policy "anon_insert_kitchen_items" on kitchen_order_items for insert to anon with check (true);
create policy "anon_read_customers" on customers for select to anon using (true);
create policy "anon_insert_customers" on customers for insert to anon with check (true);

-- =====================
-- Realtime
-- =====================
alter publication supabase_realtime add table kitchen_orders;
alter publication supabase_realtime add table kitchen_order_items;
