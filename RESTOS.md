# Restos Restaurant OS — Full Architecture & Feature Reference

Use this file to onboard a new Claude session. It covers every feature, file, design decision, and database table in the app.

---

## What is Restos?

A full-stack, multi-outlet restaurant management SaaS. Single codebase covers:
- Point of Sale (POS) with tab/draft order flow
- Kitchen Display System (KDS) with Supabase Realtime
- QR self-ordering for guests (no login required)
- Inventory management with portion calculation
- Recipe management with visibility controls
- Waste logging
- Customer loyalty & referral program
- Marketing campaigns (promo code, day-wise, influencer)
- Staff management with role-based access
- Franchise management (stub)
- Reports (stub)
- Thermal receipt printing
- Org branding (name + logo)
- Demo data load/remove

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 App Router (React 19) |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth (email/password + Google OAuth) |
| Realtime | Supabase Realtime (postgres_changes) |
| Storage | Supabase Storage (logos bucket, menu-images bucket) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Icons | lucide-react |
| Notifications | sonner (toast) |
| QR codes | qrcode.react |
| Date utils | date-fns |

---

## Repository

GitHub: https://github.com/flamehooves/restaurant-os
Deployed: Vercel (auto-deploys on push to main)

---

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=https://ziumheyjofkvevkiuwlq.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

Set in `.env.local` locally and in Vercel project settings for production.

---

## Project Structure

```
src/
  app/
    (auth)/
      layout.tsx
      login/page.tsx          — Sign in / Sign up / Google OAuth
    auth/
      callback/route.ts       — OAuth callback handler (exchanges code for session)
    (dashboard)/
      layout.tsx              — Wraps all dashboard pages in AppShell
      dashboard/page.tsx      — Overview stats
      pos/page.tsx            — Point of Sale
      kitchen/page.tsx        — Kitchen Display (Realtime)
      orders/page.tsx         — Order history
      inventory/
        page.tsx              — Ingredients CRUD + portions calculator
        aging/page.tsx        — Stock risk analysis
      recipes/page.tsx        — Recipe management
      waste/page.tsx          — Waste log
      menu/page.tsx           — Menu items + categories
      tables/page.tsx         — Table layout + QR generation
      customers/page.tsx      — Customer list + Referral Program tab
      marketing/page.tsx      — Campaigns (promo/day-wise/influencer)
      staff/page.tsx          — Staff list + role management
      suppliers/page.tsx      — Supplier directory (stub)
      reports/page.tsx        — Reports (stub)
      franchise/page.tsx      — Franchise management (stub)
      settings/page.tsx       — Org, team, outlets, taxes, loyalty, demo data
    (guest)/
      layout.tsx
      order/[tableId]/page.tsx — QR self-ordering (anon, no login)
    globals.css
    layout.tsx
    page.tsx                  — Redirects to /login
  components/
    layout/
      app-shell.tsx           — Mobile drawer + lg static sidebar shell
      sidebar.tsx             — Navigation, outlet switcher, user info
      sidebar-context.tsx     — React context for mobile open/close
      topbar.tsx              — Page title + hamburger
    providers.tsx             — Sonner Toaster wrapper
    ui/                       — shadcn/ui components (button, input, badge, etc.)
  contexts/
    org-context.tsx           — OrgProvider: fetches staff record, exposes orgId/outletId/role/orgName/orgLogo
  hooks/
    use-role.ts               — useRole() hook: role, can(permission), permissions
  lib/
    crud.ts                   — All Supabase async CRUD functions
    setup.ts                  — setupOrganization() — first-login org creation or invitation join
    demo-data.ts              — loadDemoData / removeDemoData / hasDemoData
    mock-data.ts              — Legacy mock data (StockBatch types used only for type refs)
    print-receipt.ts          — printReceipt() — opens popup with 80mm thermal HTML
    types.ts                  — Shared TypeScript types
    utils.ts                  — cn() utility
    supabase/
      client.ts               — Browser Supabase client (createBrowserClient)
      server.ts               — Server Supabase client (uses await cookies())
  middleware.ts               — Protects /dashboard/* routes, redirects anon to /login
supabase/
  schema.sql                  — Base schema (run first)
  migrations/
    002_schema_v2.sql         — Extended schema
    003_table_timing.sql      — Table session timing
    004_storage_logos.sql     — logos storage bucket
    005_storage_menu_images.sql — menu-images storage bucket
    006_waste_logs.sql        — waste_logs table
    007_ingredients_recipes.sql — ingredients, recipes, recipe_ingredients, recipe_staff_access
    008_campaigns_referrals.sql — campaigns, referral_events
```

