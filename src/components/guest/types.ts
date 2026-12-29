export interface CartItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  imageUrl?: string;
  /** "Less spicy", "no onion": goes to the kitchen with this dish */
  notes?: string;
}

export interface MenuItemRow {
  id: string;
  category_id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  item_code: number;
  is_popular?: boolean;
  is_available?: boolean;
}

export interface CategoryRow { id: string; name: string; sort_order?: number }

/** What the top of the QR page shows (qr_table_info, migration 022; or a fallback) */
export interface TableHeader {
  tableId: string;
  table: string;
  outletId: string;
  outlet: string | null;
  orgId: string;
  name: string;
  logo: string | null;
  loyalty: { redeem_at: number; redeem_value: number } | null;
}

export const TAX_RATE = 0.05;
