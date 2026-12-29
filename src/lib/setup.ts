import { createClient } from "@/lib/supabase/client";

import type { Edition } from "@/lib/plans";

const nameFrom = (email: string) => email.split("@")[0].replace(/[^a-zA-Z0-9]/g, " ");

/** A pending invitation for this email? Join that organization. Returns true if joined. */
export async function joinInvitation(userId: string, email: string): Promise<boolean> {
  const supabase = createClient();
  const displayName = nameFrom(email);

  // ── Check for a pending invitation first ──────────────────────────
  const { data: invitation } = await supabase
    .from("invitations")
    .select("*")
    .eq("email", email)
    .is("accepted_at", null)
    .gte("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (invitation) {
    // Join the existing org as an invited staff member
    await supabase.from("staff").insert({
      id: userId,
      organization_id: invitation.organization_id,
      outlet_id: invitation.outlet_id,
      name: displayName || "Staff",
      role: invitation.role,
      email,
    });
    await supabase
      .from("invitations")
      .update({ accepted_at: new Date().toISOString() })
      .eq("id", invitation.id);
    return true;
  }
  return false;
}

/**
 * New owner, after they pick what they run: a Tea Shop Free or Restaurant Free organization
 * with a small starter menu that fits the free limits (src/lib/plans.ts).
 */
