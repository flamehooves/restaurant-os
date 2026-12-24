@AGENTS.md

# Restos Restaurant OS — Project Guide

## What this is
A full-stack restaurant management SaaS built with Next.js 15 App Router and Supabase. Single codebase covers POS, kitchen display, QR self-ordering, customer loyalty, inventory, marketing, and franchise management.

---

## Tech stack
| Layer | Choice |
|---|---|
| Framework | Next.js 15 App Router (React 19) |
| Database / Auth / Realtime | Supabase (PostgreSQL + Auth + Realtime) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Icons | lucide-react |
| QR codes | qrcode.react |
| Notifications | sonner |

---

## Supabase setup
- Project URL and anon key are in `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- Run `supabase/schema.sql` first, then `supabase/migrations/002_schema_v2.sql` in the SQL Editor
- Email confirmation is **disabled** (Settings → Auth → Email)
- Realtime is enabled for `kitchen_orders` and `kitchen_order_items`

### Database tables
`organizations`, `outlets`, `staff`, `menu_categories`, `menu_items`, `restaurant_tables`, `customers`, `orders`, `order_items`, `kitchen_orders`, `kitchen_order_items`, `loyalty_config`, `loyalty_tiers`, `invitations`

### RLS policies
- Authenticated users: permissive `auth_all` policy on all tables (single-tenant MVP)
- Anon users: read menu/categories/tables; insert orders/kitchen_orders/customers (for QR self-ordering)

---

## Authentication & org setup
- `src/middleware.ts` — protects all `/dashboard/*` routes; redirects anon to `/login`
- `src/app/(auth)/login/page.tsx` — sign-in / sign-up with Supabase Auth
- `src/contexts/org-context.tsx` — `OrgProvider` fetches the logged-in user's `staff` record; auto-runs `setupOrganization()` on first login
- `src/lib/setup.ts` — `setupOrganization(userId, email)`:
  1. Checks `invitations` table for this email first
  2. If found → joins the existing org as invited staff (no new org created)
  3. If not → creates org + outlet + staff (owner) + 34 menu items + 10 tables + loyalty config

### OrgContext values
```ts
{ orgId, outletId, staffId, staffName, staffEmail, role, userEmail }
```
Accessed anywhere inside `(dashboard)` via `useOrg()`.

---

## Role-based access
Defined in `src/hooks/use-role.ts`. Hook: `useRole()` returns `{ role, can(permission), permissions }`.

| Role | Nav access |
|---|---|
| `owner` | Everything |
| `manager` | Everything except Settings |
| `cashier` | Dashboard, POS, Kitchen, Tables |
| `chef` | Kitchen only |
| `inventory_manager` | Dashboard, Inventory, Menu, Suppliers |
| `marketing_manager` | Dashboard, Marketing, Customers, Reports |

Sidebar (`src/components/layout/sidebar.tsx`) filters nav items based on `ROLE_ACCESS[role]`.

---

## Key pages
| Route | File | Backend |
|---|---|---|
| `/login` | `(auth)/login/page.tsx` | Supabase Auth |
| `/dashboard` | `(dashboard)/dashboard/page.tsx` | Supabase (orders, kitchen, ingredients, recipes) |
| `/pos` | `(dashboard)/pos/page.tsx` | Supabase (orders, customers, kitchen_orders, campaigns) |
| `/kitchen` | `(dashboard)/kitchen/page.tsx` | Supabase Realtime |
| `/tables` | `(dashboard)/tables/page.tsx` | Client state + QR generation |
| `/menu` | `(dashboard)/menu/page.tsx` | Supabase (menu_items, menu_categories) |
| `/order/[tableId]` | `(guest)/order/[tableId]/page.tsx` | Supabase (anon insert) |
| `/settings` | `(dashboard)/settings/page.tsx` | Supabase (org, team, invites) |


### Dashboard: Owner insights (charts)
- `src/components/dashboard/owner-insights.tsx` (recharts): table occupancy (segmented bar + table map), orders by channel donut (Dine-in POS / QR-Online / Takeaway / Delivery; "Online" = QR + delivery), revenue this week vs last (paid), orders by hour today, top items 7d, payments today
- Chart colours are CSS vars `--series-1..4`, `--series-muted` in `globals.css` (validated categorical order, separate light/dark steps)

### Table graphics
- `src/components/tables/table-graphic.tsx` — SVG table with one chair per seat (≤4 seats: square, a chair per side; 5+: long table, chairs on both sides, plus one at each end from 6)
- `src/lib/table-status.ts` — status colours: occupied red, reserved blue, available yellow, cleaning shown as "Inactive" grey
- Used on the dashboard Table Occupancy card and the Tables → Floor Status view (status dropdown: Available / Reserved / Inactive; Mark Free when occupied)

### Dashboard: Items Left to Sell card
- `src/components/dashboard/sellable-items-card.tsx` — per menu item: units sold (Today / 7d / 30d, from `order_items` joined to outlet `orders`, excl. draft/cancelled) and "can make" portions from current ingredient stock via the linked recipe (`src/lib/portions.ts`)
- Sort menu: most/least sold, fewest/most left to make, name. Items with no recipe show "No recipe"
- NOTE: ingredient `current_stock` is NOT auto-deducted on sale — it only changes via manual Inventory edits

### Kitchen item ready toggles
- Each item on a New/Preparing kitchen card has a switch (or tap the row) that sets `kitchen_order_items.is_ready` / `ready_at` (migration `012_kitchen_item_ready.sql`)
- Ticking an item on a New order moves it to Preparing; ticking the last item moves the order to Ready automatically
- Realtime UPDATE on `kitchen_order_items` keeps multiple kitchen screens in sync (needs `REPLICA IDENTITY FULL`, set in 012)
---

## CRUD utilities
`src/lib/crud.ts` — typed async functions for all Supabase tables:
- `getOrganization`, `updateOrganization`
- `getOutlets`, `createOutlet`, `updateOutlet`, `deleteOutlet`
- `getStaff`, `updateStaffRole`, `setStaffActive`
- `getPendingInvitations`, `createInvitation`, `cancelInvitation`
- `getMenuCategories/Items`, `createMenuItem`, `updateMenuItem`, `deleteMenuItem`, `toggleMenuItemAvailability`
- `getRestaurantTables`, `createRestaurantTable`, `updateRestaurantTable`, `deleteRestaurantTable`
- `getCustomers`, `getCustomerByPhone`, `createCustomer`, `updateCustomer`, `deleteCustomer`
- `getOrders`, `getOrder`, `updateOrderStatus`, `getDailyRevenue`
- `getKitchenOrders`, `advanceKitchenOrder`
- `getLoyaltyConfig`, `updateLoyaltyConfig`, `getLoyaltyTiers`, `updateLoyaltyTier`

---

## Demo data
`src/lib/demo-data.ts`:
- `loadDemoData(orgId, outletId)` — inserts 12 customers + 25 orders (all with `is_demo = true`)
- `removeDemoData(orgId, outletId)` — deletes all `is_demo = true` records
- `hasDemoData(orgId)` — returns boolean
- UI buttons live in **Settings → Demo Data**

---

## Team / invitation flow
1. Owner opens **Settings → Team & Roles** → enters email + role → "Send Invite"
2. Record written to `invitations` table with a 7-day expiry
3. Invited person signs up at `/login` with that email
4. `setupOrganization` detects the pending invitation and joins the existing org (no new org created)
5. Invitation is marked `accepted_at = now()`

---

## Supabase client helpers
- `src/lib/supabase/client.ts` — browser client (`createBrowserClient`)
- `src/lib/supabase/server.ts` — async server client (uses `await cookies()` for Next.js 15)

---

## Layout
```
src/components/layout/
  app-shell.tsx     — Client shell: mobile drawer + lg static sidebar
  sidebar.tsx       — Nav, outlet switcher, role-filtered items, live user info
  sidebar-context.tsx — React context for mobile open/close state
  topbar.tsx        — Page header + hamburger (mobile)
```

---

## Environment variables
```
NEXT_PUBLIC_SUPABASE_URL=https://...supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

---

## POS — discounts at checkout
Two ways to apply a discount in the cart panel or payment dialog:
1. **Promo code** — enter a code from an active Marketing campaign. Validates: status=active, date range, day-of-week, min order value, max uses. Increments `campaigns.current_uses` on successful order.
2. **Manual discount** — enter a flat ₹ amount directly. Clears any applied campaign.

State lives in `pos/page.tsx`: `discount`, `couponCode`, `appliedCampaign`, `applyCoupon(subtotal)`.

---

## Images — Supabase Storage
- Buckets: `logos` (2 MB, public) and `menu-images` (5 MB, public). Created by migrations 004 and 005.
- All `<Image>` components displaying Supabase storage URLs use `unoptimized` to bypass Next.js/Vercel image optimization (which can break Supabase URLs).
- `next.config.ts` remotePatterns includes `*.supabase.co`.

---

## Common patterns

### Starting a new feature
1. Add route under `src/app/(dashboard)/[feature]/page.tsx`
2. Add nav item to `NAV` array in `sidebar.tsx` with the appropriate `permission`
3. Add CRUD functions to `src/lib/crud.ts`
4. Use `useOrg()` to get `orgId` / `outletId`

### Realtime subscription
```ts
const channel = supabase
  .channel("unique-channel-name")
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "your_table", filter: `outlet_id=eq.${outletId}` }, handler)
  .subscribe();
return () => supabase.removeChannel(channel);
```

### Checking permissions
```ts
const { can } = useRole();
if (!can("settings")) return null;
```
