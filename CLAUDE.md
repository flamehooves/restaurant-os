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
- Anon users: read menu/categories/tables/outlets; insert orders/kitchen_orders (for QR self-ordering); update only `status`, `occupied_since`, `current_order_id` on tables. Migration 020 removed anon read/insert on `customers` and anon read on `invitations` (the anon key is public, so those leaked every guest list)

---

## Authentication & org setup
- `src/middleware.ts` — protects all `/dashboard/*` routes; redirects anon to `/login`
- `src/app/(auth)/login/page.tsx` — sign-in / sign-up with Supabase Auth
- `src/contexts/org-context.tsx` — `OrgProvider` fetches the logged-in user's `staff` record. No staff row → `joinInvitation()`; no invitation → shows `SetupChooser` (`src/components/onboarding/setup-chooser.tsx`: "What are you running?" Tea shop / Restaurant + optional business name)
- `src/lib/setup.ts`:
  1. `joinInvitation(userId, email)`: a pending invitation for this email → joins that org as invited staff, returns true
  2. `createOrganization(userId, email, edition, name?)`: tea shop → Tea Shop Free with 10 tea-shop items (Tea station); restaurant → Restaurant Free with 24 starter dishes (4 per category) and tables T1-T6. Both get loyalty config. Before migration 016 a tea shop falls back to Restaurant Free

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
| `/order/[tableId]` | `(guest)/order/[tableId]/page.tsx` | Supabase RPCs (migrations 021, 022). `tableId` is the table's UUID (QR codes); a table number still works for old printed QRs but is ambiguous across restaurants |
| `/order/review/[token]` | `(guest)/order/review/[token]/page.tsx` | Supabase RPC (anon) |
| `/reviews` | `(dashboard)/reviews/page.tsx` | Supabase + Realtime |
| `/settings` | `(dashboard)/settings/page.tsx` | Supabase (org, team, invites) |


### Dashboard: Owner insights (charts)
- `src/components/dashboard/owner-insights.tsx` (recharts): table occupancy (segmented bar + table map), orders by channel donut (Dine-in POS / QR-Online / Takeaway / Delivery; "Online" = QR + delivery), revenue this week vs last (paid), orders by hour today, top items 7d, payments today
- Chart colours are CSS vars `--series-1..4`, `--series-muted` in `globals.css` (validated categorical order, separate light/dark steps)

### Motion system
All in `globals.css` (Motion system block) + small components; everything is disabled under `prefers-reduced-motion`.
- **Skeleton handoff** — `src/components/ui/skeleton-handoff.tsx` (`SkeletonHandoff`, `useSkeletonHandoff`): no skeleton for loads < 180ms, skeleton stays ≥ 420ms once shown, content enters with `.handoff-in`. `Skeleton` uses a shimmer.
- **Toggle squash** — `.press-squash` on every `Button` and `Switch` (non-uniform scale on press, spring back); switch thumb stretches toward its travel direction.
- **Tab pill guide** — `src/hooks/use-tab-pill.ts` + `.tab-pill`; built into `TabsList` and `SegmentedControl` (`src/components/ui/segmented-control.tsx`); also on inventory category/filter chips. Active item is found by `data-state=active` / `aria-pressed` / `aria-selected`.
- **Origin-aware menus** — dropdown/select/tooltip use Tailwind v4 `origin-(--radix-…-transform-origin)` (the old v3 `origin-[--x]` syntax was silently broken) and zoom from 90%.
- **Search expand** — `src/components/ui/search-expand.tsx`; used on Inventory portions, Menu, Staff, Customers.
- **Velocity tilt** — `src/components/ui/velocity-bar.tsx`: spring-animated progress bar that skews with its speed; used for kitchen item progress, inventory portions, dashboard payments, review rating distribution.

### Table graphics
- `src/components/tables/table-graphic.tsx` — SVG table with one chair per seat (≤4 seats: square, a chair per side; 5+: long table, chairs on both sides, plus one at each end from 6)
- `src/lib/table-status.ts` — status colours: occupied red, reserved yellow, available green, cleaning shown as "Inactive" grey
- Used on the dashboard Table Occupancy card and the Tables → Floor Status view (status dropdown: Available / Reserved / Inactive; Mark Free when occupied)