export async function createOrganization(userId: string, email: string, edition: Edition, businessName?: string) {
  const supabase = createClient();
  const displayName = nameFrom(email);
  const tea = edition === "tea_shop";
  const name = businessName?.trim().slice(0, 80) || (tea ? "My Tea Shop" : "My Restaurant");

  // 1. Organization
  const { data: org, error: orgErr } = await supabase
    .from("organizations")
    .insert({ name, plan: tea ? "tea_free" : "resto_free", currency: "INR", timezone: "Asia/Kolkata" })
    .select()
    .single();
  if (orgErr || !org) { console.error("org insert failed", orgErr); throw new Error(orgErr?.message ?? "Could not create your business"); }

  // 2. Outlet
  const { data: outlet, error: outErr } = await supabase
    .from("outlets")
    .insert({ organization_id: org.id, name: tea ? "Main counter" : "Main", status: "active" })
    .select()
    .single();
  if (outErr || !outlet) { console.error("outlet insert failed", outErr); throw new Error(outErr?.message ?? "Could not create your outlet"); }

  // 3. Staff (owner)
  await supabase.from("staff").insert({
    id: userId,
    organization_id: org.id,
    outlet_id: outlet.id,
    name: displayName || "Owner",
    role: "owner",
    email,
  });

  // Tea shop: needs migration 016 for business_type; without it, Restaurant Free
  if (tea) {
    const { error: teaErr } = await supabase.from("organizations")
      .update({ business_type: "tea_shop", station_done_action: "served" })
      .eq("id", org.id);
    if (!teaErr) {
      await seedTeaShopMenu(supabase, org.id);
      await seedLoyalty(supabase, org.id);
      return;
    }
    await supabase.from("organizations").update({ plan: "resto_free" }).eq("id", org.id);
  }

  // 4. Menu categories
  const { data: cats } = await supabase
    .from("menu_categories")
    .insert([
      { organization_id: org.id, name: "Starters & Snacks", sort_order: 1 },
      { organization_id: org.id, name: "Curries & Mains", sort_order: 2 },
      { organization_id: org.id, name: "Biryanis & Rice", sort_order: 3 },
      { organization_id: org.id, name: "Breads", sort_order: 4 },
      { organization_id: org.id, name: "Desserts", sort_order: 5 },
      { organization_id: org.id, name: "Beverages", sort_order: 6 },
    ])
    .select();

  if (cats && cats.length === 6) {
    const [c1, c2, c3, c4, c5, c6] = cats;

    // 5. Menu items
    await supabase.from("menu_items").insert(fourPerCategory([
      // Starters
      { organization_id: org.id, category_id: c1.id, item_code: 101, name: "Veg Samosa", description: "Crispy pastry stuffed with spiced potato and peas, served with mint chutney (2 pcs)", price: 80, image_url: "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c1.id, item_code: 102, name: "Paneer Tikka", description: "Tandoor-roasted cottage cheese cubes marinated in yoghurt and spices, served with green chutney", price: 280, image_url: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c1.id, item_code: 103, name: "Chicken Tikka", description: "Tender chicken pieces marinated overnight in spices, cooked in a clay tandoor", price: 320, image_url: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c1.id, item_code: 104, name: "Hara Bhara Kabab", description: "Pan-fried patties of spinach, green peas, and paneer, with mint yoghurt dip (3 pcs)", price: 220, image_url: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c1.id, item_code: 105, name: "Chicken Seekh Kebab", description: "Minced chicken mixed with aromatic herbs, threaded on skewers, grilled in tandoor (3 pcs)", price: 340, image_url: "https://images.unsplash.com/photo-1529694157872-4e0c0f3b238b?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c1.id, item_code: 106, name: "Crispy Veg Spring Roll", description: "Golden-fried rolls stuffed with julienned vegetables and noodles, served with sweet chilli sauce", price: 160, image_url: "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c1.id, item_code: 107, name: "Tomato Shorba", description: "Chef's signature tomato and lentil soup, tempered with mustard and curry leaves", price: 120, image_url: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=400&h=280&q=80" },
      // Mains
      { organization_id: org.id, category_id: c2.id, item_code: 201, name: "Butter Chicken", description: "Tender chicken in a velvety tomato-cream sauce with aromatic spices — our signature dish", price: 360, image_url: "https://images.unsplash.com/photo-1588166524941-3bf1a9d4d904?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c2.id, item_code: 202, name: "Dal Makhani", description: "Black lentils slow-cooked overnight with tomatoes, cream, and butter — a Punjabi classic", price: 240, image_url: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c2.id, item_code: 203, name: "Paneer Butter Masala", description: "Soft paneer cubes simmered in a rich, mildly spiced tomato-butter gravy", price: 300, image_url: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c2.id, item_code: 204, name: "Mutton Rogan Josh", description: "Kashmiri-style slow-braised mutton in a bold, aromatic red gravy", price: 480, image_url: "https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c2.id, item_code: 205, name: "Palak Paneer", description: "Cottage cheese in a smooth, mildly spiced spinach gravy", price: 270, image_url: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c2.id, item_code: 206, name: "Goan Fish Curry", description: "Coastal fish curry in a tangy coconut-based gravy with kokum", price: 400, image_url: "https://images.unsplash.com/photo-1519984388953-d2406bc725e1?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c2.id, item_code: 207, name: "Chicken Kadai", description: "Chicken pieces with capsicum and tomatoes, cooked in a wok with whole spices", price: 340, image_url: "https://images.unsplash.com/photo-1627662168223-7df99068099a?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c2.id, item_code: 208, name: "Chole Bhature", description: "Spiced chickpea curry served with two fluffy deep-fried bhature", price: 180, image_url: "https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      // Biryanis
      { organization_id: org.id, category_id: c3.id, item_code: 301, name: "Chicken Dum Biryani", description: "Fragrant basmati rice layered with marinated chicken, slow-cooked in the dum style with saffron", price: 380, image_url: "https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c3.id, item_code: 302, name: "Veg Dum Biryani", description: "Seasonal vegetables and paneer layered with aromatic basmati, cooked dum style", price: 280, image_url: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c3.id, item_code: 303, name: "Mutton Biryani", description: "Slow-cooked mutton with caramelised onions and whole spices, on a bed of aged basmati", price: 480, image_url: "https://images.unsplash.com/photo-1633945274417-dd80eb4e0e8a?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c3.id, item_code: 304, name: "Jeera Rice", description: "Basmati rice tempered with cumin, ghee, and whole spices", price: 120, image_url: "https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c3.id, item_code: 305, name: "Steamed Basmati Rice", description: "Plain boiled long-grain basmati rice", price: 80, image_url: "https://images.unsplash.com/photo-1536304993881-ff86e0c9b4b2?auto=format&fit=crop&w=400&h=280&q=80" },
      // Breads
      { organization_id: org.id, category_id: c4.id, item_code: 401, name: "Butter Naan", description: "Leavened flatbread, baked in tandoor and finished with butter", price: 50, image_url: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c4.id, item_code: 402, name: "Garlic Naan", description: "Tandoor-baked naan topped with minced garlic and fresh coriander", price: 60, image_url: "https://images.unsplash.com/photo-1611532736597-de2d4265fba3?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c4.id, item_code: 403, name: "Tandoori Roti", description: "Whole wheat flatbread baked directly on the tandoor walls", price: 35, image_url: "https://images.unsplash.com/photo-1567337710282-00832b415979?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c4.id, item_code: 404, name: "Laccha Paratha", description: "Multi-layered whole wheat flatbread, flaky and buttery", price: 65, image_url: "https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=400&h=280&q=80" },
      // Desserts
      { organization_id: org.id, category_id: c5.id, item_code: 501, name: "Gulab Jamun", description: "Soft milk-solid dumplings soaked in rose-flavoured sugar syrup, served warm (2 pcs)", price: 120, image_url: "https://images.unsplash.com/photo-1606923829579-0cb981a83e2e?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c5.id, item_code: 502, name: "Gajar Halwa", description: "Slow-cooked grated carrot dessert with ghee, milk, and cardamom, topped with nuts", price: 140, image_url: "https://images.unsplash.com/photo-1601303516534-bf4d098d4d06?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c5.id, item_code: 503, name: "Kheer", description: "Creamy rice pudding simmered in full-fat milk with saffron, cardamom, and rose water", price: 110, image_url: "https://images.unsplash.com/photo-1612203985729-70726954388c?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c5.id, item_code: 504, name: "Kulfi Falooda", description: "Traditional Indian ice cream on a bed of soaked basil seeds, rose syrup, and vermicelli", price: 160, image_url: "https://images.unsplash.com/photo-1567621048888-394bda4de77f?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      // Beverages
      { organization_id: org.id, category_id: c6.id, item_code: 601, name: "Sweet Lassi", description: "Thick chilled yoghurt drink blended with sugar and rose water", price: 100, image_url: "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=400&h=280&q=80", is_popular: true },
      { organization_id: org.id, category_id: c6.id, item_code: 602, name: "Masala Chaas", description: "Spiced buttermilk with roasted cumin, ginger, and coriander", price: 80, image_url: "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c6.id, item_code: 603, name: "Masala Chai", description: "Spiced Indian tea brewed with ginger, cardamom, and full-cream milk", price: 60, image_url: "https://images.unsplash.com/photo-1561047028-3f5f807af26a?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c6.id, item_code: 604, name: "Mango Lassi", description: "Fresh mango blended with thick yoghurt, chilled and slightly sweetened", price: 120, image_url: "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c6.id, item_code: 605, name: "Mango Panna", description: "Traditional raw mango cooler with cumin, mint, and black salt", price: 110, image_url: "https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=400&h=280&q=80" },
      { organization_id: org.id, category_id: c6.id, item_code: 606, name: "Cold Coffee", description: "Strong cold brew blended with chilled milk and ice cream", price: 160, image_url: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=400&h=280&q=80" },
    ]));
  }

  // 6. Restaurant tables (6 = the Restaurant Free limit)
  await supabase.from("restaurant_tables").insert([
    { outlet_id: outlet.id, number: "T1", section: "Main", capacity: 2 },
    { outlet_id: outlet.id, number: "T2", section: "Main", capacity: 4 },
    { outlet_id: outlet.id, number: "T3", section: "Main", capacity: 4 },
    { outlet_id: outlet.id, number: "T4", section: "Main", capacity: 6 },
    { outlet_id: outlet.id, number: "T5", section: "Main", capacity: 2 },
    { outlet_id: outlet.id, number: "T6", section: "Main", capacity: 4 },
  ]);

  await seedLoyalty(supabase, org.id);
}

type Sb = ReturnType<typeof createClient>;

/** The starter dishes, cut to 4 per category so they fit Restaurant Free (30 menu items) */
function fourPerCategory<T extends { category_id: string }>(rows: T[]): T[] {
  const seen: Record<string, number> = {};
  return rows.filter(r => (seen[r.category_id] = (seen[r.category_id] ?? 0) + 1) <= 4);
}

/** A small starter menu that fits Tea Shop Free (15 menu items): tea and coffee go to the Tea station */
async function seedTeaShopMenu(supabase: Sb, orgId: string) {
  const { data: cats } = await supabase.from("menu_categories").insert([
    { organization_id: orgId, name: "Tea", sort_order: 1 },
    { organization_id: orgId, name: "Coffee", sort_order: 2 },
    { organization_id: orgId, name: "Snacks", sort_order: 3 },
  ]).select();
  if (!cats || cats.length !== 3) return;
  const byName = Object.fromEntries(cats.map(c => [c.name as string, c.id as string]));
  const item = (cat: string, code: number, name: string, price: number, station: string | null, popular = false) =>
    ({ organization_id: orgId, category_id: byName[cat], item_code: code, name, price, station, is_popular: popular });
  await supabase.from("menu_items").insert([
    item("Tea", 101, "Masala Chai", 20, "Tea", true),
    item("Tea", 102, "Ginger Tea", 20, "Tea"),
    item("Tea", 103, "Lemon Tea", 15, "Tea"),
    item("Tea", 104, "Green Tea", 25, "Tea"),
    item("Coffee", 201, "Filter Coffee", 25, "Tea", true),
    item("Coffee", 202, "Black Coffee", 20, "Tea"),
    item("Snacks", 301, "Bun Butter", 30, null),
    item("Snacks", 302, "Samosa", 15, null),
    item("Snacks", 303, "Osmania Biscuit", 10, null),
    item("Snacks", 304, "Vada Pav", 25, null),
  ]);
}

async function seedLoyalty(supabase: Sb, orgId: string) {
  const org = { id: orgId };
  // 7. Loyalty config
  await supabase.from("loyalty_config").insert({
    organization_id: org.id,
    points_per_rupee: 1,
    redemption_threshold: 500,
    redemption_value: 50,
    points_expiry_days: 365,
    referral_bonus: 200,
    birthday_multiplier: 2.0,
  });

  // 8. Loyalty tiers
  await supabase.from("loyalty_tiers").insert([
    { organization_id: org.id, name: "bronze",   label: "Bronze",   min_points: 0,     multiplier: 1.0,  sort_order: 1, perks: ["Birthday discount 10%", "Early access to specials"] },
    { organization_id: org.id, name: "silver",   label: "Silver",   min_points: 1000,  multiplier: 1.25, sort_order: 2, perks: ["1.25× point multiplier", "Birthday discount 15%", "Priority seating"] },
    { organization_id: org.id, name: "gold",     label: "Gold",     min_points: 5000,  multiplier: 1.5,  sort_order: 3, perks: ["1.5× point multiplier", "Birthday dessert on us", "Free delivery", "Exclusive tastings"] },
    { organization_id: org.id, name: "platinum", label: "Platinum", min_points: 15000, multiplier: 2.0,  sort_order: 4, perks: ["2× point multiplier", "Free birthday meal", "Dedicated account manager", "Chef's table access"] },
  ]);
}
