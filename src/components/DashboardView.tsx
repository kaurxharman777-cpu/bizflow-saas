import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  Plus,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { formatMoney, type ModuleKey } from '../shared/catalog.ts';
import type {
  AppointmentItem,
  BranchItem,
  BusinessWorkspace,
  DashboardWidgetConfig,
  InventoryItem,
  InvoiceItem,
  NotificationItem,
  TaskItem,
} from '../types/bizflow.ts';

interface DashboardViewProps {
  business: BusinessWorkspace;
  onNavigate: (tab: string) => void;
  onBusinessUpdated: (biz: BusinessWorkspace) => void;
}

interface DashboardPayload {
  branches: BranchItem[];
  kpis: {
    totalRevenue: number | null;
    pendingReceivables: number | null;
    overdueCount: number;
    customerCount: number;
    leadCount: number;
    pipelineValue: number | null;
    appointmentCount: number;
    lowStockCount: number;
    openTaskCount: number;
    teamCount: number;
    presentToday: number;
  };
  upcomingAppointments: AppointmentItem[];
  pendingInvoices: InvoiceItem[];
  lowStockItems: InventoryItem[];
  openTasks: TaskItem[];
  notifications: NotificationItem[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  business,
  onNavigate,
  onBusinessUpdated,
}) => {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>('');
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'ytd'>('30d');
  const [showCustomize, setShowCustomize] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = branchFilter ? `?branchId=${branchFilter}&range=${dateRange}` : `?range=${dateRange}`;
      const res = await authFetch(`/api/b/${business.id}/dashboard${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [business.id, branchFilter, dateRange]);

  const widgets: DashboardWidgetConfig[] = business.dashboardWidgets?.length
    ? business.dashboardWidgets
    : [
        { id: 'revenue_summary', title: 'Revenue & Collections', enabled: true, order: 0 },
        { id: 'pipeline_customers', title: 'Customers & Lead Funnel', enabled: true, order: 1 },
        { id: 'upcoming_appointments', title: 'Upcoming Appointments', enabled: true, order: 2 },
        { id: 'pending_invoices', title: 'Pending & Overdue Invoices', enabled: true, order: 3 },
        { id: 'tasks_team', title: 'Team Tasks & Attendance', enabled: true, order: 4 },
        { id: 'inventory_alerts', title: 'Low-Stock & Alerts', enabled: true, order: 5 },
      ];

  const isWidgetEnabled = (id: string) => widgets.find((w) => w.id === id)?.enabled ?? true;

  const toggleWidget = async (id: string) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w));
    const res = await authFetch(`/api/b/${business.id}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({ dashboardWidgets: next }),
    });
    if (res.ok) {
      const json = await res.json();
      onBusinessUpdated({ ...json.business, userRole: business.userRole });
    }
  };

  const hasMod = (k: ModuleKey) => business.activeModules.includes(k);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const daysUntilExpiry = business.subscriptionExpiresAt
    ? Math.ceil((new Date(business.subscriptionExpiresAt).getTime() - Date.now()) / 86400000)
    : null;
  const expiryAlert =
    business.subscriptionStatus === 'past_due'
      ? { tone: 'red', text: 'Your last DEMO subscription renewal failed. Retry Demo Checkout to restore active status.' }
      : business.subscriptionStatus === 'canceled'
        ? { tone: 'amber', text: 'Your DEMO workspace subscription is canceled. Reactivate anytime in Subscription & Billing.' }
        : business.subscriptionStatus === 'expired' || (daysUntilExpiry !== null && daysUntilExpiry <= 0)
          ? { tone: 'red', text: 'Your DEMO subscription has expired. Renew in Demo Mode to avoid interruption.' }
          : daysUntilExpiry !== null && daysUntilExpiry <= 7
            ? { tone: 'amber', text: `Subscription expiry reminder: your ${business.plan.toUpperCase()} DEMO plan expires in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? '' : 's'}.` }
            : null;

  return (
    <div className="space-y-6">
      {expiryAlert && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
            expiryAlert.tone === 'red'
              ? 'border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/30 text-red-900 dark:text-red-200'
              : 'border-amber-300 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{expiryAlert.text}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('subscription')}
            className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            Manage Demo Billing
          </button>
        </div>
      )}

      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {business.name} Overview
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span className="capitalize">{business.industry.replace('_', ' ')}</span>
            <span aria-hidden="true">·</span>
            <span>{business.currency}</span>
            <span aria-hidden="true">·</span>
            <span>Role: {business.userRole}</span>
            <span aria-hidden="true">·</span>
            <span>Portal Code: <strong className="font-mono text-slate-700 dark:text-slate-200">{business.portalCode}</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data.branches.length > 1 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="">All Branches ({data.branches.length})</option>
              {data.branches.map((br) => (
                <option key={br.id} value={br.id}>
                  {br.name} ({br.code})
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
            {(['7d', '30d', '90d', 'ytd'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setDateRange(r)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors uppercase cursor-pointer ${
                  dateRange === r
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Customize Widgets
          </button>
        </div>
      </div>

      {/* Customize Widgets Drawer */}
      {showCustomize && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-3">
            Toggle Personalized Dashboard Widgets
          </div>
          <div className="flex flex-wrap gap-2">
            {widgets.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => toggleWidget(w.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  w.enabled
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                }`}
              >
                {w.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Action Shortcuts */}
      <div className="flex flex-wrap items-center gap-2">
        {hasMod('crm') && (
          <button
            type="button"
            onClick={() => onNavigate('crm')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-indigo-600" /> Add Customer
          </button>
        )}
        {hasMod('invoices') && (
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-indigo-600" /> Create Invoice
          </button>
        )}
        {hasMod('appointments') && (
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-indigo-600" /> Book Appointment
          </button>
        )}
        {hasMod('ai_assistant') && (
          <button
            type="button"
            onClick={() => onNavigate('ai_assistant')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Ask AI Assistant
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isWidgetEnabled('revenue_summary') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Collected & Sales Revenue</div>
            <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
              {data.kpis.totalRevenue !== null ? formatMoney(data.kpis.totalRevenue, business.currency) : 'Restricted'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pending: {data.kpis.pendingReceivables !== null ? formatMoney(data.kpis.pendingReceivables, business.currency) : '—'}
            </div>
          </div>
        )}

        {isWidgetEnabled('pipeline_customers') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Customers & Active Pipeline</div>
            <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
              {data.kpis.customerCount} <span className="text-sm font-normal text-slate-500">clients</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {data.kpis.leadCount} leads ·{' '}
              {data.kpis.pipelineValue !== null ? formatMoney(data.kpis.pipelineValue, business.currency) : 'Staff view'}
            </div>
          </div>
        )}

        {isWidgetEnabled('tasks_team') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Team & Open Tasks</div>
            <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
              {data.kpis.openTaskCount} <span className="text-sm font-normal text-slate-500">open tasks</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {data.kpis.teamCount} team members · {data.kpis.presentToday} checked in today
            </div>
          </div>
        )}

        {isWidgetEnabled('inventory_alerts') && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Operational Alerts</div>
            <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
              {data.kpis.lowStockCount + data.kpis.overdueCount}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {data.kpis.lowStockCount} low-stock · {data.kpis.overdueCount} overdue invoices
            </div>
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {isWidgetEnabled('upcoming_appointments') && (
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Upcoming Appointments
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                View all
              </button>
            </div>
            {data.upcomingAppointments.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No upcoming bookings yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.upcomingAppointments.map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{a.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {a.customerName} · {a.staffName || 'Unassigned'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs text-slate-900 dark:text-white tabular-nums">
                        {a.date} {a.timeSlot}
                      </div>
                      <div className="text-[11px] text-slate-500">{a.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {isWidgetEnabled('pending_invoices') && (
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Pending & Overdue Invoices
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('invoices')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Manage invoices
              </button>
            </div>
            {data.pendingInvoices.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-emerald-600">
                <CheckCircle2 className="h-4 w-4" /> All invoices settled.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.pendingInvoices.map((inv) => (
                  <div key={inv.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                        {inv.invoiceNumber} · {inv.customerName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Due {inv.dueDate}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatMoney(inv.total, business.currency)}
                      </div>
                      <div className={`text-[11px] font-medium ${inv.status === 'Overdue' ? 'text-red-600' : 'text-amber-600'}`}>
                        {inv.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Open Tasks & Low Stock */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Priority Tasks & Low Stock
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              Open board
            </button>
          </div>
          <div className="space-y-3">
            {data.lowStockItems.map((item) => (
              <div key={`ls-${item.id}`} className="flex items-center justify-between rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-medium">{item.name}</span>
                </div>
                <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                  {item.stockQty} left (min {item.reorderLevel})
                </span>
              </div>
            ))}
            {data.openTasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0 text-xs">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">{t.title}</div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {t.assignedTo || 'Unassigned'} · {t.priority}
                  </div>
                </div>
                <span className="font-mono text-slate-500 tabular-nums">{t.dueDate || 'No date'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity & Notifications */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent Notifications & Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('communications')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              Communications
            </button>
          </div>
          {data.notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No recent notifications.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.notifications.slice(0, 6).map((n) => (
                <div key={n.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.message}</div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{n.category}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