### Table QR codes
- Tables → QR Codes encodes `<base>/order/<table uuid>` (table names repeat across restaurants, and a renamed table keeps its QR)
- Base address: saved per device (localStorage `restos.qrBaseUrl`), else `window.location.origin`; on localhost it defaults to `NEXT_PUBLIC_SITE_URL` (the live site, set in `.env.local`) because a phone cannot open localhost. A red notice with "Use <live site>" shows if the address is local. "Test Table X link" opens the first table's order page

### Dashboard: revenue and service row (migration 019)
- Top of the dashboard: **Revenue** card (`src/components/dashboard/revenue-card.tsx`) next to the Service queue (2/3 width). Today big, then this month and this year; paid bills only, refunds taken off
- "This year" is the calendar year or the financial year (April to March): owner / manager pick it from the card's menu; saved in `organizations.fy_start_month` (1 or 4). Label `2026` or `FY 2026-27`
- Run `supabase/migrations/019_revenue_year.sql` (after 015): adds `fy_start_month` and RPC `revenue_totals(outlet, today, month, year)` that sums in the database (no 1000-row cap). Without it the card adds up paid bills in the browser page by page and keeps the year choice in localStorage `restos.fyStartMonth`
- Kitchen orders, customers and menu items are a small "At a glance" row of links at the bottom (the old four stat cards are gone)

### Dashboard: Items Left to Sell card
- `src/components/dashboard/sellable-items-card.tsx` — per menu item: units sold (Today / 7d / 30d, from `order_items` joined to outlet `orders`, excl. draft/cancelled) and "can make" portions from current ingredient stock via the linked recipe (`src/lib/portions.ts`)
- Sort menu: most/least sold, fewest/most left to make, name. Items with no recipe show "No recipe"
- NOTE: ingredient `current_stock` is NOT auto-deducted on sale — it only changes via manual Inventory edits

### Inventory: batches, expiry and expired waste (migration 018)
Run `supabase/migrations/018_ingredient_batches.sql` (needs 009 for `ingredients.expiry_date`). Without it Inventory falls back to one expiry date per item and the Waste page shows a "run migration 018" note.
- `ingredient_batches`: one row per delivery (lot number, quantity received / left, cost, supplier, received_on, expires_on, status open / used / written_off). `ingredients.shelf_life_days` fills a new batch's expiry (received + shelf life); category suggestions in `DEFAULT_SHELF_LIFE` (`src/lib/batches.ts`)
- `ingredients.current_stock` stays the total. Trigger `ingredient_stock_batches`: stock going down (sales, `deduct_stock_for_order`, manual minus) uses the batches that expire first (FIFO by expiry); stock going up outside `receive_stock` becomes an `ADJ-yymmdd` batch; a new item with stock gets an `OPENING` batch. The migration backfills an `OPENING` batch for stock on hand
- `ingredients.expiry_date` is kept = earliest open batch (trigger on batches), so the badge and **Near expiry** tile/filter (expired or within 5 days) use batch dates
- RPCs: `receive_stock(...)` (insert batch + add to stock, skips the trigger via `restos.skip_batch_sync`), `write_off_batch(batch, reason, staff)` (empties it, lowers stock, inserts `waste_logs` with cost, `ingredient_id`, `batch_id`, `days_on_shelf`)
- UI: Inventory row detail shows Batches (`src/components/inventory/batches.tsx`: list, Receive stock dialog with auto lot `TOM-261228` and auto expiry, Write off); edit panel has Shelf life instead of Expiry date. Waste page top: `ExpiryWaste` (`src/components/waste/expiry-waste.tsx`): Expired / Expiring soon batches with Write off, and charts from the last 90 days of Expired write-offs: value thrown away per item, average days on the shelf per item

### Special requests on dishes (item notes)
No migration: uses the existing `order_items.notes` and `kitchen_order_items.notes`.
- Shared logic `src/lib/item-notes.ts`: quick chips per kind (`QUICK_NOTES.drinks` Less sugar, No sugar, Strong, Less milk...; `food` Less spicy, No onion, No tomato, Jain...; `noteKindFor(categoryName)` picks), `addOne` / `changeQty` / `setNote` (a line with a note stays separate; "Just 1 of them" splits one off; same item + same note merges). UI `src/components/pos/item-note.tsx` (`NoteButton`, `NoteDialog`: chips + free text, max 120 chars)
- Entered on: **Take Orders** (`/waiter`: "Add note" chip under each dish in the round; the list has dish photos, alternating rows, and dishes in the round tinted green with a bar), **POS** cart lines, **Tea counter** (chips row above Cash / UPI), **QR ordering** (per dish in the cart; "For the whole order" field is added to every kitchen line, e.g. allergies)
- Carried by `openTableTab` / `addRoundToTab` / `insertKitchenItems` (`crud.ts`) and the direct inserts in POS, tea counter and QR
- Shown on: kitchen cards, station ticket cards, station **By item** tiles (grouped by name + note via `itemKey`, so "Tea, less sugar" is its own tile), POS open tab, Take Orders "Already ordered", Order History detail, printed bill

