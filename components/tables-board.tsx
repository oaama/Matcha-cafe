'use client';

import { useEffect, useMemo, useState } from 'react';
import type { OrderRecord } from '@/lib/types';
import { TABLE_COUNT, formatElapsed, getOpenTableBills, toBillOrder, type TableBill } from '@/lib/tables';
import CashierOrder from './cashier-order';
import ReceiptPrint from './receipt-print';

type TablesBoardProps = {
  orders: OrderRecord[];
  onRefresh: () => void;
  shiftRequired?: boolean;
};

const statusLabels: Record<OrderRecord['status'], string> = {
  NEW: 'جديد',
  PREPARING: 'قيد التجهيز',
  READY: 'جاهز',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغي',
};

const statusStyles: Record<OrderRecord['status'], string> = {
  NEW: 'bg-amber-50 text-amber-800',
  PREPARING: 'bg-sky-50 text-sky-800',
  READY: 'bg-emerald-50 text-emerald-800',
  COMPLETED: 'bg-stone-100 text-stone-700',
  CANCELLED: 'bg-rose-50 text-rose-700',
};

export default function TablesBoard({ orders, onRefresh, shiftRequired = false }: TablesBoardProps) {
  const [activeTable, setActiveTable] = useState<string | null>(null);
  const [closing, setClosing] = useState<TableBill | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<OrderRecord | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const bills = useMemo(() => getOpenTableBills(orders), [orders]);
  const tables = useMemo(() => Array.from({ length: TABLE_COUNT }, (_, index) => String(index + 1)), []);

  const openTable = (tableNumber: string) => {
    setError('');
    setMessage('');
    setActiveTable(tableNumber);
  };

  const startClosing = (bill: TableBill) => {
    setError('');
    setMessage('');
    setPaymentMethod('cash');
    setClosing(bill);
  };

  const closeBill = async () => {
    if (!closing) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/dashboard/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tableNumber: closing.tableNumber, paymentMethod }),
      });
      const data = await response.json() as { error?: string; shiftAttributionWarning?: string; total?: number };
      if (!response.ok) {
        setError(data.error || 'تعذر إقفال الحساب');
        return;
      }
      setReceipt(toBillOrder(closing, paymentMethod, new Date().toISOString()));
      setMessage(`تم إقفال حساب طاولة ${closing.tableNumber} · ${(data.total ?? closing.total).toFixed(2)} ج.م`);
      if (data.shiftAttributionWarning) setError(data.shiftAttributionWarning);
      setClosing(null);
      onRefresh();
    } catch {
      setError('تعذر الاتصال بالخادم أثناء إقفال الحساب');
    } finally {
      setBusy(false);
    }
  };

  if (activeTable) {
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-[#dbe7e3] bg-white p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-bold text-[#232122]">طلب لطاولة {activeTable}</h2>
            <p className="mt-1 text-xs text-[#705331]">اختار الأصناف وأضفها — بتتحسب على حساب الطاولة، والحساب يتقفل لما يدفعوا.</p>
          </div>
          <button type="button" onClick={() => setActiveTable(null)} className="rounded-xl border border-[#dbe7e3] bg-[#eef5f3] px-4 py-2.5 text-sm font-semibold text-[#176f68] transition hover:bg-[#dfeeea] active:scale-95">رجوع للطاولات</button>
        </div>
        {shiftRequired ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">ابدأ الشيفت الأول قبل ما تضيف طلبات.</p> : null}
        <CashierOrder fixedTable={activeTable} onCreated={() => { setMessage(''); onRefresh(); }} />
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="rounded-[1.5rem] border border-[#dbe7e3] bg-white p-4 sm:p-5">
        <h2 className="text-xl font-bold text-[#232122]">الطاولات</h2>
        <p className="mt-1 text-sm text-[#705331]">{TABLE_COUNT} طاولات · كل طاولة بتشيل طلبها الكامل، والكاشير بيقفل الحساب لما العميل يدفع أو يمشي.</p>
        {shiftRequired ? <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">ابدأ الشيفت الأول قبل ما تضيف طلبات أو تقفل حسابات.</p> : null}
        {message ? <p role="status" className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{message}</p> : null}
        {error ? <p role="alert" className="mt-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p> : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tables.map((tableNumber) => {
          const bill = bills.get(tableNumber);
          if (!bill) {
            return (
              <article key={tableNumber} data-table={tableNumber} className="flex flex-col justify-between rounded-2xl border border-dashed border-[#cfe0db] bg-[#f7fbfa] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#7b8f8a]">طاولة</p>
                    <p className="text-3xl font-bold text-[#176f68]">{tableNumber}</p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7b8f8a]">فاضية</span>
                </div>
                <button type="button" disabled={shiftRequired} data-action="open" onClick={() => openTable(tableNumber)} className="mt-5 w-full rounded-xl bg-[#176f68] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#115b56] active:scale-[.99] disabled:opacity-50">افتح طلب</button>
              </article>
            );
          }
          return (
            <article key={tableNumber} data-table={tableNumber} className="flex flex-col rounded-2xl border border-[#b8d7d1] bg-white p-4 shadow-[0_6px_20px_rgba(23,111,104,.07)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#7b8f8a]">طاولة</p>
                  <p className="text-3xl font-bold text-[#176f68]">{tableNumber}</p>
                </div>
                <span className="rounded-full bg-[#e3f1ee] px-2.5 py-1 text-[11px] font-semibold text-[#115b56]">مفتوحة · {formatElapsed(bill.openedAt, now)}</span>
              </div>

              <div className="mt-3 space-y-1.5">
                {bill.orders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#f6faf9] px-2.5 py-1.5 text-xs">
                    <span className="font-semibold text-[#315d58]" dir="ltr">#{order.orderNumber}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyles[order.status]}`}>{statusLabels[order.status]}</span>
                    <span className="font-semibold text-[#403d33]">{order.total.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#dbe7e3] pt-3">
                <span className="text-xs text-[#705331]">{bill.itemCount} صنف · {bill.orders.length} طلب</span>
                <span className="text-lg font-bold text-[#176f68]">{bill.total.toFixed(2)} <span className="text-xs font-medium">ج.م</span></span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={shiftRequired} data-action="add" onClick={() => openTable(tableNumber)} className="rounded-xl bg-[#eef5f3] px-3 py-2.5 text-sm font-semibold text-[#176f68] transition hover:bg-[#dfeeea] active:scale-95 disabled:opacity-50">أضف طلب</button>
                <button type="button" disabled={shiftRequired || busy} data-action="close" onClick={() => startClosing(bill)} className="rounded-xl bg-[#6B8136] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5d702f] active:scale-95 disabled:opacity-50">إقفال الحساب</button>
              </div>
              <button type="button" data-action="preview" onClick={() => setReceipt(toBillOrder(bill, 'cash', new Date().toISOString()))} className="mt-2 w-full rounded-xl border border-[#dbe7e3] px-3 py-2 text-xs font-semibold text-[#315d58] transition hover:bg-[#f6faf9]">معاينة الفاتورة</button>
            </article>
          );
        })}
      </div>

      {closing ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
          <div role="dialog" aria-modal="true" aria-label={`إقفال حساب طاولة ${closing.tableNumber}`} className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[1.5rem] bg-white p-5 shadow-2xl sm:rounded-[1.5rem]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#232122]">إقفال حساب طاولة {closing.tableNumber}</h3>
              <button type="button" onClick={() => setClosing(null)} aria-label="إغلاق" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f1f6f4] text-xl">×</button>
            </div>

            <div className="space-y-2 rounded-xl bg-[#f6faf9] p-3">
              {closing.items.map((item, index) => (
                <div key={`${item.productId}-${index}`} className="flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold text-[#232122]">{item.quantity} × {item.nameAr}</p>
                    {item.selectedOptions.length ? <p className="text-[11px] text-[#705331]">{item.selectedOptions.map((option) => option.optionAr).join('، ')}</p> : null}
                  </div>
                  <span className="shrink-0 font-semibold text-[#403d33]">{(item.unitPrice * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1 text-sm">
              <p className="flex justify-between text-[#705331]"><span>المجموع</span><span>{closing.subtotal.toFixed(2)} ج.م</span></p>
              {closing.serviceFee ? <p className="flex justify-between text-[#705331]"><span>الخدمة</span><span>{closing.serviceFee.toFixed(2)} ج.م</span></p> : null}
              {closing.tax ? <p className="flex justify-between text-[#705331]"><span>الضريبة</span><span>{closing.tax.toFixed(2)} ج.م</span></p> : null}
              <p className="flex justify-between border-t border-dashed border-[#dbe7e3] pt-2 text-base font-bold text-[#176f68]"><span>الإجمالي</span><span>{closing.total.toFixed(2)} ج.م</span></p>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-[#705331]">طريقة الدفع</p>
              <div className="flex gap-2">
                {([['cash', 'كاش'], ['card', 'بطاقة']] as const).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={paymentMethod === value} onClick={() => setPaymentMethod(value)} className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold transition active:scale-95 ${paymentMethod === value ? 'bg-[#176f68] text-white' : 'bg-[#eef5f3] text-[#4f6762] hover:bg-[#dfeeea]'}`}>{label}</button>
                ))}
              </div>
            </div>

            {error ? <p role="alert" className="mt-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p> : null}

            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setClosing(null)} className="flex-1 rounded-xl border border-[#dbe7e3] px-4 py-3 text-sm font-semibold text-[#705331]">إلغاء</button>
              <button type="button" disabled={busy} onClick={() => void closeBill()} className="flex-[1.4] rounded-xl bg-[#6B8136] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#5d702f] disabled:opacity-50">{busy ? 'جارٍ الإقفال…' : 'تم الدفع — اقفل الحساب'}</button>
            </div>
          </div>
        </div>
      ) : null}

      {receipt ? <ReceiptPrint order={receipt} onClose={() => setReceipt(null)} /> : null}
    </section>
  );
}
