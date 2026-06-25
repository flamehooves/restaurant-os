import { createClient } from "@/lib/supabase/client";

const DEMO_CUSTOMERS = [
  { name: "Priya Sharma", phone: "9876543210", email: "priya.sharma@gmail.com" },
  { name: "Rahul Verma", phone: "9812345678", email: "rahul.v@yahoo.com" },
  { name: "Anita Nair", phone: "9900112233", email: "anita.nair@outlook.com" },
  { name: "Vikram Singh", phone: "9765432109", email: "vikram.singh@gmail.com" },
  { name: "Sunita Patel", phone: "9823456789", email: null },
  { name: "Arjun Mehta", phone: "9711223344", email: "arjun.m@gmail.com" },
  { name: "Deepika Joshi", phone: "9988776655", email: "deepika.j@gmail.com" },
  { name: "Karan Kapoor", phone: "9645321098", email: null },
  { name: "Meera Iyer", phone: "9734567890", email: "meera.iyer@gmail.com" },
  { name: "Suresh Bose", phone: "9587654321", email: "suresh.bose@gmail.com" },
  { name: "Kavitha Reddy", phone: "9456789012", email: null },
  { name: "Amit Gupta", phone: "9321456789", email: "amit.gupta@hotmail.com" },
];

const DEMO_ITEM_NAMES = [
  { name: "Butter Chicken", price: 360 },
  { name: "Dal Makhani", price: 240 },
  { name: "Chicken Dum Biryani", price: 380 },
  { name: "Paneer Tikka", price: 280 },
  { name: "Butter Naan", price: 50 },
  { name: "Garlic Naan", price: 60 },
  { name: "Gulab Jamun", price: 120 },
  { name: "Masala Chai", price: 60 },
  { name: "Mango Lassi", price: 120 },
  { name: "Chole Bhature", price: 180 },
];

const TABLE_NAMES = ["T1", "T2", "T3", "T4", "T5", "B1", "P1"];
const PAYMENT_METHODS = ["cash", "card", "upi"];
const CASHIER_NAMES = ["Alex Morgan", "Sam Wilson", "Riya Patel"];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(randomInt(10, 22), randomInt(0, 59), 0, 0);
  return d.toISOString();
}

export async function loadDemoData(orgId: string, outletId: string) {
  const sb = createClient();

  // Insert demo customers
  const { data: customers } = await sb
    .from("customers")
    .insert(
      DEMO_CUSTOMERS.map(c => ({
        organization_id: orgId,
        ...c,
        loyalty_points: randomInt(50, 8000),
        total_spend: randomInt(500, 25000),
        visit_count: randomInt(1, 30),
        tier: randomFrom(["bronze", "silver", "gold", "platinum"]) as string,
        joined_at: daysAgo(randomInt(30, 365)),
        last_visit_at: daysAgo(randomInt(0, 14)),
        is_demo: true,
      }))
    )
    .select();

  if (!customers?.length) return;

  // Insert 25 demo orders
  const orders = [];
  for (let i = 0; i < 25; i++) {
    const customer = randomFrom(customers);
    const itemCount = randomInt(1, 4);
    const items = Array.from({ length: itemCount }, () => randomFrom(DEMO_ITEM_NAMES));
    const subtotal = items.reduce((s, it) => s + it.price * 1, 0);
    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + tax;
    const createdAt = daysAgo(randomInt(0, 30));

    orders.push({
      customer,
      items,
      subtotal,
      tax,
      total,
      createdAt,
    });
  }

  for (const o of orders) {
    const orderNum = `ORD-DEMO-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
    const { data: order } = await sb
      .from("orders")
      .insert({
        outlet_id: outletId,
        order_number: orderNum,
        type: "dine_in",
        status: "completed",
        table_number: randomFrom(TABLE_NAMES),
        customer_id: o.customer.id,
        customer_name: o.customer.name,
        customer_phone: o.customer.phone,
        source: randomFrom(["pos", "qr"]) as string,
        subtotal: o.subtotal,
        tax_amount: o.tax,
        total: o.total,
        payment_status: "paid",
        payment_method: randomFrom(PAYMENT_METHODS),
        cashier_name: randomFrom(CASHIER_NAMES),
        created_at: o.createdAt,
        is_demo: true,
      })
      .select()
      .single();

    if (order) {
      await sb.from("order_items").insert(
        o.items.map(item => ({
          order_id: order.id,
          name: item.name,
          quantity: 1,
          unit_price: item.price,
          total: item.price,
        }))
      );
    }
  }
}

export async function removeDemoData(orgId: string, outletId: string) {
  const sb = createClient();
  // Delete demo orders first (cascade removes order_items)
  await sb.from("orders").delete().eq("outlet_id", outletId).eq("is_demo", true);
  // Delete demo customers
  await sb.from("customers").delete().eq("organization_id", orgId).eq("is_demo", true);
}

export async function hasDemoData(orgId: string): Promise<boolean> {
  const sb = createClient();
  const { count } = await sb
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("is_demo", true);
  return (count ?? 0) > 0;
}
