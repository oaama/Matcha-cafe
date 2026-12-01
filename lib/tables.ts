import type { OrderItem, OrderRecord } from './types';

/** Number of dine-in tables the cashier board shows. */
export const TABLE_COUNT = 3;

export const OPEN_TABLE_STATUSES: OrderRecord['status'][] = ['NEW', 'PREPARING', 'READY'];

export type TableBill = {
  tableNumber: string;
  orders: OrderRecord[];
  items: OrderItem[];
  itemCount: number;
  subtotal: number;
  serviceFee: number;
  tax: number;
  total: number;
  openedAt: string;
  lastUpdatedAt: string;
};

export function isOpenTableOrder(order: OrderRecord): boolean {
  return order.type === 'DINE_IN'
    && Boolean(order.tableNumber?.trim())
    && OPEN_TABLE_STATUSES.includes(order.status);
}

function lineKey(item: OrderItem) {
  const options = item.selectedOptions
    .map((option) => `${option.groupId}:${option.optionAr}:${option.price}`)
    .join(',');
  return `${item.productId}|${options}|${item.notes ?? ''}`;
}

export function mergeBillItems(orders: OrderRecord[]): OrderItem[] {
  const merged: OrderItem[] = [];
  const byKey = new Map<string, OrderItem>();
  for (const order of orders) {
    for (const item of order.items) {
      const key = lineKey(item);
      const existing = byKey.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        continue;
      }
      const copy: OrderItem = { ...item, selectedOptions: item.selectedOptions.map((option) => ({ ...option })) };
      byKey.set(key, copy);
      merged.push(copy);
    }
  }
  return merged;
}

export function buildTableBill(tableNumber: string, orders: OrderRecord[]): TableBill | null {
  const openOrders = orders
    .filter((order) => isOpenTableOrder(order) && order.tableNumber?.trim() === tableNumber)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  if (openOrders.length === 0) return null;

  const items = mergeBillItems(openOrders);
  return {
    tableNumber,
    orders: openOrders,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: openOrders.reduce((sum, order) => sum + order.subtotal, 0),
    serviceFee: openOrders.reduce((sum, order) => sum + order.serviceFee, 0),
    tax: openOrders.reduce((sum, order) => sum + order.tax, 0),
    total: openOrders.reduce((sum, order) => sum + order.total, 0),
    openedAt: openOrders[0].createdAt,
    lastUpdatedAt: openOrders.reduce((latest, order) => (Date.parse(order.updatedAt) > Date.parse(latest) ? order.updatedAt : latest), openOrders[0].updatedAt),
  };
}

export function getOpenTableBills(orders: OrderRecord[]): Map<string, TableBill> {
  const bills = new Map<string, TableBill>();
  const tables = new Set(orders.filter(isOpenTableOrder).map((order) => order.tableNumber!.trim()));
  for (const tableNumber of tables) {
    const bill = buildTableBill(tableNumber, orders);
    if (bill) bills.set(tableNumber, bill);
  }
  return bills;
}

/** A single printable record for a whole table bill, so the cashier prints one receipt per table. */
export function toBillOrder(bill: TableBill, paymentMethod: 'cash' | 'card', closedAt: string): OrderRecord {
  return {
    id: `table-bill-${bill.tableNumber}`,
    orderNumber: `طاولة ${bill.tableNumber}`,
    type: 'DINE_IN',
    status: 'COMPLETED',
    tableNumber: bill.tableNumber,
    createdAt: bill.openedAt,
    updatedAt: closedAt,
    items: bill.items,
    subtotal: bill.subtotal,
    serviceFee: bill.serviceFee,
    tax: bill.tax,
    total: bill.total,
    paymentMethod,
    employeeName: bill.orders.find((order) => order.employeeName)?.employeeName,
  };
}

export function formatElapsed(from: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(from)) / 60000));
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `${minutes} د`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} س ${rest} د` : `${hours} س`;
}
