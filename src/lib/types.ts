export type UserRole =
  | 'super_admin'
  | 'restaurant_owner'
  | 'franchise_owner'
  | 'outlet_manager'
  | 'cashier'
  | 'inventory_manager'
  | 'accountant'
  | 'staff';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  currency: string;
  timezone: string;
  plan: 'starter' | 'growth' | 'enterprise';
  createdAt: Date;
}

export interface Franchise {
  id: string;
  organizationId: string;
  name: string;
  ownerId: string;
  ownerName: string;
  feeType: 'percentage' | 'fixed';
  feeValue: number;
  outletCount: number;
  status: 'active' | 'inactive';
  joinedAt: Date;
  monthlyRevenue: number;
  pendingFee: number;
}

export interface Outlet {
  id: string;
  organizationId: string;
  franchiseId?: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  status: 'active' | 'inactive' | 'temporarily_closed';
  managerId?: string;
  managerName?: string;
  type: 'company_owned' | 'franchise';
  seatingCapacity: number;
  openTime: string;
  closeTime: string;
  createdAt: Date;
  monthlyRevenue?: number;
}

export interface User {
  id: string;
  organizationId: string;
  outletId?: string;
  outletName?: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  avatar?: string;
  phone?: string;
  joinedAt: Date;
  lastActive?: Date;
  shift?: string;
}

export interface MenuCategory {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
}

export interface MenuItem {
  id: string;
  organizationId: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description?: string;
  basePrice: number;
  taxRate: number;
  isActive: boolean;
  isAvailable: boolean;
  preparationTime: number;
  imageEmoji?: string;
  imageUrl?: string;
  itemCode: number;
  tags?: string[];
  variants?: ItemVariant[];
  addons?: ItemAddon[];
}

export interface ItemVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ItemAddon {
  id: string;
  name: string;
  price: number;
  isRequired: boolean;
}

export interface Ingredient {
  id: string;
  organizationId: string;
  name: string;
  unit: string;
  category: string;
  reorderLevel: number;
  currentStock: number;
  costPerUnit: number;
  supplierId?: string;
  supplierName?: string;
  lastRestocked?: Date;
  status: 'ok' | 'low' | 'critical' | 'out_of_stock';
}

export interface StockBatch {
  id: string;
  ingredientId: string;
  ingredientName: string;
  outletId: string;
  outletName: string;
  quantity: number;
  remainingQuantity: number;
  unit: string;
  purchaseDate: Date;
  expiryDate?: Date;
  costPerUnit: number;
  supplierId: string;
  supplierName: string;
  purchaseOrderId: string;
  batchNumber: string;
  ageInDays: number;
  agingBucket: '0-7' | '8-15' | '16-30' | '30+';
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  recommendation: 'monitor' | 'discount' | 'transfer' | 'dispose';
}

export interface Supplier {
  id: string;
  organizationId: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  paymentTerms: string;
  status: 'active' | 'inactive';
  totalOrders: number;
  totalSpend: number;
  lastOrderDate?: Date;
  rating: number;
  onTimeDeliveryRate: number;
}

export interface PurchaseOrder {
  id: string;
  organizationId: string;
  outletId: string;
  outletName: string;
  supplierId: string;
  supplierName: string;
  orderNumber: string;
  status: 'draft' | 'sent' | 'confirmed' | 'received' | 'partially_received' | 'cancelled';
  items: PurchaseOrderItem[];
  totalAmount: number;
  orderedAt: Date;
  expectedDelivery?: Date;
  receivedAt?: Date;
  notes?: string;
  invoiceNumber?: string;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
}

export interface PurchaseOrderItem {
  id: string;
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  receivedQuantity?: number;
}

export interface SalesOrder {
  id: string;
  outletId: string;
  orderNumber: string;
  type: 'dine_in' | 'takeaway' | 'delivery';
  status: 'pending' | 'in_progress' | 'ready' | 'completed' | 'cancelled';
  tableId?: string;
  tableNumber?: string;
  items: SalesOrderItem[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  tip: number;
  total: number;
  paymentMethod?: 'cash' | 'card' | 'upi' | 'wallet';
  paymentStatus: 'pending' | 'paid' | 'refunded';
  cashierId: string;
  cashierName: string;
  customerName?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface SalesOrderItem {
  id: string;
  menuItemId: string;
  name: string;
  variant?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  notes?: string;
}

export interface TableRecord {
  id: string;
  outletId: string;
  number: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  currentOrderId?: string;
  section?: string;
}

export interface Alert {
  id: string;
  organizationId: string;
  outletId?: string;
  outletName?: string;
  type:
    | 'low_stock'
    | 'aging_stock'
    | 'expiry'
    | 'sales_drop'
    | 'high_wastage'
    | 'franchise_payment'
    | 'daily_closing';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  entityId?: string;
}

export interface Shift {
  id: string;
  outletId: string;
  userId: string;
  userName: string;
  date: Date;
  startTime: string;
  endTime?: string;
  status: 'scheduled' | 'active' | 'completed' | 'absent';
  openingCash?: number;
  closingCash?: number;
  totalSales?: number;
  ordersCount?: number;
}

export interface DailySummary {
  date: Date;
  outletId: string;
  outletName: string;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  dineInRevenue: number;
  takeawayRevenue: number;
  deliveryRevenue: number;
  cashPayments: number;
  cardPayments: number;
  upiPayments: number;
  totalTax: number;
  totalDiscount: number;
  totalWastage: number;
}

export type AgingRisk = 'low' | 'medium' | 'high' | 'critical';

export interface Customer {
  id: string;
  organizationId: string;
  name: string;
  phone: string;
  email?: string;
  loyaltyPoints: number;
  totalSpend: number;
  visitCount: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  referralCode: string;
  referredBy?: string;
  referralCount: number;
  cashbackBalance: number;
  joinedAt: Date;
  lastVisitAt: Date;
  tags?: string[];
}

export interface LoyaltyTier {
  name: 'bronze' | 'silver' | 'gold' | 'platinum';
  label: string;
  minPoints: number;
  multiplier: number;
  color: string;
  perks: string[];
}

export interface LoyaltyConfig {
  pointsPerRupee: number;
  redemptionThreshold: number;
  redemptionValue: number;
  pointsExpiry: number;
  referralBonus: number;
  birthdayMultiplier: number;
  tiers: LoyaltyTier[];
}

export interface KitchenOrderItem {
  name: string;
  quantity: number;
  variant?: string;
  notes?: string;
}

export interface KitchenOrder {
  id: string;
  orderNumber: string;
  tableId: string;
  tableName: string;
  source: 'pos' | 'qr';
  status: 'new' | 'preparing' | 'ready' | 'served';
  items: KitchenOrderItem[];
  customerName?: string;
  customerPhone?: string;
  createdAt: Date;
  acceptedAt?: Date;
  readyAt?: Date;
  outletId: string;
  priority: 'normal' | 'rush';
}

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: 'google_ads' | 'meta' | 'influencer' | 'email' | 'sms' | 'agency';
  status: 'active' | 'paused' | 'completed' | 'draft';
  budget: number;
  spent: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
  startDate: Date;
  endDate?: Date;
  targetAudience?: string;
  notes?: string;
}

export interface Influencer {
  id: string;
  name: string;
  handle: string;
  platform: 'instagram' | 'youtube' | 'zomato' | 'swiggy';
  followers: number;
  promoCode: string;
  ordersAttributed: number;
  revenueAttributed: number;
  fee: number;
  status: 'active' | 'completed' | 'negotiating';
  campaignDate: Date;
}
