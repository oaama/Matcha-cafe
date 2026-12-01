import { describe, expect, it } from 'vitest';
import { buildTableBill, getOpenTableBills, mergeBillItems, toBillOrder } from './tables';
import { clearMockOrders, getOrderRepository } from './order-repository';
import type { OrderItem, OrderRecord } from './types';

function item(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    productId: 'matcha-2',
    quantity: 1,
    unitPrice: 70,
    nameAr: 'ماتشا لاتيه',
    nameEn: 'Matcha Latte',
    selectedOptions: [],
    ...overrides,
  };
}

function order(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id: 'o1',
    orderNumber: 'M-1',
    type: 'DINE_IN',
    status: 'NEW',
    tableNumber: '1',
    createdAt: '2026-12-01T18:00:00.000Z',
    updatedAt: '2026-12-01T18:00:00.000Z',
    items: [item()],
    subtotal: 70,
    serviceFee: 0,
    tax: 0,
    total: 70,
    ...overrides,
  };
}

describe('table bills', () => {
  it('keeps only open dine-in orders for the table', () => {
    const bills = getOpenTableBills([
      order({ id: 'a', status: 'NEW' }),
      order({ id: 'b', status: 'COMPLETED' }),
      order({ id: 'c', status: 'CANCELLED' }),
      order({ id: 'd', type: 'TAKEAWAY', tableNumber: undefined }),
      order({ id: 'e', tableNumber: '2', status: 'READY' }),
    ]);
    expect([...bills.keys()].sort()).toEqual(['1', '2']);
    expect(bills.get('1')?.orders).toHaveLength(1);
  });

  it('adds up rounds into one bill total', () => {
    const bill = buildTableBill('1', [
      order({ id: 'a', total: 70, subtotal: 70, items: [item({ quantity: 2 })] }),
      order({ id: 'b', total: 105, subtotal: 105, items: [item({ productId: 'pancake', nameAr: 'بان كيك', quantity: 1, unitPrice: 105 })] }),
    ]);
    expect(bill).not.toBeNull();
    expect(bill!.orders).toHaveLength(2);
    expect(bill!.total).toBe(175);
    expect(bill!.itemCount).toBe(3);
  });

  it('merges identical lines but keeps different options apart', () => {
    const merged = mergeBillItems([
      order({ id: 'a', items: [item({ quantity: 1 }), item({ quantity: 2 })] }),
      order({ id: 'b', items: [item({ quantity: 1, selectedOptions: [{ groupId: 'sugar', optionAr: 'سكر زيادة', optionEn: 'Extra sugar', price: 0 }] })] }),
    ]);
    expect(merged).toHaveLength(2);
    expect(merged.find((line) => line.selectedOptions.length === 0)?.quantity).toBe(3);
    expect(merged.find((line) => line.selectedOptions.length === 1)?.quantity).toBe(1);
  });

  it('returns no bill for an empty table', () => {
    expect(buildTableBill('3', [order({ tableNumber: '1' })])).toBeNull();
  });

  it('builds one printable record with the chosen payment method', () => {
    const bill = buildTableBill('1', [order({ id: 'a', total: 70, employeeName: 'سارة' })])!;
    const record = toBillOrder(bill, 'card', '2026-12-01T19:00:00.000Z');
    expect(record.orderNumber).toBe('طاولة 1');
    expect(record.paymentMethod).toBe('card');
    expect(record.total).toBe(70);
    expect(record.employeeName).toBe('سارة');
  });
});

describe('closing a table bill', () => {
  it('settles every open order on the table and leaves other tables alone', async () => {
    clearMockOrders();
    const repository = getOrderRepository();
    await repository.create(order({ id: 'a', orderNumber: 'M-A', tableNumber: '1' }));
    await repository.create(order({ id: 'b', orderNumber: 'M-B', tableNumber: '1', status: 'READY' }));
    await repository.create(order({ id: 'c', orderNumber: 'M-C', tableNumber: '2' }));
    await repository.create(order({ id: 'd', orderNumber: 'M-D', tableNumber: '1', status: 'COMPLETED' }));

    const closed = await repository.closeTableBill('1', 'card', '2026-12-01T20:00:00.000Z', { shiftId: 's1', employeeId: 'e1', employeeName: 'سارة' });
    expect(closed.map((entry) => entry.id).sort()).toEqual(['a', 'b']);

    const all = await repository.list();
    const first = all.find((entry) => entry.id === 'a')!;
    expect(first.status).toBe('COMPLETED');
    expect(first.paymentMethod).toBe('card');
    expect(first.paidAt).toBe('2026-12-01T20:00:00.000Z');
    expect(first.shiftId).toBe('s1');
    expect(all.find((entry) => entry.id === 'c')!.status).toBe('NEW');
    expect(all.find((entry) => entry.id === 'd')!.paidAt).toBeUndefined();
  });

  it('returns nothing when the table has no open orders', async () => {
    clearMockOrders();
    const repository = getOrderRepository();
    await repository.create(order({ id: 'x', tableNumber: '3', status: 'COMPLETED' }));
    expect(await repository.closeTableBill('3', 'cash', '2026-12-01T20:00:00.000Z')).toEqual([]);
  });
});