### Kitchen item ready toggles
- Each item on a New/Preparing kitchen card has a switch (or tap the row) that sets `kitchen_order_items.is_ready` / `ready_at` (migration `012_kitchen_item_ready.sql`)
- Ticking an item on a New order moves it to Preparing; ticking the last item moves the order to Ready automatically
- Realtime UPDATE on `kitchen_order_items` keeps multiple kitchen screens in sync (needs `REPLICA IDENTITY FULL`, set in 012)
### Customer reviews
- Migration `013_reviews.sql`: `review_requests` (one-time QR token, expires in 2 days, `used_at`), `reviews` (overall + food/service/ambience 1-5, `sentiment` is a generated column: >=4 positive, 3 neutral, <=2 negative; `status` new/responded/archived), `review_items` (per-dish ratings), `review_responses` (staff replies + channel). Realtime enabled on `reviews`
- Anon never touches these tables: the guest page calls SECURITY DEFINER RPCs `get_review_request(p_token)` and `submit_review(p_token, payload)` (granted to anon)
- Flow: bill paid in POS → toast action "Get review" (or Order History → order detail → "Review QR" for paid orders) → `useReviewQr()` (`src/components/reviews/review-qr-dialog.tsx`) inserts a token and shows a QR of `/order/review/<token>` → guest rates at `(guest)/order/review/[token]/page.tsx` → appears live on `/reviews`
- `/reviews` (`(dashboard)/reviews/page.tsx`, permission `reviews`: owner, manager, marketing_manager): stats, rating distribution, top/bottom dishes, filters/search, reply panel with sentiment-based templates
- Shared logic/types in `src/lib/reviews.ts` (templates, `normalizePhone` — 10-digit numbers get `91`, `whatsappLink`, `mailtoLink`, CRUD)
- Replies use deep links only (`wa.me` / `mailto:`) — staff send them by hand; the row is logged with the channel. Automatic sending would need a provider (Twilio, WhatsApp Business API, Resend, etc.)

### Bill rules: unserved food, voids, cancellations, refunds
Run `supabase/migrations/015_bill_adjustments.sql` (adds `order_items.status`/`void_reason`/`voided_*`, `kitchen_order_items.order_item_id`/`is_void`, `orders.cancel_*`/`refunded_amount`, and the `order_adjustments` audit log).
- **No billing with unserved food**: POS watches the open tab's `kitchen_orders` live; "Bill & Checkout" is disabled (and re-checked in `requestBill`/`finaliseBill`) while any ticket is new / preparing / ready
- **Void an item** (× on a tab line in POS, or on a line in Order History): reason picker, partial quantity, kitchen ticket updated (prefers unstarted tickets; empty tickets → `cancelled`), totals recomputed, logged. Voided rows stay (`status='void'`) and are excluded from tabs, sales counts and insights
- **Cancel order**: voids all lines, cancels unserved tickets, frees the table, logs it
- **Paid bills**: Order History void/cancel records a refund (`refunded_amount`, `payment_status` partially_refunded / refunded) with method
- Food already preparing/ready/served, and anything on a paid bill, needs `owner`/`manager` (`canOverride`)
- Kitchen screen drops voided lines / cancelled tickets live with a warning toast
- Logic: `src/lib/bill-adjustments.ts`; dialogs: `src/components/pos/adjust-dialogs.tsx`
- Switching Dine In / Takeaway / Delivery in POS keeps the cart (`switchOrderType`), and so does picking a table
- **POS table picker** (`src/components/pos/table-picker.tsx`): every table drawn with `TableGraphic` in its status colour, count per status, occupied minutes; ⋮ menu on non-occupied tables to mark Available / Reserved / Inactive. Tables page opens on the Floor view
- **Service queue** (`src/lib/service-queue.ts` `useServiceQueue`, UI `src/components/pos/service-queue.tsx`): today's kitchen tickets by channel (dine-in incl. QR / takeaway / delivery) and stage (in kitchen / ready-waiting / handed over), live via realtime. Hand-over sets `kitchen_orders.status='served'` + `served_at` — labelled "Mark served" / "Handed to customer" / "Picked up by rider", with Undo. Opened from the POS "Queue" button (badge = ready & waiting) and the dashboard Service queue card

