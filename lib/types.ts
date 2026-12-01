export type OrderStatus = 'NEW' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED';
export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
export type CustomerFollowUpStatus = 'NEW' | 'CONTACTED' | 'FOLLOW_UP' | 'NO_FOLLOW_UP';

export type CustomerRecord = {
  phoneKey: string;
  phone: string;
  name: string;
  address?: string;
  firstOrderAt: string;
  lastOrderAt: string;
  orderCount: number;
  completedOrderCount: number;
  totalSpent: number;
  lastOrderNumber: string;
  lastOrderStatus: OrderStatus;
  followUpStatus: CustomerFollowUpStatus;
  note: string;
  lastContactedAt?: string;
};

export type CatalogGroup = {
  id: string;
  ar: string;
  en: string;
  required: boolean;
  multi: boolean;
  options: Array<{ ar: string; en: string; price: number; default?: boolean }>;
};

export type Product = {
  id: string;
  categoryId: string;
  ar: string;
  en: string;
  descriptionAr: string;
  descriptionEn: string;
  price: number;
  image?: string;
  available: boolean;
  bestSeller?: boolean;
  featured?: boolean;
  groups: string[];
  offerPrice?: number;
  displayOrder?: number;
};

export type Category = {
  id: string;
  ar: string;
  en: string;
  station: 'bar' | 'kitchen';
  displayOrder: number;
  active: boolean;
};

export type OrderItem = {
  productId: string;
  quantity: number;
  unitPrice: number;
  nameAr: string;
  nameEn: string;
  selectedOptions: Array<{ groupId: string; optionAr: string; optionEn: string; price: number }>;
  notes?: string;
};

export type InventoryConsumption = {
  itemId: string;
  quantity: number;
};

export type OrderRecord = {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  tableNumber?: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  subtotal: number;
  serviceFee: number;
  tax: number;
  total: number;
  notes?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  additionalAddressDetails?: string;
  deliveryInstructions?: string;
  paymentMethod?: 'cash' | 'card';
  paidAt?: string;
  shiftId?: string;
  employeeId?: string;
  employeeName?: string;
  inventoryConsumption?: InventoryConsumption[];
  inventoryCostSnapshot?: number;
};

export type InventoryItem = {
  id: string;
  type: 'product' | 'ingredient';
  productId?: string;
  name: string;
  unit: string;
  category?: string;
  unitCost?: number;
  costQuantity?: number;
  quantity: number;
  lowStockThreshold: number;
  trackStock: boolean;
};

export type ProductRecipe = {
  productId: string;
  ingredients: Array<{ itemId: string; quantity: number }>;
  productionQuantity?: number;
};

export type InventoryMovement = {
  id: string;
  itemId: string;
  itemName: string;
  itemType: InventoryItem['type'];
  quantity: number;
  reason: 'adjustment' | 'sale' | 'cancellation' | 'purchase';
  referenceId?: string;
  note?: string;
  performedBy?: string;
  previousBalance?: number;
  newBalance?: number;
  createdAt: string;
};
