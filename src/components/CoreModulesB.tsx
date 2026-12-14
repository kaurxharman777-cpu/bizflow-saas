import React, { useEffect, useState } from 'react';
import { AlertTriangle, Minus, Plus, Printer } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { formatMoney } from '../shared/catalog.ts';
import type {
  BusinessWorkspace,
  InventoryItem,
  InvoiceItem,
  PaymentItem,
  SalesOrderItem,
} from '../types/bizflow.ts';

// 5. SALES MODULE
export const SalesModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [orders, setOrders] = useState<SalesOrderItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    itemName: '',
    qty: 1,
    unitPrice: 150,
    discount: 0,
    taxRate: 8,
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/sales`);
    const json = await res.json();
    setOrders(json.orders || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const createOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/sales`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({ customerName: '', itemName: '', qty: 1, unitPrice: 150, discount: 0, taxRate: 8 });
    setShowForm(false);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Sales & Orders</h1>
          <p className="text-xs text-slate-500">Order ledger with automated subtotal, discount, and tax calculations.</p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> Record Sale
        </button>
      </div>

      {showForm && (
        <form onSubmit={createOrder} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Customer Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required placeholder="Product / Service *" value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" min={1} placeholder="Qty" value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" min={0} step="0.01" placeholder="Unit Price" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" min={0} step="0.01" placeholder="Discount" value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" min={0} step="0.1" placeholder="Tax %" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Save Order</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">Order #</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4 text-right">Tax & Discount</th>
              <th className="py-3 px-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">{o.orderNumber}</td>
                <td className="py-3 px-4">{o.customerName}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{o.orderDate}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                  +{formatMoney(o.tax, business.currency)} / -{formatMoney(o.discount, business.currency)}
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatMoney(o.total, business.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 6. INVOICES MODULE (WITH PRINTABLE PDF)
export const InvoicesModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [previewInv, setPreviewInv] = useState<InvoiceItem | null>(null);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    description: '',
    qty: 1,
    unitPrice: 250,
    taxRate: 8,
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/invoices`);
    const json = await res.json();
    setInvoices(json.invoices || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/invoices`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({ customerName: '', customerEmail: '', description: '', qty: 1, unitPrice: 250, taxRate: 8, dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) });
    setShowForm(false);
    load();
  };

  const updateStatus = async (id: number, status: string) => {
    await authFetch(`/api/b/${business.id}/invoices/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Invoices & PDF Export</h1>
          <p className="text-xs text-slate-500">Issue numbered invoices, monitor overdue balances, and download printable PDFs.</p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> Create Invoice
        </button>
      </div>

      {showForm && (
        <form onSubmit={createInvoice} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Customer Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Customer Email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required placeholder="Line Item Description *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" min={1} placeholder="Qty" value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" min={0} step="0.01" placeholder="Unit Price" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Issue Invoice</button>
          </div>
        </form>
      )}

      {previewInv && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white text-slate-900 p-8 space-y-6">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold">{business.name}</h2>
              <p className="text-xs text-slate-500">{business.address} · {business.email}</p>
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-bold">{previewInv.invoiceNumber}</div>
              <div className="text-xs text-slate-500">Due: {previewInv.dueDate} · Status: {previewInv.status}</div>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Billed To</div>
            <div className="text-sm font-semibold">{previewInv.customerName}</div>
            <div className="text-xs text-slate-500">{previewInv.customerEmail}</div>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Unit Price</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewInv.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2">{it.description}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{it.qty}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatMoney(it.unitPrice, business.currency)}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatMoney(it.qty * it.unitPrice, business.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end border-t border-slate-200 pt-4 text-xs">
            <div className="w-56 space-y-1">
              <div className="flex justify-between"><span>Subtotal</span><span className="font-mono">{formatMoney(previewInv.subtotal, business.currency)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span className="font-mono">{formatMoney(previewInv.tax, business.currency)}</span></div>
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-200"><span>Total</span><span className="font-mono">{formatMoney(previewInv.total, business.currency)}</span></div>
            </div>
          </div>
          <div className="flex justify-end gap-2 no-print">
            <button type="button" onClick={() => setPreviewInv(null)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">Close Preview</button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">
              <Printer className="h-3.5 w-3.5" /> Download / Print PDF
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto no-print">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">Invoice #</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Due Date</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4 text-right">PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">{inv.invoiceNumber}</td>
                <td className="py-3 px-4">{inv.customerName}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{inv.dueDate}</td>
                <td className="py-3 px-4">
                  <select
                    value={inv.status}
                    onChange={(e) => updateStatus(inv.id, e.target.value)}
                    className={`rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-medium ${
                      inv.status === 'Overdue' ? 'text-red-600' : inv.status === 'Paid' ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    <option value="Draft">Draft</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Paid">Paid</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{formatMoney(inv.total, business.currency)}</td>
                <td className="py-3 px-4 text-right">
                  <button type="button" onClick={() => setPreviewInv(inv)} className="inline-flex items-center gap-1 text-indigo-600 hover:underline cursor-pointer">
                    <Printer className="h-3.5 w-3.5" /> PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 7. PAYMENTS MODULE
export const PaymentsModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    invoiceId: '',
    customerName: '',
    amount: 0,
    method: 'Card',
  });

  const load = async () => {
    const [pRes, iRes] = await Promise.all([
      authFetch(`/api/b/${business.id}/payments`).then((r) => r.json()),
      authFetch(`/api/b/${business.id}/invoices`).then((r) => r.json()),
    ]);
    setPayments(pRes.payments || []);
    setInvoices((iRes.invoices || []).filter((i: InvoiceItem) => i.status !== 'Paid'));
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        invoiceId: form.invoiceId ? Number(form.invoiceId) : null,
        customerName: form.customerName || 'Client',
        amount: form.amount,
        method: form.method,
      }),
    });
    setShowForm(false);
    load();
  };

  const refund = async (id: number) => {
    await authFetch(`/api/b/${business.id}/payments/${id}/refund`, { method: 'POST' });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Payment Tracking</h1>
          <p className="text-xs text-slate-500">Record completed payments, link unpaid invoices, and issue refunds.</p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> Record Payment
        </button>
      </div>

      {showForm && (
        <form onSubmit={recordPayment} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={form.invoiceId}
              onChange={(e) => {
                const inv = invoices.find((i) => String(i.id) === e.target.value);
                setForm({
                  ...form,
                  invoiceId: e.target.value,
                  customerName: inv ? inv.customerName : form.customerName,
                  amount: inv ? inv.total : form.amount,
                });
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            >
              <option value="">Standalone Payment</option>
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.invoiceNumber} · {i.customerName} ({formatMoney(i.total, business.currency)})
                </option>
              ))}
            </select>
            <input required placeholder="Customer Name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required type="number" step="0.01" placeholder="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="Card">Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Online">Online Gateway</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Save Payment</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">Reference</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Method</th>
              <th className="py-3 px-4">Paid Date</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-mono text-slate-900 dark:text-white">{p.reference} {p.invoiceNumber ? `(${p.invoiceNumber})` : ''}</td>
                <td className="py-3 px-4">{p.customerName}</td>
                <td className="py-3 px-4">{p.method}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{p.paidAt}</td>
                <td className={`py-3 px-4 font-medium ${p.status === 'Refunded' ? 'text-amber-600' : 'text-emerald-600'}`}>{p.status}</td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{formatMoney(p.amount, business.currency)}</td>
                <td className="py-3 px-4 text-right">
                  {p.status === 'Completed' && (
                    <button type="button" onClick={() => refund(p.id)} className="text-red-600 hover:underline cursor-pointer">
                      Refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 8. INVENTORY MODULE
export const InventoryModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    category: 'General',
    itemType: 'Product',
    unitPrice: 50,
    stockQty: 20,
    reorderLevel: 5,
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/inventory`);
    const json = await res.json();
    setItems(json.items || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/inventory`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({ sku: '', name: '', category: 'General', itemType: 'Product', unitPrice: 50, stockQty: 20, reorderLevel: 5 });
    setShowForm(false);
    load();
  };

  const adjust = async (id: number, delta: number) => {
    await authFetch(`/api/b/${business.id}/inventory/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    });
    load();
  };

  const visible = lowStockOnly ? items.filter((i) => i.status !== 'In Stock') : items;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Inventory & Catalog</h1>
          <p className="text-xs text-slate-500">Products, services, stock counts, and automated low-stock alerts.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
              lowStockOnly ? 'bg-amber-600 text-white border-amber-600' : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
            }`}
          >
            Low Stock Only
          </button>
          <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Plus className="h-3.5 w-3.5" /> Add SKU / Service
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={addItem} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Item Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="Product">Product</option>
              <option value="Service">Service</option>
            </select>
            <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" step="0.01" placeholder="Unit Price" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" placeholder="Initial Stock" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Save Item</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">SKU</th>
              <th className="py-3 px-4">Item</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4 text-right">Price</th>
              <th className="py-3 px-4 text-right">Stock</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((it) => (
              <tr key={it.id}>
                <td className="py-3 px-4 font-mono text-slate-500">{it.sku}</td>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{it.name} <span className="text-slate-400">· {it.itemType}</span></td>
                <td className="py-3 px-4">{it.category}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(it.unitPrice, business.currency)}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2 font-mono tabular-nums">
                    <button type="button" onClick={() => adjust(it.id, -1)} className="rounded border border-slate-200 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><Minus className="h-3 w-3" /></button>
                    <span className="w-7 text-center">{it.stockQty}</span>
                    <button type="button" onClick={() => adjust(it.id, 1)} className="rounded border border-slate-200 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><Plus className="h-3 w-3" /></button>
                  </div>
                </td>
                <td className={`py-3 px-4 font-medium ${it.status === 'In Stock' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {it.status !== 'In Stock' && <AlertTriangle className="h-3.5 w-3.5 inline mr-1" />}
                  {it.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