### Station screen (tea master)
Route `/station` (`(display)/station/page.tsx`, no sidebar, login required). Needs migration `016_stations_servers_teashop.sql` (shows a "run migration 016" notice and falls back to all items without it).
- Stations = distinct `menu_items.station` for the org (+ "All"); choice saved in localStorage `restos.station` (default: staff `station` → saved → first). No stations → empty state linking to /menu
- Shows today's `new`/`preparing` tickets' not-ready, non-void lines for the station. Lines with NULL station need no prep and are never shown (nor counted for ticket completion)
- **By item** (default): one tile per item name with pending total, oldest wait (amber > 5 min, red > 10 min), stepper, "Done N" / "Done all". **By order**: ticket cards, tap a line to toggle done
- Done is FIFO across tickets (`planDone`): whole lines get `is_ready`; a partly consumed line is split — its quantity is reduced and a new ready row (copy of the line, quantity N) is inserted, so totals never change
- Ticket rules (`settleTickets`, checked in the DB across all stations): all prep lines ready → `served` (+ `served_at`, fills `accepted_at`/`ready_at`) when `stationDoneAction = "served"` (tea shops), else `ready`; first line done on a `new` ticket → `preparing`
- Undo (toast action) sets the rows back to pending and restores ticket status; split rows stay as a separate pending row (no DELETE needed)
- Live: realtime on `kitchen_order_items` + `kitchen_orders` → debounced refetch, 15 s poll; new items highlight, optional beep (`restos.station.sound`), vibrate. Screen wake lock while open
- Logic `src/lib/stations.ts`; UI `src/components/station/` (`StationScreen` is presentational, data via props)

### Servers, tea-shop mode, mobile layout (migration 016)
Run `supabase/migrations/016_stations_servers_teashop.sql`: `organizations.business_type` (restaurant | tea_shop) + `station_done_action`, `menu_items.station`, `kitchen_order_items.station` (filled by trigger `set_kitchen_item_station` from the menu item name), `orders.server_id/server_name`, `staff.station`, `kitchen_orders.token_number`.
- **Roles**: `server` (waiter → `/waiter`: tables, add items, send to kitchen, "To serve" list; never bills) and `station` (tea master / station cook → `/station`). `ROLE_HOME` in `use-role.ts`; login redirects there; `RoleGuard` (`components/layout/role-guard.tsx`) bounces a role off screens it can't use. Login page has an Owner / Staff switch — staff first sign-up uses the invited email
- **Navigation**: one config in `src/lib/nav.ts` (`visibleNav`, `bottomTabs`, per business type `only` / `labelFor`) used by the sidebar and the mobile `BottomNav` (`components/layout/bottom-nav.tsx`, `lg:hidden`, 4 tabs + More → drawer). `main` reserves bottom padding on mobile
- **Tea-shop mode** (Settings → Organization → Business type, owner only): `/pos` renders `TeaCounter` (`components/pos/tea-counter.tsx`) — tap tiles, Cash/UPI, daily token number; items with a station go to that station, items without one are marked ready/served at billing. Tables, Kitchen, Recipes, Waste, Marketing, Reviews hidden
- **Restaurant POS on phones**: cart becomes a full-screen sheet opened from a sticky bottom bar
- Menu item form has a **Prep station** field (free text with suggestions)