---

## Database Tables

### Core
| Table | Purpose |
|---|---|
| `organizations` | Top-level org. Has name, logo_url, address, phone, gstin, currency, timezone |
| `outlets` | Physical locations belonging to an org |
| `staff` | Staff records linked to org + user (auth.users). Has name, role, is_active |
| `invitations` | Email invites with role + expiry. Checked on signup to join existing org |

### Menu
| Table | Purpose |
|---|---|
| `menu_categories` | Category name, color, sort_order |
| `menu_items` | name, description, price, category_id, image_url, is_available, is_vegetarian, calories, preparation_time |

### Orders
| Table | Purpose |
|---|---|
| `orders` | Header: outlet_id, table_id, customer_id, status (draft/pending/completed/cancelled), subtotal, tax, total, payment_method, is_demo |
| `order_items` | Line items: order_id, menu_item_id, name, quantity, unit_price, total_price, notes |
| `kitchen_orders` | Maps to order: outlet_id, order_id, table_label, status (pending/preparing/ready/served), priority, served_at |
| `kitchen_order_items` | Individual dish: kitchen_order_id, menu_item_id, name, quantity, notes, status |

### Tables
| Table | Purpose |
|---|---|
| `restaurant_tables` | Table number, capacity, status (available/occupied/reserved), current_order_id |
| `table_sessions` | Tracks seated_at / vacated_at per session |

### Customers & Loyalty
| Table | Purpose |
|---|---|
| `customers` | name, phone, email, loyalty_points, total_spend, visit_count, tier (bronze/silver/gold/platinum), cashback_balance, referral_code, referral_count, joined_at, last_visit_at, tags |
| `loyalty_config` | points_per_rupee, redemption_threshold, redemption_value, points_expiry_days, referral_bonus, birthday_multiplier |
| `loyalty_tiers` | name, label, min_points, multiplier, color, perks[], sort_order |
| `referral_events` | referrer_id → customers, referred_id → customers, referral_code, status (pending/completed/expired), referrer_bonus_pts, referred_bonus_pts, order_id, completed_at |

### Inventory & Recipes
| Table | Purpose |
|---|---|
| `ingredients` | outlet_id, organization_id, name, category, unit, current_stock, min_stock, cost_per_unit, supplier, notes |
| `recipes` | organization_id, menu_item_id (optional link), name, description, instructions, serving_size, target_portions, visibility (admin/all/specific), is_active, created_by |
| `recipe_ingredients` | recipe_id, ingredient_id, quantity_per_portion, unit, notes |
| `recipe_staff_access` | recipe_id, staff_id — for visibility='specific' |

### Operations
| Table | Purpose |
|---|---|
| `waste_logs` | outlet_id, staff_id, staff_name, item_name, menu_item_id, quantity, unit, reason, cost, notes, logged_at |

### Marketing
| Table | Purpose |
|---|---|
| `campaigns` | organization_id, name, type (promo_code/day_wise/influencer), status (draft/active/paused/ended), promo_code, discount_type, discount_value, min_order_value, max_uses, current_uses, budget, spent, target_audience, start_date, end_date, days_of_week[], influencer_name, notes |

---

## RLS Policies

