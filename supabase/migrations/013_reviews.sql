-- ============================================================
-- Migration 013: Customer reviews
-- Run in Supabase SQL Editor (after 012)
--
-- Flow: staff create a review_requests row (QR token) for a paid order →
-- guest opens /order/review/<token> (anon) → get_review_request() returns the
-- restaurant + dishes → submit_review() inserts the review + per-dish ratings
-- and marks the token used. Anon never touches the tables directly.
-- ============================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------
-- review_requests (QR token handed to the guest)
-- -----------------------------------------------
create table if not exists review_requests (
  id               uuid primary key default gen_random_uuid(),
  token            text unique not null default encode(gen_random_bytes(12), 'hex'),
  organization_id  uuid not null references organizations(id) on delete cascade,
  outlet_id        uuid references outlets(id) on delete cascade,
  order_id         uuid references orders(id) on delete cascade,
  table_number     text,
  expires_at       timestamptz not null default now() + interval '2 days',
  used_at          timestamptz,
  created_at       timestamptz not null default now()
);
create index if not exists review_requests_order on review_requests (order_id);

-- -----------------------------------------------
-- reviews
-- -----------------------------------------------
create table if not exists reviews (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  outlet_id        uuid references outlets(id) on delete cascade,
  order_id         uuid references orders(id) on delete set null,
  request_id       uuid references review_requests(id) on delete set null,
  table_number     text,
  customer_name    text,
  customer_phone   text,
  customer_email   text,
  overall_rating   int not null check (overall_rating between 1 and 5),
  food_rating      int check (food_rating between 1 and 5),
  service_rating   int check (service_rating between 1 and 5),
  ambience_rating  int check (ambience_rating between 1 and 5),
  comment          text,
  sentiment        text generated always as (
                     case when overall_rating >= 4 then 'positive'
                          when overall_rating = 3 then 'neutral'
                          else 'negative' end
                   ) stored,
  status           text not null default 'new' check (status in ('new', 'responded', 'archived')),
  created_at       timestamptz not null default now()
);
create index if not exists reviews_outlet_created on reviews (outlet_id, created_at desc);
create index if not exists reviews_org on reviews (organization_id);

-- -----------------------------------------------
-- review_items (per-dish ratings)
-- -----------------------------------------------
create table if not exists review_items (
  id            uuid primary key default gen_random_uuid(),
  review_id     uuid not null references reviews(id) on delete cascade,
  menu_item_id  uuid references menu_items(id) on delete set null,
  name          text not null,
  rating        int not null check (rating between 1 and 5),
  comment       text
);
create index if not exists review_items_review on review_items (review_id);