### TV order display
Route `/display` (`(display)/display/page.tsx`, no sidebar, login required). Read-only: never writes to the DB.
- Columns **Received** (new) → **Preparing** (per-station chips from `kitchen_order_items.station` + `is_ready`; NULL station = "Kitchen") → **Ready — please collect** (biggest). Number = `token_number`, else digits of `order_number`; channel label/icon per tile (table name / Takeaway / DELIVERY)
- Data: `src/components/display/use-display-tickets.ts` — today's tickets (`select *` so it works before migration 016), void lines/cancelled/fully-voided dropped; realtime on `kitchen_orders` (outlet filter) + `kitchen_order_items` → 300 ms debounced refetch, 20 s poll. Served tickets this screen watched linger ~6 s as "Collected"; newly-ready tiles pulse 8 s (+ optional Web Audio chime)
- Moves between columns use the View Transitions API (`view-transition.ts`, unique `view-transition-name` per tile) with a CSS enter-animation fallback; all motion off under `prefers-reduced-motion`
- UI: `OrderStatusBoard` (`order-status-board.tsx`) is presentational (tickets via props); `OrderStatusScreen` wires `useOrg` + the hook. Settings popover (auto-hiding controls after 3 s idle): theme, text size S/M/L, hide Received, pickup-counter mode (takeaway + delivery only), chime, full screen ("Expand", cursor hidden when idle), Back to POS
- Themes (`display-themes.css`, CSS variables on `[data-display-theme]`): midnight, daylight, chalkboard, neon, masala, contrast. Saved in localStorage `restos.display.theme` (other settings: `restos.display.settings`); `?theme=<id>` in the URL overrides. Numerals sized in container-query units per column density, capped to fit 4 digits

### Tea Shop edition (₹250/month) — migration 017
- Plans, prices, included features and limits live in **`src/lib/plans.ts`** (`PLANS`, `planIdFor`, `limitMessage`, `monthlyItemsMessage`, `priceLabel`). Edition = `organizations.business_type`; plan = `organizations.plan`; `useOrg().planId`
  - **Tea Shop Free** (`tea_free`): ₹0, **250 items sold per calendar month** (a cup counts as one), 1 outlet, 2 logins, 15 menu items, 10 stock items. The tea counter shows a usage bar and blocks billing past the cap (fresh count each bill via `itemsSoldThisMonth`, `src/lib/usage.ts`; RPC `items_sold_this_month` from migration 021). Enforced in the browser only
  - **Tea Shop** (`tea_shop`, also any tea-shop org without `plan = 'tea_free'`): ₹250/mo + GST, unlimited sales, 1 outlet, 3 logins, 40 menu items, 25 stock items
  - **Restaurant** (`restaurant`): ₹400 per user per month + GST; user = active staff login (owner included) + pending invites. No other limits. Settings team invite shows the added cost
  - **Restaurant Free** (`resto_free`): ₹0, 1 outlet, 2 logins, 30 menu items, 20 stock items, 6 tables, **500 items sold per month**. Cap checked in POS (open tab, add round, quick pay), Take Orders (send) and `place_qr_order` (QR); tables limit on the Tables page. Browser-side except QR
  - **New owners choose** Tea shop or Restaurant on first sign-in (see Authentication & org setup); both start free. Switching edition later does not add sample dishes or tables
  - Settings → Organization → Plan (`business-type-card.tsx`) shows the four with a confirm dialog. Cancel plan (Privacy & Data) is hidden on the free plans. There is no payment system yet: plan changes and cancellations are recorded, money is collected by hand
- Limits enforced in: Settings team invite, Menu "add item", Stock "add item"
- Tea-shop nav: Dashboard, Counter, Tea Master (station), TV Display, Order History, **Stock & Recipes**, Menu, Settings. Inventory/Recipes/Suppliers/Reports/Franchise/Staff/Customers/Reviews/Marketing/Tables/Kitchen hidden (`only` in `nav.ts`; `RoleGuard` redirects)
- `/stock` (`(dashboard)/stock/page.tsx`): stock items (presets Milk, Tea powder, Coffee powder, Sugar, Dosa batter…; quick +/- buttons; low-stock warning) and per-menu-item recipes ("1 Masala Chai uses 120 ml milk + 4 g tea powder"), entered per serving or **by batch** ("10 litres milk + 200 g sugar makes 40 cups": per-cup amounts are worked out and saved; the batch size itself is not stored), "can make N", ingredient cost & margin. Uses the existing `ingredients` / `recipes` / `recipe_ingredients` tables
- Migration 017: `deduct_stock_for_order(order_id)` (kg↔g, litres↔ml; idempotent via `orders.stock_deducted_at`). Called by the tea counter after each bill. Restaurants still don't auto-deduct

---