- All tables: `auth_all` — authenticated users have full access (single-tenant MVP)
- Anon-accessible: `menu_items` (read, is_available=true), `menu_categories` (read), `restaurant_tables` (read), `orders` (insert), `kitchen_orders` (insert), `customers` (insert/select by phone)

---

## Authentication Flow

1. User hits `/login` → email/password OR Google OAuth
2. Google OAuth uses `supabase.auth.signInWithOAuth({ provider: 'google', redirectTo: origin + '/auth/callback' })`
3. `/auth/callback/route.ts` exchanges the code for a session, redirects to `/dashboard`
4. Middleware (`src/middleware.ts`) protects all `/dashboard/*` — redirects unauthenticated to `/login`
5. `OrgProvider` in `org-context.tsx` runs `setupOrganization(userId, email)` on first login:
   - Checks `invitations` table for email → if found, joins existing org as invited role
   - If not found → creates new org + default outlet + staff (owner) + 34 menu items + 10 tables + loyalty config
6. `OrgContext` exposes: `orgId, outletId, staffId, staffName, staffEmail, role, userEmail, orgName, orgLogo`

**To enable Google OAuth:**
- Supabase Dashboard → Authentication → Providers → Google → enable + add Client ID + Secret
- Add Vercel URL to Supabase Auth → URL Configuration → Redirect URLs: `https://your-app.vercel.app/auth/callback`

---

## Role-Based Access

Defined in `src/hooks/use-role.ts`.

| Role | Permissions |
|---|---|
| `owner` | All |
| `manager` | All except settings |
| `cashier` | dashboard, pos, kitchen, orders, tables |
| `chef` | kitchen only |
| `inventory_manager` | dashboard, inventory, menu, suppliers |
| `marketing_manager` | dashboard, orders, marketing, customers, reports |

Sidebar filters nav items by role. Use `can("permission")` from `useRole()` to gate UI.

---

## Key Features — Implementation Details

### POS (`/pos`)
- Draft order pattern: orders start as `status='draft'`, become `completed` on payment
- Tab system: each table can have one active draft order
- Occupied table guard: if table has no draft, blocks re-opening (prevents double orders)
- Bill merge: "Transfer to Another Table" copies order_items to target draft, cancels source order, frees source table
- Payment: cash / card / UPI — finalises order, updates table status to available, triggers kitchen order
- Receipt printing: calls `printReceipt()` which opens 80mm thermal popup with GST breakdown
- Customer lookup by phone at checkout for loyalty points

### Kitchen Display (`/kitchen`)
- Realtime via Supabase `postgres_changes` on `kitchen_orders` (INSERT + UPDATE filtered by outlet_id)
- Statuses: pending → preparing → ready → served
- Served items disappear from view (filtered client-side)
- `advancing: Set<string>` state prevents double-click
- Optimistic update with rollback on DB error
- `served_at` timestamped on completion

### Inventory (`/inventory`)
- Full CRUD for ingredients per outlet
- Stock color coding: green (ok), amber (low ≤ min_stock), red (out)
- Quick stock adjustment popover (no full edit required)
- Category filter pills + search
- **Portions Possible panel**: for each recipe, calculates `min(floor(stock / quantity_per_portion))` across all ingredients. Shows bottleneck ingredient + shortfall to target.

### Recipes (`/recipes`)
- Role gate: owner/manager = full CRUD; chef = view if visibility allows; others = denied
- Visibility levels: `admin` (owner/manager only), `all` (all staff), `specific` (selected staff via recipe_staff_access)
- Links to menu item (optional)
- Daily target portions with progress bar
- Ingredient rows with quantity_per_portion + unit
- Save flow: upsert recipe → delete + re-insert recipe_ingredients → delete + re-insert recipe_staff_access

### Waste Log (`/waste`)
- Stats: today's cost, this week, this month, top wasted item
- Log form: item name (with menu item autocomplete), quantity + unit, reason, cost, notes
- Reason categories: Spoilage, Expired, Over-cooking, Dropped, Preparation, Other
- Color-coded reason badges