-- -----------------------------------------------
-- review_responses (staff replies)
-- -----------------------------------------------
create table if not exists review_responses (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null references reviews(id) on delete cascade,
  staff_id    uuid references staff(id) on delete set null,
  message     text not null,
  channel     text not null default 'none' check (channel in ('whatsapp', 'email', 'sms', 'none')),
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists review_responses_review on review_responses (review_id);

-- -----------------------------------------------
-- RLS: authenticated permissive (same as the rest of the app); no anon access
-- -----------------------------------------------
alter table review_requests  enable row level security;
alter table reviews          enable row level security;
alter table review_items     enable row level security;
alter table review_responses enable row level security;

drop policy if exists "auth_all" on review_requests;
drop policy if exists "auth_all" on reviews;
drop policy if exists "auth_all" on review_items;
drop policy if exists "auth_all" on review_responses;
create policy "auth_all" on review_requests  for all to authenticated using (true) with check (true);
create policy "auth_all" on reviews          for all to authenticated using (true) with check (true);
create policy "auth_all" on review_items     for all to authenticated using (true) with check (true);
create policy "auth_all" on review_responses for all to authenticated using (true) with check (true);

-- -----------------------------------------------
-- get_review_request(token) → json (anon-callable)
-- { status: 'ok'|'invalid'|'expired'|'used', restaurant_name, logo_url,
--   outlet_name, table_number, order_number, items: [{menu_item_id, name, quantity}] }
-- -----------------------------------------------
create or replace function get_review_request(p_token text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r   review_requests%rowtype;
  org organizations%rowtype;
  v_outlet_name text;
  v_order_number text;
  v_items json;
begin
  select * into r from review_requests where token = p_token;
  if not found then
    return json_build_object('status', 'invalid');
  end if;

  select * into org from organizations where id = r.organization_id;
  select name into v_outlet_name from outlets where id = r.outlet_id;
  select order_number into v_order_number from orders where id = r.order_id;

  select coalesce(json_agg(x order by x.name), '[]'::json) into v_items
  from (
    select (array_agg(oi.menu_item_id))[1] as menu_item_id,
           oi.name,
           sum(oi.quantity)::int as quantity
    from order_items oi
    where oi.order_id = r.order_id
    group by oi.name
  ) x;

  return json_build_object(
    'status', case
                when r.used_at is not null then 'used'
                when r.expires_at < now() then 'expired'
                else 'ok' end,
    'restaurant_name', org.name,
    'logo_url', org.logo_url,
    'outlet_name', v_outlet_name,
    'table_number', r.table_number,
    'order_number', v_order_number,
    'items', v_items
  );
end;
$$;

-- -----------------------------------------------
-- submit_review(token, payload) → json (anon-callable)
-- payload: { overall_rating, food_rating?, service_rating?, ambience_rating?,
--            comment?, customer_name?, customer_phone?, customer_email?,
--            items: [{ menu_item_id?, name, rating, comment? }] }
-- -----------------------------------------------
create or replace function submit_review(p_token text, payload json)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r         review_requests%rowtype;
  v_review  uuid;
  v_overall int;
  it        json;
begin
  select * into r from review_requests where token = p_token for update;
  if not found then
    return json_build_object('ok', false, 'error', 'invalid');
  end if;
  if r.used_at is not null then
    return json_build_object('ok', false, 'error', 'used');
  end if;
  if r.expires_at < now() then
    return json_build_object('ok', false, 'error', 'expired');
  end if;

  if coalesce(payload->>'overall_rating', '') !~ '^[1-5]$' then
    return json_build_object('ok', false, 'error', 'rating_required');
  end if;
  v_overall := (payload->>'overall_rating')::int;

  insert into reviews (
    organization_id, outlet_id, order_id, request_id, table_number,
    customer_name, customer_phone, customer_email,
    overall_rating, food_rating, service_rating, ambience_rating, comment
  ) values (
    r.organization_id, r.outlet_id, r.order_id, r.id, r.table_number,
    left(nullif(trim(payload->>'customer_name'), ''), 120),
    left(nullif(trim(payload->>'customer_phone'), ''), 20),
    left(nullif(trim(payload->>'customer_email'), ''), 200),
    v_overall,
    case when (payload->>'food_rating')     ~ '^[1-5]$' then (payload->>'food_rating')::int end,
    case when (payload->>'service_rating')  ~ '^[1-5]$' then (payload->>'service_rating')::int end,
    case when (payload->>'ambience_rating') ~ '^[1-5]$' then (payload->>'ambience_rating')::int end,
    left(nullif(trim(payload->>'comment'), ''), 2000)
  ) returning id into v_review;

  if json_typeof(payload->'items') = 'array' then
    for it in select * from json_array_elements(payload->'items') loop
      if (it->>'rating') ~ '^[1-5]$' and nullif(trim(it->>'name'), '') is not null then
        insert into review_items (review_id, menu_item_id, name, rating, comment)
        values (
          v_review,
          case when (it->>'menu_item_id') ~ '^[0-9a-fA-F-]{36}$'
                and exists (select 1 from menu_items m where m.id = (it->>'menu_item_id')::uuid)
               then (it->>'menu_item_id')::uuid end,
          left(trim(it->>'name'), 120),
          (it->>'rating')::int,
          left(nullif(trim(it->>'comment'), ''), 500)
        );
      end if;
    end loop;
  end if;

  update review_requests set used_at = now() where id = r.id;

  return json_build_object('ok', true, 'review_id', v_review);
end;
$$;

revoke all on function get_review_request(text) from public;
revoke all on function submit_review(text, json) from public;
grant execute on function get_review_request(text) to anon, authenticated;
grant execute on function submit_review(text, json) to anon, authenticated;

-- -----------------------------------------------
-- Realtime
-- -----------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'reviews'
  ) then
    alter publication supabase_realtime add table reviews;
  end if;
end $$;