## Legal, privacy and compliance (migration 020)
Run `supabase/migrations/020_privacy_compliance.sql`, then enable the **pg_cron** extension (Database → Extensions) and re-run the last block, so data retention runs every night. The pages work before it; forms show a fallback.
- **Company details**: `src/lib/legal.ts` `COMPANY` has `[...]` placeholders. While any is unfilled, `LEGAL_DRAFT` shows an amber Draft note on every legal page. Also holds `TERMS_VERSION` / `PRIVACY_VERSION` (bump to make every user accept again), `BILLING` copy, `RETENTION` (must match `apply_data_retention()`), `SUBPROCESSORS`, `COOKIES`
- **Public pages** (in middleware `isPublic`; `LegalPage` wrapper in `src/components/legal/legal-page.tsx`): `/privacy`, `/terms`, `/refunds`, `/cookies`, `/subprocessors`, `/licenses` (fonts, photos, every npm licence from `src/lib/oss-notices.json`; regenerate with `npm run licenses` after changing dependencies), `/privacy/request` (guest data requests; `?t=<table uuid>` ties it to the restaurant; linked from the QR checkout)
- **Cookies**: only essential ones plus `restos_edition` (preference). `CookieBanner` (root layout; hidden on /display and /station) and `src/lib/consent.ts`; `restos_edition` is set only after consent. Any future analytics must check `hasConsent("analytics")` first and be added to `COOKIES` and the subprocessor list
- **Acceptance**: signup has an unticked "I agree" checkbox (required); versions go into user metadata and `legal_acceptances` (`src/lib/acceptance.ts`). `TermsGate` (app shell) makes anyone without the current versions accept or sign out (covers Google sign-up)
- **Settings → Privacy & Data** (`src/components/settings/privacy-section.tsx`): JSON export, guest requests with due dates (30 days), erase a guest by phone (`erase_customer` RPC), cancel plan / close account (recorded in `privacy_requests`; billing is manual, so act on them by hand), retention table, accepted terms
- **Marketing consent**: `customers.marketing_opt_in` (default false). Restos sends no marketing email/SMS; the guest form's "Stop marketing messages" sets opt-out at once via `submit_privacy_request`
- **robots.txt** (`src/app/robots.ts`) blocks AI training crawlers and app routes. Security headers in `next.config.ts` (no CSP yet)
- Settings Taxes / Notifications are marked "Coming soon" (they never saved); Integrations no longer shows a fake "Stripe connected"
- Prices always show "+ GST" and the monthly auto-renewal; Restaurant is "Price on request"; switching edition asks first

## Abuse and DDoS protection (migration 021)
- Network floods: Vercel's built-in DDoS mitigation; most pages are static and served from its CDN. Extra rules (rate limits, Attack Challenge Mode, BotID) are set in the Vercel dashboard, not in code
- Middleware skips the Supabase auth call on public routes (`isPublicPath`), so floods of the marketing, legal or QR pages cost no auth requests
- Image optimizer only accepts images from our own Supabase host (from `NEXT_PUBLIC_SUPABASE_URL`) and Unsplash, with a short list of sizes
- QR orders: `place_qr_order(table, items, name, phone, note)` (SECURITY DEFINER, anon) writes the order, items, kitchen ticket, table status and session in one go, takes prices from `menu_items`, and rate-limits 5 orders per table and 60 per outlet per 10 minutes. Migration 021 drops every anonymous insert/update policy. Migration 022 replaces this function (tabs, tokens); the QR page needs 022
- Anonymous reads left: menu, categories, tables, outlets (needed by the QR page). Sign-up abuse is limited by Supabase Auth rate limits; turn on CAPTCHA in Supabase Auth to stop bot sign-ups