### Customers (`/customers`)
- Two tabs: **Customers** (list + detail) and **Referral Program**
- Customer detail: tier badge, points balance, cashback wallet, tier progress bar, referral code with copy button
- **Adjust Points**: inline form to add/subtract points with reason
- Referral Program tab: log referral (search referrer, enter referred customer), award bonus points to both, track history with status badges

### Marketing (`/marketing`)
- Three campaign types:
  - **Promo Code**: discount code with max uses, date range, target audience
  - **Day-wise**: discount active on specific days of the week
  - **Influencer**: code tied to an influencer name
- Toggle active/paused inline
- Stats: active campaigns, total redemptions, discount given, budget remaining
- Slide-in creation panel with auto-generate code button

### Settings (`/settings`)
Sections: Organization, Team & Roles, Outlets, Taxes & Fees, Loyalty Program, Notifications, Printing, Integrations, Demo Data

- **Organization**: name, address, city, state, pincode, phone, email, website, GSTIN, currency, timezone, logo upload (to Supabase Storage `logos` bucket, 2MB limit)
- **Team & Roles**: list staff, change roles, activate/deactivate, send email invitations
- **Outlets**: CRUD for outlets
- **Loyalty Program**: edits `loyalty_config` + `loyalty_tiers` in Supabase (was previously mock data — now fully live)
- **Demo Data**: load 12 customers + 25 orders (all `is_demo=true`), or remove all demo data

### Menu (`/menu`)
- Image upload from computer (to Supabase Storage `menu-images` bucket, 5MB limit)
- Unsplash stock image search (free tier API)
- Toggle availability per item
- Add/edit/delete items and categories

### Tables (`/tables`)
- Visual table layout
- QR code generation per table (links to `/order/[tableId]`)
- Status indicators: available / occupied / reserved

### QR Self-Ordering (`/order/[tableId]`)
- No login required (anon)
- Browse menu by category
- Add to cart, place order
- Creates `orders` + `order_items` + `kitchen_orders` directly in Supabase

### Receipt Printing (`src/lib/print-receipt.ts`)
- `printReceipt(data: ReceiptData)` opens a popup window
- 80mm thermal layout (302px wide, Courier New font)
- Includes: org name/address/phone/GSTIN, order number, date/time, table, cashier, items, subtotal/GST/total, payment method, loyalty points earned/balance, "Powered by Restos"
- Auto-triggers `window.print()` after 600ms

---

## CRUD Utility Functions (`src/lib/crud.ts`)

All functions are `async`, use the browser Supabase client, and return typed data.

```
getOrganization(orgId) → updateOrganization(orgId, payload)
getOutlets(orgId) → createOutlet / updateOutlet / deleteOutlet
getStaff(orgId) → updateStaffRole(id, role) → setStaffActive(id, bool)
getPendingInvitations(orgId) → createInvitation / cancelInvitation
getMenuCategories(orgId) / getMenuItems(orgId)
createMenuItem / updateMenuItem / deleteMenuItem / toggleMenuItemAvailability
getRestaurantTables(outletId) → createRestaurantTable / updateRestaurantTable / deleteRestaurantTable
getCustomers(orgId) → getCustomerByPhone / createCustomer / updateCustomer / deleteCustomer
getOrders(outletId, opts) → getOrder(id) → updateOrderStatus / getDailyRevenue
getKitchenOrders(outletId) → advanceKitchenOrder(id, currentStatus)
getLoyaltyConfig(orgId) → updateLoyaltyConfig(id, payload)
getLoyaltyTiers(orgId) → updateLoyaltyTier(id, payload)
getWasteLogs(outletId, opts) → createWasteLog(payload)
getIngredients(outletId)
getReferralEvents(orgId) → createReferralEvent / completeReferralEvent / adjustCustomerPoints
getCampaigns(orgId) → createCampaign / updateCampaign / deleteCampaign
mergeTabToTable({ fromOrderId, fromTableId, toOrderId, toTableId })
addRoundToTab(payload) — adds items to existing draft + creates kitchen_order
```

