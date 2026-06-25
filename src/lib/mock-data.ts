import type {
  Organization, Franchise, Outlet, User, MenuCategory, MenuItem,
  Ingredient, StockBatch, Supplier, PurchaseOrder, SalesOrder,
  TableRecord, Alert, Shift, DailySummary,
  Customer, LoyaltyConfig, KitchenOrder, MarketingCampaign, Influencer,
} from './types';

export const CURRENT_USER: User = {
  id: 'u-1',
  organizationId: 'org-1',
  name: 'Arjun Mehta',
  email: 'arjun@restos.in',
  role: 'restaurant_owner',
  status: 'active',
  joinedAt: new Date('2022-03-15'),
  lastActive: new Date(),
};

export const ORGANIZATION: Organization = {
  id: 'org-1',
  name: 'Restos',
  slug: 'restos',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  plan: 'growth',
  createdAt: new Date('2022-03-15'),
};

export const FRANCHISES: Franchise[] = [
  {
    id: 'fr-1',
    organizationId: 'org-1',
    name: 'Spice Garden Hospitality',
    ownerId: 'u-10',
    ownerName: 'Vikram Malhotra',
    feeType: 'percentage',
    feeValue: 5,
    outletCount: 2,
    status: 'active',
    joinedAt: new Date('2023-01-10'),
    monthlyRevenue: 1470000,
    pendingFee: 73500,
  },
  {
    id: 'fr-2',
    organizationId: 'org-1',
    name: 'Authentic Flavours Pvt Ltd',
    ownerId: 'u-11',
    ownerName: 'Meena Iyer',
    feeType: 'percentage',
    feeValue: 5,
    outletCount: 1,
    status: 'active',
    joinedAt: new Date('2023-06-20'),
    monthlyRevenue: 610000,
    pendingFee: 30500,
  },
];

export const OUTLETS: Outlet[] = [
  {
    id: 'out-1',
    organizationId: 'org-1',
    name: 'Restos — Connaught Place',
    address: '14, Janpath Lane, Block A',
    city: 'New Delhi',
    phone: '+91 11 4055 0182',
    email: 'cp@restos.in',
    status: 'active',
    managerId: 'u-2',
    managerName: 'Ravi Kumar',
    type: 'company_owned',
    seatingCapacity: 80,
    openTime: '11:00',
    closeTime: '23:00',
    createdAt: new Date('2022-03-15'),
    monthlyRevenue: 980000,
  },
  {
    id: 'out-2',
    organizationId: 'org-1',
    franchiseId: 'fr-1',
    name: 'Restos — Bandra West',
    address: '22, Hill Road, Bandra',
    city: 'Mumbai',
    phone: '+91 22 6655 0234',
    email: 'bandra@restos.in',
    status: 'active',
    managerId: 'u-3',
    managerName: 'Kavitha Nair',
    type: 'franchise',
    seatingCapacity: 60,
    openTime: '11:00',
    closeTime: '23:00',
    createdAt: new Date('2023-02-01'),
    monthlyRevenue: 820000,
  },
  {
    id: 'out-3',
    organizationId: 'org-1',
    franchiseId: 'fr-1',
    name: 'Restos — IGI Airport',
    address: 'Terminal 3, Indira Gandhi International',
    city: 'New Delhi',
    phone: '+91 11 4966 0341',
    email: 'igi@restos.in',
    status: 'active',
    managerId: 'u-4',
    managerName: 'Manish Gupta',
    type: 'franchise',
    seatingCapacity: 45,
    openTime: '05:00',
    closeTime: '23:59',
    createdAt: new Date('2023-04-15'),
    monthlyRevenue: 650000,
  },
  {
    id: 'out-4',
    organizationId: 'org-1',
    franchiseId: 'fr-2',
    name: 'Restos — Koramangala',
    address: '88, 5th Block, Koramangala',
    city: 'Bengaluru',
    phone: '+91 80 4477 0477',
    email: 'koramangala@restos.in',
    status: 'active',
    managerId: 'u-5',
    managerName: 'Sneha Reddy',
    type: 'franchise',
    seatingCapacity: 55,
    openTime: '11:00',
    closeTime: '22:30',
    createdAt: new Date('2023-07-10'),
    monthlyRevenue: 610000,
  },
];

