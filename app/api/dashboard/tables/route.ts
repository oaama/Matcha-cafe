import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getOrderRepository } from '@/lib/order-repository';
import { requireStaffRole } from '@/lib/staff-api';
import { getActiveShift, listShifts } from '@/lib/shift-repository';
import { getShiftsCoveringTimestamp } from '@/lib/shift-time';

const closeBillSchema = z.object({
  tableNumber: z.string().trim().min(1).max(10),
  paymentMethod: z.enum(['cash', 'card']).default('cash'),
});

export async function POST(request: Request) {
  const staff = await requireStaffRole();
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = closeBillSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid close-bill payload' }, { status: 400 });
  }

  const { tableNumber, paymentMethod } = parsed.data;
  const updatedAt = new Date().toISOString();

  try {
    let attribution: { shiftId: string; employeeId: string; employeeName: string } | undefined;
    let shiftAttributionWarning: string | undefined;

    if (staff.role === 'EMPLOYEE') {
      const activeShift = await getActiveShift(staff.id);
      if (!activeShift) {
        return NextResponse.json({ error: 'ابدأ الشيفت قبل إقفال الحساب.' }, { status: 409 });
      }
      attribution = { shiftId: activeShift.id, employeeId: staff.id, employeeName: staff.username };
    } else {
      const coveringShifts = getShiftsCoveringTimestamp(await listShifts(), updatedAt);
      if (coveringShifts.length === 1) {
        const [shift] = coveringShifts;
        attribution = { shiftId: shift.id, employeeId: shift.employeeId, employeeName: shift.username };
      } else {
        shiftAttributionWarning = coveringShifts.length
          ? 'تم إقفال الحساب، لكن لم يُربط بشيفت لأن أكثر من موظف كان يعمل في الوقت نفسه.'
          : 'تم إقفال الحساب، لكن لم يكن هناك شيفت موظف نشط لربطه بالتقرير.';
      }
    }

    const orders = await getOrderRepository().closeTableBill(tableNumber, paymentMethod, updatedAt, attribution);
    if (orders.length === 0) {
      return NextResponse.json({ error: 'مفيش طلبات مفتوحة على الطاولة دي.' }, { status: 409 });
    }

    return NextResponse.json({
      ok: true,
      tableNumber,
      paymentMethod,
      closedAt: updatedAt,
      orders,
      total: orders.reduce((sum, order) => sum + order.total, 0),
      shiftAttributionWarning,
    });
  } catch (error) {
    console.error('Unable to close table bill:', error);
    return NextResponse.json({ error: 'Unable to close table bill' }, { status: 500 });
  }
}