---

## Supabase Storage Buckets

| Bucket | Max size | Public | Used for |
|---|---|---|---|
| `logos` | 2MB | Yes | Org logo (Settings → Organization) |
| `menu-images` | 5MB | Yes | Menu item images |

---

## Common Patterns

### Add a new feature
1. Create `src/app/(dashboard)/[feature]/page.tsx`
2. Add nav item to `NAV` array in `sidebar.tsx` with `permission`
3. Add CRUD functions to `src/lib/crud.ts`
4. Use `useOrg()` for `orgId` / `outletId` / `staffId` / `role`

### Realtime subscription
```ts
const channel = supabase
  .channel("unique-name")
  .on("postgres_changes", {
    event: "INSERT", schema: "public", table: "your_table",
    filter: `outlet_id=eq.${outletId}`
  }, handler)
  .subscribe();
return () => supabase.removeChannel(channel);
```

### Permission gate
```ts
const { can } = useRole();
if (!can("inventory")) return null;
```

### Optimistic update pattern
```ts
setItems(prev => [newItem, ...prev]); // optimistic
const { error } = await createItem(payload);
if (error) { setItems(prev => prev.filter(x => x.id !== newItem.id)); toast.error(...); }
```

---

## Design System

- **Font**: system-ui (Next.js default)
- **Colors**: CSS variables via Tailwind v4 (`--background`, `--foreground`, `--muted`, `--sidebar`, etc.)
- **Dark mode**: supported via Tailwind `dark:` classes throughout
- **Component library**: shadcn/ui — Button, Input, Label, Badge, Separator, Switch, Select, Tabs, Dialog, Tooltip, ScrollArea
- **Layout**: fixed sidebar (256px lg / 224px), main content fills remaining space, topbar is 56px fixed
- **Sidebar**: `bg-sidebar`, `border-sidebar-border`, `text-sidebar-foreground` tokens
- **Cards**: `border rounded-xl bg-card p-4`
- **Stat cards**: `border rounded-xl p-4 bg-card` with large bold number + small muted label
- **Badges**: inline `text-[10px] font-semibold px-2 py-0.5 rounded-full` with bg/color pairs
- **Tables**: `border rounded-xl overflow-hidden` wrapping `<table>` with `bg-muted/30` header rows
- **Forms**: slide-in panel from right (`fixed right-0 top-0 h-full w-80/96 z-50 border-l shadow-xl`)
- **Toasts**: sonner — `toast.success()`, `toast.error()`, `toast.info()`

---

## Pending / Stub Features

These pages exist but show placeholder content:
- `/suppliers` — Supplier directory (UI stub)
- `/reports` — Revenue/analytics reports (UI stub)
- `/franchise` — Franchise management (UI stub)

Features planned but not built:
- Google OAuth requires enabling in Supabase Dashboard (provider credentials needed)
- Stock batch aging with expiry dates (needs `stock_batches` table — migration not written)
- Campaign redemption at POS (promo code entry at checkout not wired)
- Loyalty points redemption at POS (cashback_balance deduction not wired)
- Push notifications for low stock / kitchen alerts
- Mobile app (currently responsive web only)

---

## Supabase Setup Checklist (fresh deployment)

1. Run `supabase/schema.sql` in SQL Editor
2. Run migrations 002 through 008 in order
3. Disable email confirmation: Auth → Settings → Email → uncheck "Confirm email"
4. Enable Realtime for `kitchen_orders` and `kitchen_order_items`: Database → Replication
5. Create storage buckets: `logos` (public) and `menu-images` (public)
6. For Google OAuth: Auth → Providers → Google → add Client ID + Secret from Google Cloud Console
7. Add redirect URL: Auth → URL Configuration → add `https://your-app.vercel.app/auth/callback`
8. Set env vars in Vercel: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