## QR ordering, live order status and loyalty (migration 022)
Run `supabase/migrations/022_qr_tabs_loyalty.sql` after 021.
- `place_qr_order` now adds the round to the table's open **draft** tab (same outlet + table number) or opens one, so the POS bills QR food like any tab and credits points. Phones are stored as the last 10 digits (`phone10()`); the tab keeps the first guest's name/phone. Free plans' monthly cap is enforced here. Returns a private `token`
- `qr_order_tokens` (no anon access) links tokens to orders/tickets; purged after 30 days (pg_cron if enabled). Rate limits count tokens (5 per table, 60 per outlet, 10 min)
- RPCs for anon: `qr_table_info(table)` (restaurant name/logo, outlet, loyalty rules), `qr_my_orders(tokens[])` (kitchen status, items with ready flags, round and tab totals, paid/open, points = floor(tab total) when a phone is on the tab, the customer's balance and tier), `qr_set_phone(token, phone, name)` (add a phone to an unpaid tab with none)
- Points are awarded only by the POS at checkout (1 per ₹1, `finaliseBill`): loading a tab with a phone looks the guest up (last-10-digit match), and a phone without a name creates the customer as `Guest 1234`
- Guest UI: `(guest)/order/[tableId]/page.tsx` with bottom tabs Menu | My orders | Rewards; components in `src/components/guest/` (`menu-view`, `cart-sheet`, `orders-view`, `rewards-view`). Tokens are kept in localStorage `restos.qr.orders` (`src/lib/guest-orders.ts`, `useGuestOrders` polls every 8 s while a tab is open and the page is visible); last name/phone in `restos.qr.guest`. Before 022 the page says table ordering is not switched on

## Token alerts (migration 023)
How a customer learns their token and hears it is ready. Run `supabase/migrations/023_token_alerts.sql` after 022; for automatic messages and webhooks also enable the **pg_net** extension. Settings → **Token alerts** (`src/components/settings/token-alerts-section.tsx`, owner only) saves `organizations.token_alerts` (shape and defaults in `src/lib/token-alerts.ts`, `readAlerts`; on `useOrg().tokenAlerts`; the page reloads after saving)
- **Printed slip**: off / Print button / print every bill, 58 or 80 mm. `TokenSlip` + `printTokenSlip()` (`src/components/pos/token-slip.tsx`) portal a slip into `body` and print only it (`body.printing-slip` rules in `globals.css`). Browsers always show the print dialog unless Chrome runs with `--kiosk-printing`
- **Phone tracker**: the tea counter calls `issue_order_token(ko, phone)` after each bill (a `qr_order_tokens` row; also saves the phone on the ticket) and shows a QR of `/t/<token>` (also on the slip). `(guest)/t/[token]/page.tsx` (public in middleware) polls `qr_my_orders` every 5 s; "Beep me" unlocks Web Audio, asks for notifications and a wake lock; on ready it beeps, vibrates, notifies and turns green. Tea shops' `served` (station done) counts as ready (`done_action`)
- **WhatsApp tap-to-send** (wa.me, free): "WhatsApp token" on the counter's token card; "WhatsApp ready" toast on the station screen after Done and a button on ready tickets in the service queue (needs a phone on the ticket)
- **Automatic WhatsApp / SMS**: Meta WhatsApp Cloud API (template messages: token template {{1}} token {{2}} shop {{3}} link; ready template {{1}} {{2}}) or MSG91 Flow (`##token##`, `##restaurant##`, `##link##`). Keys go to `notify_secrets` via `set_notify_secrets` (no browser can read them; `notify_secret_status` says which are saved and whether pg_net is on)
- **Webhook / pager**: POST JSON `{event: order.token|order.ready, token_number, order_number, status, restaurant, outlet, source, tracker_url, at}` (+ phone if allowed), header `X-Restos-Signature: sha256=<HMAC>` when a secret is saved
- Sending happens in the database: triggers `token_alert` (insert on `qr_order_tokens`, skipped for tickets already served at billing) and `ready_alert` (kitchen_orders new/preparing → ready/served) call `restos_notify`, which uses `restos_http` (pg_net, never raises). Every send is logged once per ticket/event/channel in `notify_log` (shown under "Recently sent"). `notify_test(channel, phone)` is the Settings test button (10 per 10 minutes)
- Not yet: restaurant POS takeaway bills don't issue tokens or slips (QR orders do get alerts)

## Franchise module
Run `supabase/migrations/014_franchise.sql` first (the page shows a "run migration 014" state until then).
- Lifecycle: **lead** (enquiry → qualified → interview → discovery day/site → proposal & FDD → signed → onboarding; plus on hold / rejected) → **interview scorecard** (5 criteria × 1–5 + recommendation) → **franchisee** (legal entity) + **locations** + **agreement** (fee, royalty %, ad fund %, deposit, term, expiry, renewal) → **onboarding checklist** (27 tasks in 9 phases from `ONBOARDING_TEMPLATE`, due dates counted back from target opening) → **network monitoring** (monthly sales, royalty invoices, audits, alerts)
- Tables: `franchise_leads`, `franchise_lead_activities`, `franchise_interviews`, `franchisees`, `franchise_locations` (optional `outlet_id` → sales come from real `orders`; otherwise `franchise_sales_reports`), `franchise_agreements`, `franchise_onboarding_tasks`, `franchise_sales_reports`, `franchise_royalty_invoices`, `franchise_audits`. Enums are CHECK constraints; every table has `is_demo`
- `src/lib/franchise.ts` — types, constants, calculations (`computeInvoice` = royalty + ad fund + 18% GST, `auditOverall`/`auditResult`, `suggestLeadScore`, `invoiceStatus` = sent past due → overdue), `loadFranchiseData(orgId)` (one fetch of everything + POS aggregation), CRUD, `generateRoyaltyInvoices`
- `src/lib/franchise-sample.ts` — `loadFranchiseSample` / `removeFranchiseSample` (10 leads, 6 franchisees, 6 locations, 7 months sales, invoices, audits; all `is_demo`). Buttons in the Franchise topbar
- Routes: `/franchise` (tabs Overview | Pipeline | Franchisees | Onboarding | Royalties | Audits) and `/franchise/[id]` (franchisee profile: locations, agreements, checklist, invoices, audits, monthly + daily POS sales)
- UI in `src/components/franchise/` — `use-franchise-data.ts` (loader + `today` state clock, passed as `ctx`), `metrics.ts` (KPIs, alerts, per-location summaries), `charts.tsx` (recharts, `--series-*` colours), one file per tab/dialog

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
NEXT_PUBLIC_SITE_URL=https://restaurant-os-eosin-seven.vercel.app   # QR codes default to this
NEXT_PUBLIC_UNSPLASH_ACCESS_KEY=...   # optional: menu photo search (credits photographers per Unsplash rules)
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

### Marketing site (`/`, `/tea-shop`, `/restaurant`)
- `/` (`src/app/page.tsx`) asks "What are you running?" with two panels (Tea shop / Restaurant, stills from `chooser-visual.tsx`). The edition page sets cookie `restos_edition` (`remember-edition.tsx`); `/` redirects a returning visitor to `EDITION_PATH[cookie]`, and `/?choose` always shows the question (the logo links there). All three routes are public in middleware
- `/tea-shop` and `/restaurant` render `EditionPage` (`edition-page.tsx`): `SiteHeader` with the Tea shop | Restaurant switch (`site-chrome.tsx`), `Story`, `Snapshots` (`snapshots.tsx`, "Inside Restos": Stock alerts, Recipes / Items left to sell "can make", and Franchise (restaurant only), rebuilt with sample data next to ingredient photos in `public/landing/`, free Unsplash photos), `Editions focus=` (the visitor's edition leads the pricing band), `RestaurantBento edition=` (`#features`: the restaurant page's feature list; on the tea shop page the "It grows with you" way up), CTA, footer
- Palette scoped by the `.landing` class in `globals.css` (neutral paper, graphite `charcoal`, one deep green accent; `--color-paper*`, `--color-forest*`). No eyebrow labels above headings
- Scroll story (`story.tsx`) is edition-aware: words, rail steps, hero facts, hero photo and floating callout cards in `story-content.ts`; screens per device in `device-screens.ts`. Scene 0 is the hero: a real food photo and three cards from real screens around the phone (`hero-scene.tsx`), which slide away as the phone straightens. Tea shop: token 47 goes counter phone, tea master tablet, TV, stock, laptop (`screens.tsx`). Restaurant: Table 4 goes waiter phone, kitchen display, floor + bill on the TV, review QR, outlets on the laptop (`screens-restaurant.tsx`). Timeline helpers in `timeline.ts`; devices follow a `useSpring`-smoothed scroll MotionValue
- Device frames (`devices.tsx`) are drawn to look like the hardware: titanium phone with Dynamic Island, status bar, side buttons and home indicator; space grey tablet; thin-bezel TV on a pedestal; aluminium laptop with notch. Same fixed design sizes as before (phone 250x520)
- Snapshots sit in browser windows (traffic lights, `app.restos.in/...` address bar) with a small scroll parallax (`Parallax` in `reveal.tsx`). Reduced motion: story scenes stacked and finished