export const USERS: User[] = [
  CURRENT_USER,
  { id: 'u-2', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', name: 'Ravi Kumar', email: 'ravi@restos.in', role: 'outlet_manager', status: 'active', joinedAt: new Date('2022-04-01'), shift: 'Morning' },
  { id: 'u-3', organizationId: 'org-1', outletId: 'out-2', outletName: 'Bandra West', name: 'Kavitha Nair', email: 'kavitha@restos.in', role: 'outlet_manager', status: 'active', joinedAt: new Date('2023-02-01'), shift: 'Morning' },
  { id: 'u-4', organizationId: 'org-1', outletId: 'out-3', outletName: 'IGI Airport', name: 'Manish Gupta', email: 'manish@restos.in', role: 'outlet_manager', status: 'active', joinedAt: new Date('2023-04-15'), shift: 'Night' },
  { id: 'u-5', organizationId: 'org-1', outletId: 'out-4', outletName: 'Koramangala', name: 'Sneha Reddy', email: 'sneha@restos.in', role: 'outlet_manager', status: 'active', joinedAt: new Date('2023-07-10'), shift: 'Evening' },
  { id: 'u-6', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', name: 'Rohit Singh', email: 'rohit@restos.in', role: 'cashier', status: 'active', joinedAt: new Date('2022-06-15'), shift: 'Morning' },
  { id: 'u-7', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', name: 'Ananya Patel', email: 'ananya@restos.in', role: 'cashier', status: 'active', joinedAt: new Date('2022-09-20'), shift: 'Evening' },
  { id: 'u-8', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', name: 'Deepak Verma', email: 'deepak@restos.in', role: 'inventory_manager', status: 'active', joinedAt: new Date('2022-05-10'), shift: 'Morning' },
  { id: 'u-9', organizationId: 'org-1', outletName: 'All Outlets', name: 'Sunita Krishnan', email: 'sunita@restos.in', role: 'accountant', status: 'active', joinedAt: new Date('2022-08-01') },
  { id: 'u-10', organizationId: 'org-1', name: 'Vikram Malhotra', email: 'vikram@spicegarden.in', role: 'franchise_owner', status: 'active', joinedAt: new Date('2023-01-10') },
  { id: 'u-11', organizationId: 'org-1', name: 'Meena Iyer', email: 'meena@authenticflavours.in', role: 'franchise_owner', status: 'active', joinedAt: new Date('2023-06-20') },
  { id: 'u-12', organizationId: 'org-1', outletId: 'out-2', outletName: 'Bandra West', name: 'Suresh Pillai', email: 'suresh@restos.in', role: 'cashier', status: 'inactive', joinedAt: new Date('2023-03-15'), shift: 'Evening' },
];

export const MENU_CATEGORIES: MenuCategory[] = [
  { id: 'cat-1', organizationId: 'org-1', name: 'Starters & Snacks', description: 'Appetizers, kebabs, and street-style snacks', sortOrder: 1, isActive: true, itemCount: 7 },
  { id: 'cat-2', organizationId: 'org-1', name: 'Curries & Mains', description: 'Signature Indian curries and gravies', sortOrder: 2, isActive: true, itemCount: 8 },
  { id: 'cat-3', organizationId: 'org-1', name: 'Biryanis & Rice', description: 'Dum biryanis and rice preparations', sortOrder: 3, isActive: true, itemCount: 5 },
  { id: 'cat-4', organizationId: 'org-1', name: 'Breads', description: 'Tandoor-baked breads and rotis', sortOrder: 4, isActive: true, itemCount: 4 },
  { id: 'cat-5', organizationId: 'org-1', name: 'Desserts', description: 'Traditional Indian sweets', sortOrder: 5, isActive: true, itemCount: 4 },
  { id: 'cat-6', organizationId: 'org-1', name: 'Beverages', description: 'Hot, cold, and traditional drinks', sortOrder: 6, isActive: true, itemCount: 6 },
];

export const MENU_ITEMS: MenuItem[] = [
  // Starters & Snacks
  { id: 'item-1', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Veg Samosa', description: 'Crispy pastry stuffed with spiced potato and peas, served with mint chutney (2 pcs)', basePrice: 80, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 8, itemCode: 101, imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },
  { id: 'item-2', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Paneer Tikka', description: 'Tandoor-roasted cottage cheese cubes marinated in yoghurt and spices, served with green chutney', basePrice: 280, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 15, itemCode: 102, imageUrl: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },
  { id: 'item-3', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Chicken Tikka', description: 'Tender chicken pieces marinated overnight in spices, cooked in a clay tandoor', basePrice: 320, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 18, itemCode: 103, imageUrl: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=400&h=280&q=80', tags: ['popular', 'best-seller'], variants: [{ id: 'v-1', name: 'Half (4 pcs)', priceDelta: 0 }, { id: 'v-2', name: 'Full (8 pcs)', priceDelta: 180 }] },
  { id: 'item-4', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Hara Bhara Kabab', description: 'Pan-fried patties of spinach, green peas, and paneer, with mint yoghurt dip (3 pcs)', basePrice: 220, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 12, itemCode: 104, imageUrl: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-5', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Chicken Seekh Kebab', description: 'Minced chicken mixed with aromatic herbs, threaded on skewers, grilled in tandoor (3 pcs)', basePrice: 340, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 15, itemCode: 105, imageUrl: 'https://images.unsplash.com/photo-1529694157872-4e0c0f3b238b?auto=format&fit=crop&w=400&h=280&q=80', tags: [] },
  { id: 'item-6', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Crispy Veg Spring Roll', description: 'Golden-fried rolls stuffed with julienned vegetables and noodles, served with sweet chilli sauce', basePrice: 160, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 10, itemCode: 106, imageUrl: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-7', organizationId: 'org-1', categoryId: 'cat-1', categoryName: 'Starters & Snacks', name: 'Tomato Shorba', description: "Chef's signature tomato and lentil soup, tempered with mustard and curry leaves", basePrice: 120, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 6, itemCode: 107, imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },

  // Curries & Mains
  { id: 'item-8', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Butter Chicken', description: 'Tender chicken in a velvety tomato-cream sauce with aromatic spices — our signature dish', basePrice: 360, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 20, itemCode: 201, imageUrl: 'https://images.unsplash.com/photo-1588166524941-3bf1a9d4d904?auto=format&fit=crop&w=400&h=280&q=80', tags: ['popular', 'best-seller'] },
  { id: 'item-9', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Dal Makhani', description: 'Black lentils slow-cooked overnight with tomatoes, cream, and butter — a Punjabi classic', basePrice: 240, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 10, itemCode: 202, imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },
  { id: 'item-10', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Paneer Butter Masala', description: 'Soft paneer cubes simmered in a rich, mildly spiced tomato-butter gravy', basePrice: 300, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 15, itemCode: 203, imageUrl: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-11', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Mutton Rogan Josh', description: 'Kashmiri-style slow-braised mutton in a bold, aromatic red gravy', basePrice: 480, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 25, itemCode: 204, imageUrl: 'https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=400&h=280&q=80', tags: ['premium'] },
  { id: 'item-12', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Palak Paneer', description: 'Cottage cheese in a smooth, mildly spiced spinach gravy', basePrice: 270, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 15, itemCode: 205, imageUrl: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-13', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Goan Fish Curry', description: 'Coastal fish curry in a tangy coconut-based gravy with kokum', basePrice: 400, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 20, itemCode: 206, imageUrl: 'https://images.unsplash.com/photo-1519984388953-d2406bc725e1?auto=format&fit=crop&w=400&h=280&q=80', tags: ['seafood'] },
  { id: 'item-14', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Chicken Kadai', description: 'Chicken pieces with capsicum and tomatoes, cooked in a wok with whole spices', basePrice: 340, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 18, itemCode: 207, imageUrl: 'https://images.unsplash.com/photo-1627662168223-7df99068099a?auto=format&fit=crop&w=400&h=280&q=80', tags: [] },
  { id: 'item-15', organizationId: 'org-1', categoryId: 'cat-2', categoryName: 'Curries & Mains', name: 'Chole Bhature', description: 'Spiced chickpea curry served with two fluffy deep-fried bhature', basePrice: 180, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 12, itemCode: 208, imageUrl: 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },

  // Biryanis & Rice
  { id: 'item-16', organizationId: 'org-1', categoryId: 'cat-3', categoryName: 'Biryanis & Rice', name: 'Chicken Dum Biryani', description: 'Fragrant basmati rice layered with marinated chicken, slow-cooked in the dum style with saffron', basePrice: 380, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 25, itemCode: 301, imageUrl: 'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?auto=format&fit=crop&w=400&h=280&q=80', tags: ['popular', 'best-seller'], variants: [{ id: 'v-3', name: 'Half', priceDelta: 0 }, { id: 'v-4', name: 'Full', priceDelta: 160 }] },
  { id: 'item-17', organizationId: 'org-1', categoryId: 'cat-3', categoryName: 'Biryanis & Rice', name: 'Veg Dum Biryani', description: 'Seasonal vegetables and paneer layered with aromatic basmati, cooked dum style', basePrice: 280, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 22, itemCode: 302, imageUrl: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-18', organizationId: 'org-1', categoryId: 'cat-3', categoryName: 'Biryanis & Rice', name: 'Mutton Biryani', description: 'Slow-cooked mutton with caramelised onions and whole spices, on a bed of aged basmati', basePrice: 480, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 30, itemCode: 303, imageUrl: 'https://images.unsplash.com/photo-1633945274417-dd80eb4e0e8a?auto=format&fit=crop&w=400&h=280&q=80', tags: ['premium'], variants: [{ id: 'v-5', name: 'Half', priceDelta: 0 }, { id: 'v-6', name: 'Full', priceDelta: 200 }] },
  { id: 'item-19', organizationId: 'org-1', categoryId: 'cat-3', categoryName: 'Biryanis & Rice', name: 'Jeera Rice', description: 'Basmati rice tempered with cumin, ghee, and whole spices', basePrice: 120, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 10, itemCode: 304, imageUrl: 'https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-20', organizationId: 'org-1', categoryId: 'cat-3', categoryName: 'Biryanis & Rice', name: 'Steamed Basmati Rice', description: 'Plain boiled long-grain basmati rice', basePrice: 80, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 10, itemCode: 305, imageUrl: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9b4b2?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },

  // Breads
  { id: 'item-21', organizationId: 'org-1', categoryId: 'cat-4', categoryName: 'Breads', name: 'Butter Naan', description: 'Leavened flatbread, baked in tandoor and finished with butter', basePrice: 50, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 6, itemCode: 401, imageUrl: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },
  { id: 'item-22', organizationId: 'org-1', categoryId: 'cat-4', categoryName: 'Breads', name: 'Garlic Naan', description: 'Tandoor-baked naan topped with minced garlic and fresh coriander', basePrice: 60, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 6, itemCode: 402, imageUrl: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-23', organizationId: 'org-1', categoryId: 'cat-4', categoryName: 'Breads', name: 'Tandoori Roti', description: 'Whole wheat flatbread baked directly on the tandoor walls', basePrice: 35, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 403, imageUrl: 'https://images.unsplash.com/photo-1567337710282-00832b415979?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-24', organizationId: 'org-1', categoryId: 'cat-4', categoryName: 'Breads', name: 'Laccha Paratha', description: 'Multi-layered whole wheat flatbread, flaky and buttery', basePrice: 65, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 8, itemCode: 404, imageUrl: 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },

  // Desserts
  { id: 'item-25', organizationId: 'org-1', categoryId: 'cat-5', categoryName: 'Desserts', name: 'Gulab Jamun', description: 'Soft milk-solid dumplings soaked in rose-flavoured sugar syrup, served warm (2 pcs)', basePrice: 120, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 501, imageUrl: 'https://images.unsplash.com/photo-1606923829579-0cb981a83e2e?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },
  { id: 'item-26', organizationId: 'org-1', categoryId: 'cat-5', categoryName: 'Desserts', name: 'Gajar Halwa', description: 'Slow-cooked grated carrot dessert with ghee, milk, and cardamom, topped with nuts', basePrice: 140, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 502, imageUrl: 'https://images.unsplash.com/photo-1601303516534-bf4d098d4d06?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-27', organizationId: 'org-1', categoryId: 'cat-5', categoryName: 'Desserts', name: 'Kheer', description: 'Creamy rice pudding simmered in full-fat milk with saffron, cardamom, and rose water', basePrice: 110, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 503, imageUrl: 'https://images.unsplash.com/photo-1612203985729-70726954388c?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-28', organizationId: 'org-1', categoryId: 'cat-5', categoryName: 'Desserts', name: 'Kulfi Falooda', description: 'Traditional Indian ice cream on a bed of soaked basil seeds, rose syrup, and vermicelli', basePrice: 160, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 504, imageUrl: 'https://images.unsplash.com/photo-1567621048888-394bda4de77f?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },

  // Beverages
  { id: 'item-29', organizationId: 'org-1', categoryId: 'cat-6', categoryName: 'Beverages', name: 'Sweet Lassi', description: 'Thick chilled yoghurt drink blended with sugar and rose water', basePrice: 100, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 4, itemCode: 601, imageUrl: 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian', 'popular'] },
  { id: 'item-30', organizationId: 'org-1', categoryId: 'cat-6', categoryName: 'Beverages', name: 'Masala Chaas', description: 'Spiced buttermilk with roasted cumin, ginger, and coriander', basePrice: 80, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 3, itemCode: 602, imageUrl: 'https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-31', organizationId: 'org-1', categoryId: 'cat-6', categoryName: 'Beverages', name: 'Masala Chai', description: 'Spiced Indian tea brewed with ginger, cardamom, and full-cream milk', basePrice: 60, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 603, imageUrl: 'https://images.unsplash.com/photo-1561047028-3f5f807af26a?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-32', organizationId: 'org-1', categoryId: 'cat-6', categoryName: 'Beverages', name: 'Fresh Lime Soda', description: 'Freshly squeezed lime with sparkling water, choice of sweet, salted, or mixed', basePrice: 80, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 3, itemCode: 604, imageUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'], variants: [{ id: 'v-7', name: 'Sweet', priceDelta: 0 }, { id: 'v-8', name: 'Salted', priceDelta: 0 }, { id: 'v-9', name: 'Mixed', priceDelta: 0 }] },
  { id: 'item-33', organizationId: 'org-1', categoryId: 'cat-6', categoryName: 'Beverages', name: 'Mango Panna', description: 'Traditional raw mango cooler with cumin, mint, and black salt', basePrice: 110, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 4, itemCode: 605, imageUrl: 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
  { id: 'item-34', organizationId: 'org-1', categoryId: 'cat-6', categoryName: 'Beverages', name: 'Cold Coffee', description: 'Strong cold brew blended with chilled milk and ice cream', basePrice: 160, taxRate: 5, isActive: true, isAvailable: true, preparationTime: 5, itemCode: 606, imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=400&h=280&q=80', tags: ['vegetarian'] },
];

export const INGREDIENTS: Ingredient[] = [
  { id: 'ing-1', organizationId: 'org-1', name: 'Chicken (Boneless)', unit: 'kg', category: 'Protein', reorderLevel: 15, currentStock: 28.5, costPerUnit: 280, supplierId: 'sup-2', supplierName: 'Supreme Meats Pvt Ltd', lastRestocked: new Date('2026-04-25'), status: 'ok' },
  { id: 'ing-2', organizationId: 'org-1', name: 'Mutton (Bone-in)', unit: 'kg', category: 'Protein', reorderLevel: 10, currentStock: 4.5, costPerUnit: 700, supplierId: 'sup-2', supplierName: 'Supreme Meats Pvt Ltd', lastRestocked: new Date('2026-04-27'), status: 'low' },
  { id: 'ing-3', organizationId: 'org-1', name: 'Paneer (Fresh)', unit: 'kg', category: 'Dairy & Protein', reorderLevel: 8, currentStock: 22.0, costPerUnit: 380, supplierId: 'sup-4', supplierName: 'Amul Dairy', lastRestocked: new Date('2026-04-26'), status: 'ok' },
  { id: 'ing-4', organizationId: 'org-1', name: 'Basmati Rice', unit: 'kg', category: 'Grains', reorderLevel: 20, currentStock: 62.0, costPerUnit: 80, supplierId: 'sup-3', supplierName: 'National Food Distributors', lastRestocked: new Date('2026-04-20'), status: 'ok' },
  { id: 'ing-5', organizationId: 'org-1', name: 'Tomatoes', unit: 'kg', category: 'Produce', reorderLevel: 10, currentStock: 3.5, costPerUnit: 40, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', lastRestocked: new Date('2026-04-27'), status: 'low' },
  { id: 'ing-6', organizationId: 'org-1', name: 'Fresh Cream', unit: 'L', category: 'Dairy', reorderLevel: 8, currentStock: 11.5, costPerUnit: 200, supplierId: 'sup-4', supplierName: 'Amul Dairy', lastRestocked: new Date('2026-04-25'), status: 'ok' },
  { id: 'ing-7', organizationId: 'org-1', name: 'Ghee (Pure)', unit: 'L', category: 'Fats', reorderLevel: 5, currentStock: 1.2, costPerUnit: 600, supplierId: 'sup-4', supplierName: 'Amul Dairy', lastRestocked: new Date('2026-04-18'), status: 'critical' },
  { id: 'ing-8', organizationId: 'org-1', name: 'Maida (Refined Flour)', unit: 'kg', category: 'Grains', reorderLevel: 15, currentStock: 44.0, costPerUnit: 45, supplierId: 'sup-3', supplierName: 'National Food Distributors', lastRestocked: new Date('2026-04-15'), status: 'ok' },
  { id: 'ing-9', organizationId: 'org-1', name: 'Onions', unit: 'kg', category: 'Produce', reorderLevel: 15, currentStock: 38.0, costPerUnit: 30, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', lastRestocked: new Date('2026-04-22'), status: 'ok' },
  { id: 'ing-10', organizationId: 'org-1', name: 'Tur Dal', unit: 'kg', category: 'Lentils', reorderLevel: 8, currentStock: 7.5, costPerUnit: 120, supplierId: 'sup-3', supplierName: 'National Food Distributors', lastRestocked: new Date('2026-04-26'), status: 'low' },
  { id: 'ing-11', organizationId: 'org-1', name: 'Urad Dal (Black)', unit: 'kg', category: 'Lentils', reorderLevel: 6, currentStock: 0, costPerUnit: 140, supplierId: 'sup-3', supplierName: 'National Food Distributors', lastRestocked: new Date('2026-04-10'), status: 'out_of_stock' },
  { id: 'ing-12', organizationId: 'org-1', name: 'Garam Masala', unit: 'kg', category: 'Spices', reorderLevel: 2, currentStock: 0.6, costPerUnit: 800, supplierId: 'sup-3', supplierName: 'National Food Distributors', lastRestocked: new Date('2026-04-14'), status: 'critical' },
  { id: 'ing-13', organizationId: 'org-1', name: 'Fresh Ginger', unit: 'kg', category: 'Produce', reorderLevel: 4, currentStock: 3.8, costPerUnit: 120, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', lastRestocked: new Date('2026-04-27'), status: 'ok' },
  { id: 'ing-14', organizationId: 'org-1', name: 'Fresh Coriander', unit: 'bunch', category: 'Herbs', reorderLevel: 10, currentStock: 4, costPerUnit: 30, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', lastRestocked: new Date('2026-04-27'), status: 'low' },
  { id: 'ing-15', organizationId: 'org-1', name: 'Yoghurt (Curd)', unit: 'kg', category: 'Dairy', reorderLevel: 8, currentStock: 14.5, costPerUnit: 60, supplierId: 'sup-4', supplierName: 'Amul Dairy', lastRestocked: new Date('2026-04-26'), status: 'ok' },
];

const today = new Date('2026-04-29');
const daysAgo = (n: number) => new Date(today.getTime() - n * 86400000);

export const STOCK_BATCHES: StockBatch[] = [
  { id: 'batch-1', ingredientId: 'ing-1', ingredientName: 'Chicken (Boneless)', outletId: 'out-1', outletName: 'Connaught Place', quantity: 20, remainingQuantity: 9.5, unit: 'kg', purchaseDate: daysAgo(4), expiryDate: daysAgo(-3), costPerUnit: 280, supplierId: 'sup-2', supplierName: 'Supreme Meats Pvt Ltd', purchaseOrderId: 'po-1', batchNumber: 'B-2026-0425-001', ageInDays: 4, agingBucket: '0-7', riskScore: 35, riskLevel: 'low', recommendation: 'monitor' },
  { id: 'batch-2', ingredientId: 'ing-2', ingredientName: 'Mutton (Bone-in)', outletId: 'out-1', outletName: 'Connaught Place', quantity: 8, remainingQuantity: 4.5, unit: 'kg', purchaseDate: daysAgo(6), expiryDate: daysAgo(-1), costPerUnit: 700, supplierId: 'sup-2', supplierName: 'Supreme Meats Pvt Ltd', purchaseOrderId: 'po-2', batchNumber: 'B-2026-0423-002', ageInDays: 6, agingBucket: '0-7', riskScore: 72, riskLevel: 'high', recommendation: 'discount' },
  { id: 'batch-3', ingredientId: 'ing-5', ingredientName: 'Tomatoes', outletId: 'out-1', outletName: 'Connaught Place', quantity: 8, remainingQuantity: 3.5, unit: 'kg', purchaseDate: daysAgo(5), expiryDate: daysAgo(-2), costPerUnit: 40, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', purchaseOrderId: 'po-3', batchNumber: 'B-2026-0424-003', ageInDays: 5, agingBucket: '0-7', riskScore: 60, riskLevel: 'medium', recommendation: 'monitor' },
  { id: 'batch-4', ingredientId: 'ing-7', ingredientName: 'Ghee (Pure)', outletId: 'out-1', outletName: 'Connaught Place', quantity: 4, remainingQuantity: 1.2, unit: 'L', purchaseDate: daysAgo(11), expiryDate: daysAgo(-60), costPerUnit: 600, supplierId: 'sup-4', supplierName: 'Amul Dairy', purchaseOrderId: 'po-4', batchNumber: 'B-2026-0418-004', ageInDays: 11, agingBucket: '8-15', riskScore: 45, riskLevel: 'medium', recommendation: 'monitor' },
  { id: 'batch-5', ingredientId: 'ing-8', ingredientName: 'Maida (Refined Flour)', outletId: 'out-1', outletName: 'Connaught Place', quantity: 25, remainingQuantity: 18.0, unit: 'kg', purchaseDate: daysAgo(14), expiryDate: daysAgo(-180), costPerUnit: 45, supplierId: 'sup-3', supplierName: 'National Food Distributors', purchaseOrderId: 'po-4', batchNumber: 'B-2026-0415-005', ageInDays: 14, agingBucket: '8-15', riskScore: 15, riskLevel: 'low', recommendation: 'monitor' },
  { id: 'batch-6', ingredientId: 'ing-4', ingredientName: 'Basmati Rice', outletId: 'out-1', outletName: 'Connaught Place', quantity: 30, remainingQuantity: 12.0, unit: 'kg', purchaseDate: daysAgo(22), expiryDate: daysAgo(-340), costPerUnit: 80, supplierId: 'sup-3', supplierName: 'National Food Distributors', purchaseOrderId: 'po-5', batchNumber: 'B-2026-0407-006', ageInDays: 22, agingBucket: '16-30', riskScore: 20, riskLevel: 'low', recommendation: 'monitor' },
  { id: 'batch-7', ingredientId: 'ing-14', ingredientName: 'Fresh Coriander', outletId: 'out-1', outletName: 'Connaught Place', quantity: 12, remainingQuantity: 3.0, unit: 'bunch', purchaseDate: daysAgo(8), expiryDate: daysAgo(-3), costPerUnit: 30, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', purchaseOrderId: 'po-6', batchNumber: 'B-2026-0421-007', ageInDays: 8, agingBucket: '8-15', riskScore: 88, riskLevel: 'critical', recommendation: 'dispose' },
  { id: 'batch-8', ingredientId: 'ing-11', ingredientName: 'Urad Dal (Black)', outletId: 'out-1', outletName: 'Connaught Place', quantity: 10, remainingQuantity: 0, unit: 'kg', purchaseDate: daysAgo(35), expiryDate: daysAgo(-330), costPerUnit: 140, supplierId: 'sup-3', supplierName: 'National Food Distributors', purchaseOrderId: 'po-7', batchNumber: 'B-2026-0325-008', ageInDays: 35, agingBucket: '30+', riskScore: 55, riskLevel: 'medium', recommendation: 'monitor' },
  { id: 'batch-9', ingredientId: 'ing-9', ingredientName: 'Onions', outletId: 'out-2', outletName: 'Bandra West', quantity: 20, remainingQuantity: 8.0, unit: 'kg', purchaseDate: daysAgo(18), expiryDate: daysAgo(-30), costPerUnit: 30, supplierId: 'sup-1', supplierName: 'Fresh Harvest Farms', purchaseOrderId: 'po-8', batchNumber: 'B-2026-0411-009', ageInDays: 18, agingBucket: '16-30', riskScore: 12, riskLevel: 'low', recommendation: 'monitor' },
  { id: 'batch-10', ingredientId: 'ing-6', ingredientName: 'Fresh Cream', outletId: 'out-1', outletName: 'Connaught Place', quantity: 8, remainingQuantity: 2.5, unit: 'L', purchaseDate: daysAgo(9), expiryDate: daysAgo(-5), costPerUnit: 200, supplierId: 'sup-4', supplierName: 'Amul Dairy', purchaseOrderId: 'po-9', batchNumber: 'B-2026-0420-010', ageInDays: 9, agingBucket: '8-15', riskScore: 65, riskLevel: 'high', recommendation: 'discount' },
];

export const SUPPLIERS: Supplier[] = [
  { id: 'sup-1', organizationId: 'org-1', name: 'Fresh Harvest Farms', contactPerson: 'Ramesh Yadav', email: 'ramesh@freshharvestfarms.in', phone: '+91 98110 55101', address: '45, Azadpur Mandi', city: 'New Delhi', paymentTerms: 'Net 7', status: 'active', totalOrders: 60, totalSpend: 380000, lastOrderDate: daysAgo(2), rating: 4.9, onTimeDeliveryRate: 98 },
  { id: 'sup-2', organizationId: 'org-1', name: 'Supreme Meats Pvt Ltd', contactPerson: 'Salim Khan', email: 'salim@suprememeats.in', phone: '+91 99100 22202', address: '12, Ghazipur Cold Storage', city: 'New Delhi', paymentTerms: 'Net 15', status: 'active', totalOrders: 48, totalSpend: 1240000, lastOrderDate: daysAgo(3), rating: 4.7, onTimeDeliveryRate: 94 },
  { id: 'sup-3', organizationId: 'org-1', name: 'National Food Distributors', contactPerson: 'Pradeep Sharma', email: 'pradeep@nfd.in', phone: '+91 98765 33303', address: '88, Naraina Industrial Area', city: 'New Delhi', paymentTerms: 'Net 30', status: 'active', totalOrders: 72, totalSpend: 860000, lastOrderDate: daysAgo(9), rating: 4.2, onTimeDeliveryRate: 91 },
  { id: 'sup-4', organizationId: 'org-1', name: 'Amul Dairy', contactPerson: 'Geeta Patel', email: 'geeta@amul-dist.in', phone: '+91 91234 44404', address: '7, IDA, Okhla Phase II', city: 'New Delhi', paymentTerms: 'Net 7', status: 'active', totalOrders: 56, totalSpend: 620000, lastOrderDate: daysAgo(4), rating: 4.8, onTimeDeliveryRate: 97 },
];

export const PURCHASE_ORDERS: PurchaseOrder[] = [
  {
    id: 'po-1', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', supplierId: 'sup-2', supplierName: 'Supreme Meats Pvt Ltd', orderNumber: 'PO-2026-0429', status: 'received', totalAmount: 14700, orderedAt: daysAgo(4), expectedDelivery: daysAgo(2), receivedAt: daysAgo(2), paymentStatus: 'paid',
    items: [
      { id: 'poi-1', ingredientId: 'ing-1', ingredientName: 'Chicken (Boneless)', quantity: 20, unit: 'kg', unitPrice: 280, total: 5600, receivedQuantity: 20 },
      { id: 'poi-2', ingredientId: 'ing-2', ingredientName: 'Mutton (Bone-in)', quantity: 13, unit: 'kg', unitPrice: 700, total: 9100, receivedQuantity: 13 },
    ],
  },
  {
    id: 'po-2', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', supplierId: 'sup-4', supplierName: 'Amul Dairy', orderNumber: 'PO-2026-0428', status: 'confirmed', totalAmount: 11400, orderedAt: daysAgo(2), expectedDelivery: daysAgo(-1), paymentStatus: 'unpaid',
    items: [
      { id: 'poi-3', ingredientId: 'ing-3', ingredientName: 'Paneer (Fresh)', quantity: 15, unit: 'kg', unitPrice: 380, total: 5700 },
      { id: 'poi-4', ingredientId: 'ing-6', ingredientName: 'Fresh Cream', quantity: 10, unit: 'L', unitPrice: 200, total: 2000 },
      { id: 'poi-5', ingredientId: 'ing-7', ingredientName: 'Ghee (Pure)', quantity: 5, unit: 'L', unitPrice: 600, total: 3000 },
      { id: 'poi-6', ingredientId: 'ing-15', ingredientName: 'Yoghurt (Curd)', quantity: 12, unit: 'kg', unitPrice: 60, total: 720 },
    ],
  },
  {
    id: 'po-3', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', supplierId: 'sup-3', supplierName: 'National Food Distributors', orderNumber: 'PO-2026-0421', status: 'received', totalAmount: 9250, orderedAt: daysAgo(9), expectedDelivery: daysAgo(7), receivedAt: daysAgo(7), paymentStatus: 'partial',
    items: [
      { id: 'poi-7', ingredientId: 'ing-4', ingredientName: 'Basmati Rice', quantity: 30, unit: 'kg', unitPrice: 80, total: 2400, receivedQuantity: 30 },
      { id: 'poi-8', ingredientId: 'ing-8', ingredientName: 'Maida (Refined Flour)', quantity: 25, unit: 'kg', unitPrice: 45, total: 1125, receivedQuantity: 25 },
      { id: 'poi-9', ingredientId: 'ing-10', ingredientName: 'Tur Dal', quantity: 10, unit: 'kg', unitPrice: 120, total: 1200, receivedQuantity: 10 },
      { id: 'poi-10', ingredientId: 'ing-12', ingredientName: 'Garam Masala', quantity: 2, unit: 'kg', unitPrice: 800, total: 1600, receivedQuantity: 2 },
    ],
  },
  {
    id: 'po-4', organizationId: 'org-1', outletId: 'out-2', outletName: 'Bandra West', supplierId: 'sup-2', supplierName: 'Supreme Meats Pvt Ltd', orderNumber: 'PO-2026-0427', status: 'sent', totalAmount: 16100, orderedAt: daysAgo(1), expectedDelivery: daysAgo(-2), paymentStatus: 'unpaid',
    items: [
      { id: 'poi-11', ingredientId: 'ing-1', ingredientName: 'Chicken (Boneless)', quantity: 25, unit: 'kg', unitPrice: 280, total: 7000 },
      { id: 'poi-12', ingredientId: 'ing-2', ingredientName: 'Mutton (Bone-in)', quantity: 13, unit: 'kg', unitPrice: 700, total: 9100 },
    ],
  },
];

export const TABLES: TableRecord[] = [
  { id: 'tbl-1', outletId: 'out-1', number: 'T1', capacity: 2, status: 'occupied', currentOrderId: 'ord-101', section: 'Main' },
  { id: 'tbl-2', outletId: 'out-1', number: 'T2', capacity: 4, status: 'occupied', currentOrderId: 'ord-102', section: 'Main' },
  { id: 'tbl-3', outletId: 'out-1', number: 'T3', capacity: 4, status: 'available', section: 'Main' },
  { id: 'tbl-4', outletId: 'out-1', number: 'T4', capacity: 6, status: 'available', section: 'Main' },
  { id: 'tbl-5', outletId: 'out-1', number: 'T5', capacity: 2, status: 'reserved', section: 'Main' },
  { id: 'tbl-6', outletId: 'out-1', number: 'T6', capacity: 4, status: 'available', section: 'Main' },
  { id: 'tbl-7', outletId: 'out-1', number: 'B1', capacity: 8, status: 'occupied', currentOrderId: 'ord-103', section: 'Family' },
  { id: 'tbl-8', outletId: 'out-1', number: 'B2', capacity: 4, status: 'cleaning', section: 'Family' },
  { id: 'tbl-9', outletId: 'out-1', number: 'P1', capacity: 6, status: 'available', section: 'Terrace' },
  { id: 'tbl-10', outletId: 'out-1', number: 'P2', capacity: 4, status: 'available', section: 'Terrace' },
];

export const SALES_ORDERS: SalesOrder[] = [
  {
    id: 'ord-101', outletId: 'out-1', orderNumber: '#2401', type: 'dine_in', status: 'in_progress', tableId: 'tbl-1', tableNumber: 'T1',
    items: [
      { id: 'oi-1', menuItemId: 'item-2', name: 'Paneer Tikka', quantity: 1, unitPrice: 280, total: 280 },
      { id: 'oi-2', menuItemId: 'item-8', name: 'Butter Chicken', quantity: 2, unitPrice: 360, total: 720 },
      { id: 'oi-3', menuItemId: 'item-21', name: 'Butter Naan', quantity: 4, unitPrice: 50, total: 200 },
      { id: 'oi-4', menuItemId: 'item-29', name: 'Sweet Lassi', quantity: 2, unitPrice: 100, total: 200 },
    ],
    subtotal: 1400, taxAmount: 70, discountAmount: 0, tip: 0, total: 1470, paymentStatus: 'pending', cashierId: 'u-6', cashierName: 'Rohit Singh', createdAt: new Date('2026-04-29T18:15:00'),
  },
  {
    id: 'ord-102', outletId: 'out-1', orderNumber: '#2402', type: 'dine_in', status: 'completed', tableId: 'tbl-2', tableNumber: 'T2',
    items: [
      { id: 'oi-5', menuItemId: 'item-16', name: 'Chicken Dum Biryani', quantity: 2, unitPrice: 380, total: 760 },
      { id: 'oi-6', menuItemId: 'item-9', name: 'Dal Makhani', quantity: 1, unitPrice: 240, total: 240 },
      { id: 'oi-7', menuItemId: 'item-30', name: 'Masala Chaas', quantity: 2, unitPrice: 80, total: 160 },
    ],
    subtotal: 1160, taxAmount: 58, discountAmount: 0, tip: 0, total: 1218, paymentMethod: 'card', paymentStatus: 'paid', cashierId: 'u-6', cashierName: 'Rohit Singh', createdAt: new Date('2026-04-29T17:30:00'), completedAt: new Date('2026-04-29T18:45:00'),
  },
  {
    id: 'ord-103', outletId: 'out-1', orderNumber: '#2403', type: 'dine_in', status: 'in_progress', tableId: 'tbl-7', tableNumber: 'B1',
    items: [
      { id: 'oi-8', menuItemId: 'item-11', name: 'Mutton Rogan Josh', quantity: 1, unitPrice: 480, total: 480 },
      { id: 'oi-9', menuItemId: 'item-8', name: 'Butter Chicken', quantity: 1, unitPrice: 360, total: 360 },
      { id: 'oi-10', menuItemId: 'item-5', name: 'Chicken Seekh Kebab', quantity: 1, unitPrice: 340, total: 340 },
      { id: 'oi-11', menuItemId: 'item-24', name: 'Laccha Paratha', quantity: 4, unitPrice: 65, total: 260 },
      { id: 'oi-12', menuItemId: 'item-19', name: 'Jeera Rice', quantity: 2, unitPrice: 120, total: 240 },
    ],
    subtotal: 1680, taxAmount: 84, discountAmount: 0, tip: 0, total: 1764, paymentStatus: 'pending', cashierId: 'u-6', cashierName: 'Rohit Singh', createdAt: new Date('2026-04-29T18:00:00'),
  },
  {
    id: 'ord-104', outletId: 'out-1', orderNumber: '#2400', type: 'takeaway', status: 'completed',
    items: [
      { id: 'oi-13', menuItemId: 'item-15', name: 'Chole Bhature', quantity: 2, unitPrice: 180, total: 360 },
      { id: 'oi-14', menuItemId: 'item-29', name: 'Sweet Lassi', quantity: 2, unitPrice: 100, total: 200 },
    ],
    subtotal: 560, taxAmount: 28, discountAmount: 50, tip: 0, total: 538, paymentMethod: 'upi', paymentStatus: 'paid', cashierId: 'u-6', cashierName: 'Rohit Singh', createdAt: new Date('2026-04-29T17:10:00'), completedAt: new Date('2026-04-29T17:25:00'),
  },
];

export const ALERTS: Alert[] = [
  { id: 'al-1', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', type: 'expiry', severity: 'critical', title: 'Fresh Coriander expiring in 3 days', message: 'Batch B-2026-0421-007 (3 bunches remaining) expires on May 2nd. Consider using immediately or disposing.', isRead: false, createdAt: daysAgo(0), entityId: 'batch-7' },
  { id: 'al-2', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', type: 'low_stock', severity: 'critical', title: 'Ghee (Pure) critically low', message: 'Only 1.2L remaining (reorder level: 5L). Place a purchase order with Amul Dairy immediately.', isRead: false, createdAt: daysAgo(0), entityId: 'ing-7' },
  { id: 'al-3', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', type: 'low_stock', severity: 'critical', title: 'Urad Dal (Black) out of stock', message: 'Dal Makhani is unavailable. Reorder from National Food Distributors immediately.', isRead: false, createdAt: daysAgo(0), entityId: 'ing-11' },
  { id: 'al-4', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', type: 'aging_stock', severity: 'warning', title: 'Mutton (Bone-in) aging — 6 days old', message: 'Batch B-2026-0423-002 has 4.5kg remaining. Risk score: 72/100. Feature in daily specials.', isRead: false, createdAt: daysAgo(0), entityId: 'batch-2' },
  { id: 'al-5', organizationId: 'org-1', outletId: 'out-1', outletName: 'Connaught Place', type: 'low_stock', severity: 'warning', title: 'Mutton running low', message: '4.5kg remaining against a reorder level of 10kg.', isRead: false, createdAt: daysAgo(1), entityId: 'ing-2' },
  { id: 'al-6', organizationId: 'org-1', type: 'franchise_payment', severity: 'warning', title: 'Franchise fee pending — Spice Garden Hospitality', message: 'April franchise fee of ₹73,500 from Spice Garden Hospitality is due on May 5th.', isRead: true, createdAt: daysAgo(2), entityId: 'fr-1' },
  { id: 'al-7', organizationId: 'org-1', outletId: 'out-3', outletName: 'IGI Airport', type: 'sales_drop', severity: 'info', title: 'Sales down 18% vs last Monday', message: 'IGI Airport outlet had ₹18,400 in sales yesterday vs. ₹22,500 the same day last week.', isRead: true, createdAt: daysAgo(1), entityId: 'out-3' },
];

export const DAILY_SUMMARIES: DailySummary[] = Array.from({ length: 14 }, (_, i) => {
  const date = daysAgo(i);
  const baseRevenue = 65000 + Math.random() * 45000;
  const dineIn = baseRevenue * 0.55;
  const takeaway = baseRevenue * 0.28;
  const delivery = baseRevenue * 0.17;
  return {
    date,
    outletId: 'out-1',
    outletName: 'Connaught Place',
    totalRevenue: Math.round(baseRevenue),
    totalOrders: Math.floor(55 + Math.random() * 35),
    averageOrderValue: Math.round(baseRevenue / (55 + Math.random() * 35)),
    dineInRevenue: Math.round(dineIn),
    takeawayRevenue: Math.round(takeaway),
    deliveryRevenue: Math.round(delivery),
    cashPayments: Math.round(baseRevenue * 0.25),
    cardPayments: Math.round(baseRevenue * 0.45),
    upiPayments: Math.round(baseRevenue * 0.30),
    totalTax: Math.round(baseRevenue * 0.05),
    totalDiscount: Math.round(baseRevenue * 0.03),
    totalWastage: Math.round(800 + Math.random() * 600),
  };
});

export const SHIFTS: Shift[] = [
  { id: 'sh-1', outletId: 'out-1', userId: 'u-6', userName: 'Rohit Singh', date: today, startTime: '09:00', endTime: undefined, status: 'active', openingCash: 2000, totalSales: 8920, ordersCount: 24 },
  { id: 'sh-2', outletId: 'out-1', userId: 'u-7', userName: 'Ananya Patel', date: today, startTime: '14:00', status: 'scheduled' },
  { id: 'sh-3', outletId: 'out-1', userId: 'u-6', userName: 'Rohit Singh', date: daysAgo(1), startTime: '09:00', endTime: '15:00', status: 'completed', openingCash: 2000, closingCash: 8500, totalSales: 12400, ordersCount: 31 },
  { id: 'sh-4', outletId: 'out-1', userId: 'u-7', userName: 'Ananya Patel', date: daysAgo(1), startTime: '15:00', endTime: '23:00', status: 'completed', openingCash: 8500, closingCash: 4200, totalSales: 21800, ordersCount: 44 },
];

export function getAgingStats() {
  const buckets = { '0-7': 0, '8-15': 0, '16-30': 0, '30+': 0 };
  const values = { '0-7': 0, '8-15': 0, '16-30': 0, '30+': 0 };
  STOCK_BATCHES.forEach(b => {
    buckets[b.agingBucket]++;
    values[b.agingBucket] += b.remainingQuantity * b.costPerUnit;
  });
  return { buckets, values };
}

export function getTodayRevenue() {
  return DAILY_SUMMARIES[0]?.totalRevenue ?? 0;
}

export function getUnreadAlertCount() {
  return ALERTS.filter(a => !a.isRead).length;
}

// ─── Loyalty Config ──────────────────────────────────────────────
export const LOYALTY_CONFIG: LoyaltyConfig = {
  pointsPerRupee: 1,
  redemptionThreshold: 100,
  redemptionValue: 10,
  pointsExpiry: 365,
  referralBonus: 200,
  birthdayMultiplier: 3,
  tiers: [
    { name: 'bronze', label: 'Bronze', minPoints: 0, multiplier: 1, color: 'text-amber-700', perks: ['1 pt per ₹1 spent', 'Birthday bonus 3x'] },
    { name: 'silver', label: 'Silver', minPoints: 1000, multiplier: 1.25, color: 'text-slate-500', perks: ['1.25x points', 'Priority seating', 'Free dessert on birthday'] },
    { name: 'gold', label: 'Gold', minPoints: 5000, multiplier: 1.5, color: 'text-yellow-500', perks: ['1.5x points', 'Complimentary starter', 'Exclusive events'] },
    { name: 'platinum', label: 'Platinum', minPoints: 15000, multiplier: 2, color: 'text-violet-500', perks: ['2x points', 'Chef\'s table access', 'Personal concierge', '10% off every bill'] },
  ],
};

// ─── Customers ───────────────────────────────────────────────────
export const CUSTOMERS: Customer[] = [
  { id: 'cust-1', organizationId: 'org-1', name: 'Priya Sharma', phone: '9876543210', email: 'priya@gmail.com', loyaltyPoints: 8420, totalSpend: 84200, visitCount: 47, tier: 'gold', referralCode: 'PRIYA200', referralCount: 6, cashbackBalance: 180, joinedAt: new Date('2023-01-15'), lastVisitAt: new Date('2026-04-28'), tags: ['regular', 'vip'] },
  { id: 'cust-2', organizationId: 'org-1', name: 'Rahul Verma', phone: '9845678901', email: 'rahul.v@outlook.com', loyaltyPoints: 17300, totalSpend: 173000, visitCount: 89, tier: 'platinum', referralCode: 'RAHUL500', referralCount: 12, cashbackBalance: 420, joinedAt: new Date('2022-08-10'), lastVisitAt: new Date('2026-04-29'), tags: ['regular', 'high-value'] },
  { id: 'cust-3', organizationId: 'org-1', name: 'Anita Desai', phone: '9712345678', email: 'anita.d@gmail.com', loyaltyPoints: 2140, totalSpend: 21400, visitCount: 18, tier: 'silver', referralCode: 'ANITA100', referralCount: 2, cashbackBalance: 50, joinedAt: new Date('2023-06-22'), lastVisitAt: new Date('2026-04-20'), tags: [] },
  { id: 'cust-4', organizationId: 'org-1', name: 'Suresh Nair', phone: '9654321098', loyaltyPoints: 560, totalSpend: 5600, visitCount: 7, tier: 'bronze', referralCode: 'SURESH50', referralCount: 1, cashbackBalance: 0, joinedAt: new Date('2024-01-05'), lastVisitAt: new Date('2026-04-15'), tags: [] },
  { id: 'cust-5', organizationId: 'org-1', name: 'Meera Iyer', phone: '9823456789', email: 'meera@yahoo.com', loyaltyPoints: 5200, totalSpend: 52000, visitCount: 31, tier: 'gold', referralCode: 'MEERA300', referralCount: 4, cashbackBalance: 90, joinedAt: new Date('2023-02-18'), lastVisitAt: new Date('2026-04-27'), tags: ['regular'] },
  { id: 'cust-6', organizationId: 'org-1', name: 'Karan Malhotra', phone: '9967812345', email: 'karan.m@gmail.com', loyaltyPoints: 3780, totalSpend: 37800, visitCount: 24, tier: 'silver', referralCode: 'KARAN150', referralCount: 3, cashbackBalance: 70, joinedAt: new Date('2023-04-10'), lastVisitAt: new Date('2026-04-22'), tags: [] },
  { id: 'cust-7', organizationId: 'org-1', name: 'Deepa Krishnan', phone: '9741236540', loyaltyPoints: 920, totalSpend: 9200, visitCount: 9, tier: 'bronze', referralCode: 'DEEPA80', referralCount: 0, cashbackBalance: 20, joinedAt: new Date('2024-03-12'), lastVisitAt: new Date('2026-04-18'), tags: [] },
  { id: 'cust-8', organizationId: 'org-1', name: 'Amit Joshi', phone: '9812674530', email: 'amit.j@gmail.com', loyaltyPoints: 12800, totalSpend: 128000, visitCount: 64, tier: 'platinum', referralCode: 'AMIT400', referralCount: 8, cashbackBalance: 300, joinedAt: new Date('2022-11-28'), lastVisitAt: new Date('2026-04-29'), tags: ['regular', 'high-value'] },
  { id: 'cust-9', organizationId: 'org-1', name: 'Sunita Reddy', phone: '9634512870', email: 'sunita.r@hotmail.com', loyaltyPoints: 1640, totalSpend: 16400, visitCount: 14, tier: 'silver', referralCode: 'SUNITA120', referralCount: 1, cashbackBalance: 30, joinedAt: new Date('2023-09-05'), lastVisitAt: new Date('2026-04-16'), tags: [] },
  { id: 'cust-10', organizationId: 'org-1', name: 'Vikram Patel', phone: '9756341289', email: 'vikram.p@gmail.com', loyaltyPoints: 320, totalSpend: 3200, visitCount: 4, tier: 'bronze', referralCode: 'VIKRAM30', referralCount: 0, cashbackBalance: 0, joinedAt: new Date('2024-04-01'), lastVisitAt: new Date('2026-04-10'), tags: [] },
  { id: 'cust-11', organizationId: 'org-1', name: 'Nisha Gupta', phone: '9845123670', loyaltyPoints: 6100, totalSpend: 61000, visitCount: 38, tier: 'gold', referralCode: 'NISHA250', referralCount: 5, cashbackBalance: 120, joinedAt: new Date('2023-01-30'), lastVisitAt: new Date('2026-04-25'), tags: ['regular'] },
  { id: 'cust-12', organizationId: 'org-1', name: 'Rajesh Kumar', phone: '9712890345', email: 'rajesh.k@gmail.com', loyaltyPoints: 450, totalSpend: 4500, visitCount: 5, tier: 'bronze', referralCode: 'RAJESH40', referralCount: 0, cashbackBalance: 0, joinedAt: new Date('2024-02-14'), lastVisitAt: new Date('2026-04-08'), tags: [] },
  { id: 'cust-13', organizationId: 'org-1', name: 'Pooja Agarwal', phone: '9867453210', email: 'pooja.a@gmail.com', loyaltyPoints: 2890, totalSpend: 28900, visitCount: 21, tier: 'silver', referralCode: 'POOJA130', referralCount: 2, cashbackBalance: 60, joinedAt: new Date('2023-07-19'), lastVisitAt: new Date('2026-04-24'), tags: [] },
  { id: 'cust-14', organizationId: 'org-1', name: 'Sanjay Mehta', phone: '9923456781', loyaltyPoints: 19800, totalSpend: 198000, visitCount: 102, tier: 'platinum', referralCode: 'SANJAY600', referralCount: 15, cashbackBalance: 500, joinedAt: new Date('2022-06-05'), lastVisitAt: new Date('2026-04-29'), tags: ['regular', 'high-value', 'vip'] },
  { id: 'cust-15', organizationId: 'org-1', name: 'Kavya Singh', phone: '9745678230', email: 'kavya.s@gmail.com', loyaltyPoints: 1100, totalSpend: 11000, visitCount: 11, tier: 'silver', referralCode: 'KAVYA90', referralCount: 1, cashbackBalance: 25, joinedAt: new Date('2023-11-10'), lastVisitAt: new Date('2026-04-21'), tags: [] },
];

// ─── Kitchen Orders ───────────────────────────────────────────────
export const KITCHEN_ORDERS: KitchenOrder[] = [
  { id: 'ko-1', orderNumber: 'ORD-1042', tableId: 'T4', tableName: 'Table 4', source: 'qr', status: 'new', items: [{ name: 'Butter Chicken', quantity: 2 }, { name: 'Garlic Naan', quantity: 4 }, { name: 'Dal Makhani', quantity: 1 }], customerName: 'Rahul V.', createdAt: new Date(Date.now() - 3 * 60000), outletId: 'out-1', priority: 'normal' },
  { id: 'ko-2', orderNumber: 'ORD-1041', tableId: 'T7', tableName: 'Table 7', source: 'pos', status: 'new', items: [{ name: 'Chicken Dum Biryani', quantity: 1, variant: 'Full' }, { name: 'Sweet Lassi', quantity: 2 }], customerName: 'Walk-in', createdAt: new Date(Date.now() - 6 * 60000), outletId: 'out-1', priority: 'normal' },
  { id: 'ko-3', orderNumber: 'ORD-1040', tableId: 'T2', tableName: 'Table 2', source: 'qr', status: 'preparing', items: [{ name: 'Paneer Tikka', quantity: 1 }, { name: 'Chole Bhature', quantity: 2 }, { name: 'Masala Chai', quantity: 2 }], customerName: 'Priya S.', createdAt: new Date(Date.now() - 18 * 60000), acceptedAt: new Date(Date.now() - 15 * 60000), outletId: 'out-1', priority: 'normal' },
  { id: 'ko-4', orderNumber: 'ORD-1039', tableId: 'T9', tableName: 'Table 9', source: 'pos', status: 'preparing', items: [{ name: 'Mutton Rogan Josh', quantity: 1 }, { name: 'Butter Naan', quantity: 3 }, { name: 'Gulab Jamun', quantity: 2 }], createdAt: new Date(Date.now() - 22 * 60000), acceptedAt: new Date(Date.now() - 19 * 60000), outletId: 'out-1', priority: 'rush' },
  { id: 'ko-5', orderNumber: 'ORD-1038', tableId: 'T1', tableName: 'Table 1', source: 'qr', status: 'preparing', items: [{ name: 'Veg Samosa', quantity: 2 }, { name: 'Palak Paneer', quantity: 1 }, { name: 'Jeera Rice', quantity: 1 }, { name: 'Mango Lassi', quantity: 1 }], customerName: 'Amit J.', createdAt: new Date(Date.now() - 25 * 60000), acceptedAt: new Date(Date.now() - 22 * 60000), outletId: 'out-1', priority: 'normal' },
  { id: 'ko-6', orderNumber: 'ORD-1037', tableId: 'T6', tableName: 'Table 6', source: 'pos', status: 'ready', items: [{ name: 'Chicken Tikka', quantity: 1, variant: 'Full (8 pcs)' }, { name: 'Dal Makhani', quantity: 1 }, { name: 'Laccha Paratha', quantity: 2 }], createdAt: new Date(Date.now() - 38 * 60000), acceptedAt: new Date(Date.now() - 35 * 60000), readyAt: new Date(Date.now() - 5 * 60000), outletId: 'out-1', priority: 'normal' },
  { id: 'ko-7', orderNumber: 'ORD-1036', tableId: 'T3', tableName: 'Table 3', source: 'qr', status: 'ready', items: [{ name: 'Chicken Seekh Kebab', quantity: 2 }, { name: 'Goan Fish Curry', quantity: 1 }, { name: 'Steamed Basmati Rice', quantity: 2 }, { name: 'Cold Coffee', quantity: 2 }], customerName: 'Sanjay M.', createdAt: new Date(Date.now() - 42 * 60000), acceptedAt: new Date(Date.now() - 39 * 60000), readyAt: new Date(Date.now() - 8 * 60000), outletId: 'out-1', priority: 'normal' },
];

// ─── Marketing ───────────────────────────────────────────────────
export const MARKETING_CAMPAIGNS: MarketingCampaign[] = [
  { id: 'mc-1', name: 'Ramadan Special — Meta Ads', channel: 'meta', status: 'completed', budget: 25000, spent: 24200, impressions: 184000, clicks: 4920, conversions: 312, revenue: 187200, startDate: new Date('2026-03-01'), endDate: new Date('2026-03-31') },
  { id: 'mc-2', name: 'Google Search — Biryani Near Me', channel: 'google_ads', status: 'active', budget: 15000, spent: 9800, impressions: 92000, clicks: 3680, conversions: 198, revenue: 118800, startDate: new Date('2026-04-01'), targetAudience: 'Delhi NCR, 25–45' },
  { id: 'mc-3', name: 'Instagram Reels — Weekend Brunch', channel: 'meta', status: 'active', budget: 12000, spent: 7400, impressions: 68000, clicks: 2720, conversions: 145, revenue: 87000, startDate: new Date('2026-04-10'), targetAudience: 'Mumbai, 22–35' },
  { id: 'mc-4', name: 'Zomato Agency Campaign — April', channel: 'agency', status: 'active', budget: 40000, spent: 28000, impressions: 310000, clicks: 12400, conversions: 820, revenue: 492000, startDate: new Date('2026-04-01'), notes: 'Agency: Digital Fuel Mumbai' },
  { id: 'mc-5', name: 'SMS Blast — Loyalty Members', channel: 'sms', status: 'completed', budget: 3500, spent: 3500, impressions: 15000, clicks: 2100, conversions: 380, revenue: 228000, startDate: new Date('2026-03-15'), endDate: new Date('2026-03-16') },
  { id: 'mc-6', name: 'Google Display — Brand Awareness', channel: 'google_ads', status: 'paused', budget: 20000, spent: 8600, impressions: 420000, clicks: 1680, conversions: 64, revenue: 38400, startDate: new Date('2026-03-20') },
  { id: 'mc-7', name: 'Email Campaign — New Menu Launch', channel: 'email', status: 'completed', budget: 2000, spent: 1800, impressions: 12000, clicks: 1800, conversions: 290, revenue: 174000, startDate: new Date('2026-04-05'), endDate: new Date('2026-04-07') },
];

export const INFLUENCERS: Influencer[] = [
  { id: 'inf-1', name: 'Foodie Preet', handle: '@foodiepreet', platform: 'instagram', followers: 280000, promoCode: 'PREET15', ordersAttributed: 142, revenueAttributed: 85200, fee: 18000, status: 'active', campaignDate: new Date('2026-04-01') },
  { id: 'inf-2', name: 'Delhi Food Diaries', handle: '@delhifooddiaries', platform: 'instagram', followers: 520000, promoCode: 'DFD20', ordersAttributed: 89, revenueAttributed: 53400, fee: 35000, status: 'active', campaignDate: new Date('2026-04-15') },
  { id: 'inf-3', name: 'Kunal Eats', handle: '@kunaleats', platform: 'youtube', followers: 1200000, promoCode: 'KUNAL10', ordersAttributed: 312, revenueAttributed: 187200, fee: 75000, status: 'completed', campaignDate: new Date('2026-03-01') },
  { id: 'inf-4', name: 'Mumbai Bites', handle: '@mumbaibites', platform: 'instagram', followers: 180000, promoCode: 'MBITES10', ordersAttributed: 0, revenueAttributed: 0, fee: 12000, status: 'negotiating', campaignDate: new Date('2026-05-01') },
];
