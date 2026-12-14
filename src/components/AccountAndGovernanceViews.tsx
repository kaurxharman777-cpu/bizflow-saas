import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  CreditCard,
  Download,
  FileText,
  Lock,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  MODULE_CATALOG,
  PLAN_COMPARISON_ROWS,
  PLAN_RANK,
  SUBSCRIPTION_PLANS,
  formatMoney,
  type ModuleKey,
  type SubscriptionPlanId,
} from '../shared/catalog.ts';
import type {
  BillingTransactionItem,
  BusinessWorkspace,
  UserProfile,
} from '../types/bizflow.ts';
import {
  DemoCheckoutModal,
  SampleInvoiceModal,
  type SampleInvoicePayload,
} from './DemoBillingModal.tsx';

// 1. WORKSPACE & MODULE SETTINGS + DATA GOVERNANCE + AUDIT LOGS
export const WorkspaceSettingsView: React.FC<{
  business: BusinessWorkspace;
  onUpdated: (biz: BusinessWorkspace) => void;
  onDeleted: () => void;
}> = ({ business, onUpdated, onDeleted }) => {
  const [name, setName] = useState(business.name);
  const [email, setEmail] = useState(business.email);
  const [phone, setPhone] = useState(business.phone);
  const [address, setAddress] = useState(business.address);
  const [activeModules, setActiveModules] = useState<ModuleKey[]>(business.activeModules);
  const [allowPortal, setAllowPortal] = useState(business.privacySettings?.allowCustomerPortal ?? true);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: number; actorEmail: string; actorRole: string; action: string; createdAt: string }>>([]);
  const [ticketSubj, setTicketSubj] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(business.name);
    setEmail(business.email);
    setPhone(business.phone);
    setAddress(business.address);
    setActiveModules(business.activeModules);
    setAllowPortal(business.privacySettings?.allowCustomerPortal ?? true);

    if (business.userRole === 'owner' || business.userRole === 'admin') {
      authFetch(`/api/b/${business.id}/audit-logs`)
        .then((r) => (r.ok ? r.json() : { logs: [] }))
        .then((j) => setAuditLogs(j.logs || []));
    }
  }, [business.id]);

  const saveSettings = async () => {
    const res = await authFetch(`/api/b/${business.id}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({
        name,
        email,
        phone,
        address,
        activeModules,
        privacySettings: {
          ...business.privacySettings,
          allowCustomerPortal: allowPortal,
        },
      }),
    });
    const json = await res.json();
    if (res.ok) {
      onUpdated({ ...json.business, userRole: business.userRole });
      setSavedMsg('Workspace settings and active modules saved.');
      setTimeout(() => setSavedMsg(null), 3000);
    }
  };

  const toggleMod = (key: ModuleKey) => {
    setActiveModules((prev) => (prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]));
  };

  const exportBackup = async () => {
    const res = await authFetch(`/api/b/${business.id}/export`);
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.slug}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteBusiness = async () => {
    const res = await authFetch(`/api/b/${business.id}`, { method: 'DELETE' });
    if (res.ok) onDeleted();
  };

  const sendTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/support-tickets`, {
      method: 'POST',
      body: JSON.stringify({ subject: ticketSubj, message: ticketMsg, priority: 'Medium' }),
    });
    setTicketSubj('');
    setTicketMsg('');
    setSavedMsg('Support ticket submitted to Platform Administration.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Workspace & Module Configuration</h1>
          <p className="text-xs text-slate-500">Activate modules, update profile details, manage privacy, and export tenant backups.</p>
        </div>
        <button type="button" onClick={saveSettings} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer">
          Save Configuration
        </button>
      </div>

      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">{savedMsg}</div>
      )}

      {/* Business Details */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Business Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Business Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Contact Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Address</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-1">
          <input type="checkbox" checked={allowPortal} onChange={(e) => setAllowPortal(e.target.checked)} />
          Enable Customer Portal (Portal Code: <strong className="font-mono">{business.portalCode}</strong>)
        </label>
      </div>

      {/* Modular Toggle Grid */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Active Modules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {MODULE_CATALOG.map((m) => {
            const on = activeModules.includes(m.key);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleMod(m.key)}
                className={`text-left rounded-lg border p-3 text-xs transition-colors cursor-pointer ${
                  on ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30' : 'border-slate-200 dark:border-slate-800 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>{m.label}</span>
                  {on && <Check className="h-3.5 w-3.5 text-indigo-600" />}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{m.category}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Data Export, Support Ticket & Deletion */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold">Data Backup & Ownership</h2>
          <p className="text-xs text-slate-500">Download a complete JSON export of this workspace's records, or permanently delete this workspace.</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" onClick={exportBackup} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer">
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </button>
            {business.userRole === 'owner' && (
              <button type="button" onClick={deleteBusiness} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 text-red-600 px-3 py-2 text-xs font-medium hover:bg-red-50 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" /> Delete Business
              </button>
            )}
          </div>
        </div>

        <form onSubmit={sendTicket} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold">Contact SaaS Support</h2>
          <input required placeholder="Subject" value={ticketSubj} onChange={(e) => setTicketSubj(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <textarea required rows={2} placeholder="Describe your request..." value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <button type="submit" className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Submit Ticket</button>
        </form>
      </div>

      {auditLogs.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">Workspace Security & Audit Trail</div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2 px-4">Actor</th>
                <th className="py-2 px-4">Role</th>
                <th className="py-2 px-4">Action</th>
                <th className="py-2 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
              {auditLogs.slice(0, 12).map((l) => (
                <tr key={l.id}>
                  <td className="py-2 px-4 font-sans">{l.actorEmail}</td>
                  <td className="py-2 px-4">{l.actorRole}</td>
                  <td className="py-2 px-4">{l.action}</td>
                  <td className="py-2 px-4 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// 2. SUBSCRIPTION & DEMO BILLING VIEW
export const SubscriptionView: React.FC<{
  business: BusinessWorkspace;
  onUpdated: (biz: BusinessWorkspace) => void;
}> = ({ business, onUpdated }) => {
  const [cycle, setCycle] = useState<'monthly' | 'annual'>(business.billingCycle || 'monthly');
  const [history, setHistory] = useState<BillingTransactionItem[]>([]);
  const [expiryInfo, setExpiryInfo] = useState<{
    daysUntilExpiry: number | null;
    expiryReminder: 'ok' | 'expiring_soon' | 'expired' | 'past_due' | 'canceled';
    reminderMessage: string | null;
    subscriptionExpiresAt: string | null;
    autoRenew: boolean;
  }>({
    daysUntilExpiry: null,
    expiryReminder: 'ok',
    reminderMessage: null,
    subscriptionExpiresAt: business.subscriptionExpiresAt,
    autoRenew: business.autoRenew ?? true,
  });

  // Interactive plan comparison controls
  const [cmpCategory, setCmpCategory] = useState<'All' | 'Limits & Team' | 'Modules & AI' | 'Governance & Support'>('All');
  const [onlyDiffs, setOnlyDiffs] = useState(false);

  // Demo Checkout & Sample Invoice modal state
  const [checkoutTarget, setCheckoutTarget] = useState<{
    planId: SubscriptionPlanId;
    billingCycle: 'monthly' | 'annual';
    action: 'upgrade' | 'downgrade' | 'renew' | 'activate';
  } | null>(null);
  const [sampleInvoice, setSampleInvoice] = useState<SampleInvoicePayload | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/subscription`);
    const json = await res.json();
    if (res.ok) {
      setHistory(json.history || []);
      setExpiryInfo({
        daysUntilExpiry: json.daysUntilExpiry ?? null,
        expiryReminder: json.expiryReminder || 'ok',
        reminderMessage: json.reminderMessage || null,
        subscriptionExpiresAt: json.subscriptionExpiresAt || null,
        autoRenew: json.autoRenew ?? true,
      });
    }
  };

  useEffect(() => {
    setCycle(business.billingCycle || 'monthly');
    load();
  }, [business.id, business.plan, business.subscriptionStatus, business.subscriptionExpiresAt]);

  const getPlanTransition = (targetPlanId: SubscriptionPlanId): 'upgrade' | 'downgrade' | 'renew' | 'activate' => {
    if (
      business.subscriptionStatus === 'canceled' ||
      business.subscriptionStatus === 'expired' ||
      business.subscriptionStatus === 'past_due'
    ) {
      return targetPlanId === business.plan ? 'activate' : 'upgrade';
    }
    const curRank = PLAN_RANK[business.plan] ?? 0;
    const nextRank = PLAN_RANK[targetPlanId] ?? 0;
    if (nextRank > curRank) return 'upgrade';
    if (nextRank < curRank) return 'downgrade';
    return 'renew';
  };

  const buildSampleInvoiceFromTx = (tx: BillingTransactionItem): SampleInvoicePayload => {
    const planObj = SUBSCRIPTION_PLANS.find((p) => p.id === tx.plan);
    return {
      invoiceNumber: tx.invoiceNumber || `DEMO-INV-${tx.id}`,
      transactionRef: tx.transactionRef || `DEMO-TXN-${tx.id}`,
      issuedDate: new Date(tx.createdAt).toISOString().slice(0, 10),
      sellerName: 'BizFlow SaaS Platform (DEMO)',
      sellerEmail: 'demo-billing@bizflow.example',
      buyerName: business.name,
      buyerEmail: business.email,
      status: tx.status,
      paymentMethod: tx.paymentMethod || 'Demo',
      currency: 'USD',
      amount: tx.amount,
      lineItems: [
        {
          description: `BizFlow ${planObj?.name || tx.plan} Plan — ${tx.billingCycle === 'annual' ? 'Yearly' : 'Monthly'} (${tx.actionType || 'subscription'}) [DEMO]`,
          qty: 1,
          unitPrice: tx.amount,
        },
      ],
      notes: tx.failureReason
        ? `DEMO NOTE: Transaction failed — ${tx.failureReason}`
        : 'DEMO SAMPLE INVOICE — Simulated workspace subscription receipt.',
    };
  };

  const cancelSub = async () => {
    const res = await authFetch(`/api/b/${business.id}/subscription/change`, {
      method: 'POST',
      body: JSON.stringify({ action: 'cancel' }),
    });
    const json = await res.json();
    if (res.ok) {
      onUpdated({ ...json.business, userRole: business.userRole });
      setStatusNotice('DEMO subscription canceled. You can reactivate anytime using Demo Checkout.');
      load();
    }
  };

  const toggleAutoRenew = async () => {
    const res = await authFetch(`/api/b/${business.id}/subscription/change`, {
      method: 'POST',
      body: JSON.stringify({ action: 'toggle_auto_renew', autoRenew: !expiryInfo.autoRenew }),
    });
    const json = await res.json();
    if (res.ok) {
      onUpdated({ ...json.business, userRole: business.userRole });
      load();
    }
  };

  const simulateExpiryState = async (preset: 'expiring_soon' | 'expired' | 'active_30d') => {
    const res = await authFetch(`/api/b/${business.id}/subscription/simulate-expiry`, {
      method: 'POST',
      body: JSON.stringify({ preset }),
    });
    const json = await res.json();
    if (res.ok) {
      onUpdated({ ...json.business, userRole: business.userRole });
      setStatusNotice(
        preset === 'expiring_soon'
          ? 'Simulated expiry set to 2 days from now so you can verify expiry reminders.'
          : preset === 'expired'
            ? 'Simulated expired subscription state active.'
            : 'Simulated expiry reset to 30 days active.',
      );
      load();
    }
  };

  const targetPlan = checkoutTarget
    ? SUBSCRIPTION_PLANS.find((p) => p.id === checkoutTarget.planId) || SUBSCRIPTION_PLANS[0]
    : null;
  const targetAmount =
    targetPlan && checkoutTarget
      ? checkoutTarget.billingCycle === 'annual'
        ? targetPlan.annualPrice * 12
        : targetPlan.monthlyPrice
      : 0;

  const filteredComparisonRows = PLAN_COMPARISON_ROWS.filter((row) => {
    if (cmpCategory !== 'All' && row.category !== cmpCategory) return false;
    if (onlyDiffs) {
      const vals = Object.values(row.values);
      return new Set(vals).size > 1;
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header & Billing Mode Notice */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            DEMO BILLING SYSTEM · NO REAL PAYMENT GATEWAY
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            Subscription & Demo Billing
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Plan: <strong className="capitalize text-slate-800 dark:text-slate-200">{business.plan}</strong> ({business.billingCycle})
            <span className="mx-1.5">·</span>
            Status: <strong className="capitalize text-slate-800 dark:text-slate-200">{business.subscriptionStatus.replace('_', ' ')}</strong>
            {expiryInfo.subscriptionExpiresAt && (
              <>
                <span className="mx-1.5">·</span>
                <span>
                  {business.subscriptionStatus === 'expired' ? 'Expired' : 'Renews/Expires'}:{' '}
                  <strong className="font-mono">{new Date(expiryInfo.subscriptionExpiresAt).toISOString().slice(0, 10)}</strong>
                </span>
              </>
            )}
            <span className="mx-1.5">·</span>
            <span>AI usage {business.aiCallsUsed}/{business.aiCallsLimit}</span>
          </p>
        </div>

        {/* Monthly vs Yearly Toggle */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              cycle === 'monthly' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle('annual')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              cycle === 'annual' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500'
            }`}
          >
            Yearly (Save ~17%)
          </button>
        </div>
      </div>

      {/* Expiry / Status Reminder Banner */}
      {expiryInfo.reminderMessage && (
        <div
          className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
            expiryInfo.expiryReminder === 'expired' || expiryInfo.expiryReminder === 'past_due'
              ? 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
              : 'border-amber-300 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                {expiryInfo.expiryReminder === 'expiring_soon' && 'Upcoming Subscription Expiry Reminder'}
                {expiryInfo.expiryReminder === 'expired' && 'Subscription Expired'}
                {expiryInfo.expiryReminder === 'past_due' && 'Demo Renewal Payment Failed'}
                {expiryInfo.expiryReminder === 'canceled' && 'Subscription Canceled'}
              </div>
              <div className="mt-0.5">{expiryInfo.reminderMessage}</div>
            </div>
          </div>
          {business.userRole === 'owner' && (
            <button
              type="button"
              onClick={() =>
                setCheckoutTarget({
                  planId: business.plan,
                  billingCycle: cycle,
                  action:
                    business.subscriptionStatus === 'active'
                      ? 'renew'
                      : 'activate',
                })
              }
              className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              {business.subscriptionStatus === 'active' ? 'Renew Now (Demo)' : 'Activate Plan (Demo)'}
            </button>
          )}
        </div>
      )}

      {statusNotice && (
        <div className="rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 px-4 py-2.5 text-xs text-indigo-800 dark:text-indigo-200 flex items-center justify-between">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="text-[11px] underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Subscription Controls & Expiry Reminder Simulator */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={business.userRole !== 'owner'}
              checked={expiryInfo.autoRenew}
              onChange={toggleAutoRenew}
            />
            <span className="font-medium text-slate-800 dark:text-slate-200">Auto-Renew in Demo Mode</span>
          </label>
          {business.userRole === 'owner' && (
            <div className="flex flex-wrap items-center gap-2">
              {business.subscriptionStatus === 'active' && (
                <button
                  type="button"
                  onClick={() =>
                    setCheckoutTarget({ planId: business.plan, billingCycle: cycle, action: 'renew' })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Renew Early (Demo)
                </button>
              )}
              {(business.subscriptionStatus === 'canceled' ||
                business.subscriptionStatus === 'expired' ||
                business.subscriptionStatus === 'past_due') && (
                <button
                  type="button"
                  onClick={() =>
                    setCheckoutTarget({ planId: business.plan, billingCycle: cycle, action: 'activate' })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Reactivate Subscription (Demo)
                </button>
              )}
              {business.subscriptionStatus === 'active' && (
                <button
                  type="button"
                  onClick={cancelSub}
                  className="rounded-lg border border-red-200 dark:border-red-900 px-3 py-1.5 font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  Cancel Subscription
                </button>
              )}
            </div>
          )}
        </div>

        {business.userRole === 'owner' && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400 flex items-center gap-1 mr-1">
              <CalendarClock className="h-3.5 w-3.5" /> Test Expiry State:
            </span>
            <button
              type="button"
              onClick={() => simulateExpiryState('expiring_soon')}
              className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Expiring (2d)
            </button>
            <button
              type="button"
              onClick={() => simulateExpiryState('expired')}
              className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Expired
            </button>
            <button
              type="button"
              onClick={() => simulateExpiryState('active_30d')}
              className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Active (30d)
            </button>
          </div>
        )}
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {SUBSCRIPTION_PLANS.map((p) => {
          const isCurrentPlan = business.plan === p.id;
          const isCurrentActive = isCurrentPlan && business.subscriptionStatus === 'active' && business.billingCycle === cycle;
          const price = cycle === 'annual' ? p.annualPrice : p.monthlyPrice;
          const yearlyTotal = p.annualPrice * 12;
          const transition = getPlanTransition(p.id);
          const curRank = PLAN_RANK[business.plan] ?? 0;
          const targetRank = PLAN_RANK[p.id] ?? 0;

          let btnLabel = `Switch to ${p.name} (Demo)`;
          if (isCurrentActive) {
            btnLabel = 'Current Active Plan';
          } else if (isCurrentPlan && business.subscriptionStatus !== 'active') {
            btnLabel = `Activate ${p.name} (Demo)`;
          } else if (isCurrentPlan && business.billingCycle !== cycle) {
            btnLabel = `Switch to ${cycle === 'annual' ? 'Yearly' : 'Monthly'} (Demo)`;
          } else if (targetRank > curRank) {
            btnLabel = `Upgrade to ${p.name} (Demo)`;
          } else if (targetRank < curRank) {
            btnLabel = `Downgrade to ${p.name} (Demo)`;
          }

          return (
            <div
              key={p.id}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                isCurrentPlan
                  ? 'border-indigo-600 bg-indigo-50/30 dark:bg-indigo-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">{p.audience}</span>
                  <span className="font-mono text-amber-600">DEMO</span>
                </div>
                <div className="font-display text-lg font-bold mt-1 flex items-center gap-2">
                  <span>{p.name}</span>
                  {isCurrentPlan && (
                    <span className="text-[11px] font-mono font-semibold text-indigo-600">· Current</span>
                  )}
                </div>
                <div className="font-mono text-2xl font-bold mt-2 tabular-nums">
                  ${price}
                  <span className="text-xs font-normal text-slate-500">/mo</span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                  {cycle === 'annual'
                    ? `$${yearlyTotal}/yr billed yearly (DEMO)`
                    : price === 0
                      ? 'Free forever (DEMO)'
                      : 'Billed monthly (DEMO)'}
                </div>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {p.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-1.5">
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={isCurrentActive || business.userRole !== 'owner'}
                onClick={() =>
                  setCheckoutTarget({
                    planId: p.id,
                    billingCycle: cycle,
                    action: transition,
                  })
                }
                className={`mt-5 w-full rounded-lg py-2 px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isCurrentActive
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 cursor-default'
                    : targetRank < curRank
                      ? 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50'
                }`}
              >
                {!isCurrentActive && targetRank > curRank && <ArrowUpRight className="h-3.5 w-3.5" />}
                {!isCurrentActive && targetRank < curRank && <ArrowDownRight className="h-3.5 w-3.5" />}
                <span>{btnLabel}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Interactive Plan Comparison Matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
            Interactive Plan Comparison
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['All', 'Limits & Team', 'Modules & AI', 'Governance & Support'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCmpCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                  cmpCategory === cat
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 ml-2 cursor-pointer">
              <input type="checkbox" checked={onlyDiffs} onChange={(e) => setOnlyDiffs(e.target.checked)} />
              Differences only
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 bg-slate-50/70 dark:bg-slate-950/50">
                <th className="py-2.5 px-4">Capability</th>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <th key={p.id} className="py-2.5 px-4">
                    <span className={business.plan === p.id ? 'text-indigo-600 font-bold' : ''}>
                      {p.name} (${cycle === 'annual' ? p.annualPrice : p.monthlyPrice}/mo)
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredComparisonRows.map((row) => (
                <tr key={row.feature}>
                  <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{row.feature}</td>
                  {SUBSCRIPTION_PLANS.map((p) => (
                    <td
                      key={p.id}
                      className={`py-2.5 px-4 font-mono text-[11px] ${
                        business.plan === p.id ? 'bg-indigo-50/30 dark:bg-indigo-950/10 font-semibold' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {row.values[p.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Demo Transaction History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs font-semibold">Demo Transaction History</div>
          <span className="text-[11px] font-mono text-amber-600">ALL RECORDS LABELED DEMO</span>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-2.5 px-4">Date & Ref</th>
              <th className="py-2.5 px-4">Description</th>
              <th className="py-2.5 px-4">Plan & Cycle</th>
              <th className="py-2.5 px-4">Method</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Demo Amount</th>
              <th className="py-2.5 px-4 text-right">Sample Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((h) => (
              <tr key={h.id}>
                <td className="py-2.5 px-4 font-mono text-[11px]">
                  <div className="text-slate-900 dark:text-slate-100 font-semibold">
                    {h.transactionRef || `DEMO-TXN-${h.id}`}
                  </div>
                  <div className="text-slate-500">{new Date(h.createdAt).toLocaleDateString()}</div>
                </td>
                <td className="py-2.5 px-4">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-amber-600 mr-1.5">DEMO</span>
                    {h.description.replace(/^\[DEMO\]\s*/, '')}
                  </div>
                  {h.failureReason && <div className="text-[11px] text-red-600 mt-0.5">{h.failureReason}</div>}
                </td>
                <td className="py-2.5 px-4 capitalize">
                  {h.plan} · {h.billingCycle === 'annual' ? 'Yearly' : 'Monthly'}
                </td>
                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{h.paymentMethod || 'Demo'}</td>
                <td
                  className={`py-2.5 px-4 font-semibold ${
                    h.status === 'Paid'
                      ? 'text-emerald-600'
                      : h.status === 'Failed'
                        ? 'text-red-600'
                        : 'text-slate-500'
                  }`}
                >
                  DEMO · {h.status}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">${h.amount.toFixed(2)}</td>
                <td className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => setSampleInvoice(buildSampleInvoiceFromTx(h))}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    Sample Invoice
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Demo Checkout Modal */}
      {checkoutTarget && targetPlan && (
        <DemoCheckoutModal
          isOpen={Boolean(checkoutTarget)}
          onClose={() => setCheckoutTarget(null)}
          title={`${checkoutTarget.action.charAt(0).toUpperCase() + checkoutTarget.action.slice(1)} to ${targetPlan.name} Plan`}
          subtitle={`${business.name} · ${checkoutTarget.billingCycle === 'annual' ? 'Yearly' : 'Monthly'} billing in Demo Mode`}
          isZeroAmount={targetAmount === 0}
          actionLabel={targetAmount === 0 ? 'Confirm Demo Downgrade' : 'Process Demo Payment'}
          amountDisplay={`$${targetAmount.toFixed(2)}`}
          summaryRows={[
            { label: 'Workspace', value: business.name },
            { label: 'Target Plan', value: `${targetPlan.name} (${checkoutTarget.billingCycle === 'annual' ? 'Yearly' : 'Monthly'})` },
            { label: 'Transition Type', value: checkoutTarget.action.toUpperCase() },
            { label: 'AI Quota Limit', value: `${targetPlan.limits.aiCallsPerMonth.toLocaleString()} calls/mo` },
          ]}
          onProcessCheckout={async ({ paymentMethod, simulatedPreset, simulateOutcome, failureReason }) => {
            const res = await authFetch(`/api/b/${business.id}/subscription/change`, {
              method: 'POST',
              body: JSON.stringify({
                plan: checkoutTarget.planId,
                billingCycle: checkoutTarget.billingCycle,
                action: checkoutTarget.action,
                paymentMethod,
                simulatedPreset,
                simulateOutcome,
                failureReason,
              }),
            });
            const json = await res.json();
            if (!res.ok) {
              throw new Error(json.error || 'Demo checkout request failed');
            }
            if (json.business) {
              onUpdated({ ...json.business, userRole: business.userRole });
            }
            await load();
            const tx: BillingTransactionItem | undefined = json.transaction;
            return {
              success: Boolean(json.success),
              transactionRef: tx?.transactionRef || json.checkout?.transactionRef || 'DEMO-TXN',
              invoiceNumber: tx?.invoiceNumber || json.checkout?.invoiceNumber,
              failureReason: tx?.failureReason || json.checkout?.failureReason,
              message: json.success
                ? `${targetPlan.name} plan (${checkoutTarget.billingCycle === 'annual' ? 'Yearly' : 'Monthly'}) is active in Demo Mode.`
                : undefined,
              onDownloadInvoice: tx
                ? () => {
                    setCheckoutTarget(null);
                    setSampleInvoice(buildSampleInvoiceFromTx(tx));
                  }
                : undefined,
            };
          }}
        />
      )}

      {/* Sample Invoice Modal */}
      <SampleInvoiceModal invoice={sampleInvoice} onClose={() => setSampleInvoice(null)} />
    </div>
  );
};

// 3. USER PROFILE SETTINGS
export const ProfileSettingsView: React.FC<{
  user: UserProfile;
  onUpdated: (u: UserProfile) => void;
}> = ({ user, onUpdated }) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [prefs, setPrefs] = useState(user.preferences);
  const [saved, setSaved] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, phone, preferences: prefs }),
    });
    const json = await res.json();
    if (res.ok) {
      onUpdated(json.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  return (
    <form onSubmit={save} className="max-w-2xl space-y-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Account & Notification Settings</h1>
        <p className="text-xs text-slate-500 mt-1">
          {user.email} · Email {user.emailVerified ? 'Verified' : 'Unverified'}
        </p>
      </div>
      {saved && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">Profile saved.</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block text-slate-500 mb-1">Full Name</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">Phone</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
        </div>
      </div>
      <div className="space-y-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="font-semibold">Notification Preferences</div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={prefs.emailNotifications} onChange={(e) => setPrefs({ ...prefs, emailNotifications: e.target.checked })} />
          Email notifications for invoices and bookings
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={prefs.appointmentReminders} onChange={(e) => setPrefs({ ...prefs, appointmentReminders: e.target.checked })} />
          Appointment reminders
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={prefs.lowStockAlerts} onChange={(e) => setPrefs({ ...prefs, lowStockAlerts: e.target.checked })} />
          Low-stock inventory alerts
        </label>
      </div>
      <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white cursor-pointer">Save Account</button>
    </form>
  );
};

// 4. CUSTOMER PORTAL (STAND-ALONE SCOPED PORTAL WITH DEMO BILLING HISTORY)
export const CustomerPortalView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [portalCode, setPortalCode] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('1234');
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    business: { name: string; currency: string; email: string; phone: string; address?: string; billingMode?: string };
    customer: { name: string; email: string; phone: string; company: string };
    appointments: Array<{ id: number; title: string; date: string; timeSlot: string; status: string }>;
    invoices: Array<{
      id: number;
      invoiceNumber: string;
      total: number;
      dueDate: string;
      status: string;
      items?: Array<{ description: string; qty: number; unitPrice: number }>;
      notes?: string;
    }>;
    payments: Array<{
      id: number;
      invoiceNumber?: string;
      reference: string;
      amount: number;
      paidAt: string;
      method: string;
      status: string;
      isDemo?: boolean;
      failureReason?: string;
    }>;
  } | null>(null);
  const [enqSubject, setEnqSubject] = useState('');
  const [enqMsg, setEnqMsg] = useState('');
  const [phoneEdit, setPhoneEdit] = useState('');
  const [payingInvoice, setPayingInvoice] = useState<{
    id: number;
    invoiceNumber: string;
    total: number;
    dueDate: string;
    items?: Array<{ description: string; qty: number; unitPrice: number }>;
  } | null>(null);
  const [sampleInvoice, setSampleInvoice] = useState<SampleInvoicePayload | null>(null);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/portal/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ portalCode, email, pin }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Portal login failed');
      return;
    }
    setPortalToken(json.token);
    loadPortal(json.token);
  };

  const loadPortal = async (token: string) => {
    const res = await fetch('/api/portal/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (res.ok) {
      setData(json);
      setPhoneEdit(json.customer.phone || '');
    }
  };

  const submitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken) return;
    await fetch('/api/portal/enquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${portalToken}`,
      },
      body: JSON.stringify({ subject: enqSubject, message: enqMsg }),
    });
    setEnqSubject('');
    setEnqMsg('');
    loadPortal(portalToken);
  };

  const updatePhone = async () => {
    if (!portalToken) return;
    await fetch('/api/portal/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${portalToken}`,
      },
      body: JSON.stringify({ phone: phoneEdit }),
    });
    loadPortal(portalToken);
  };

  const buildPortalInvoiceSample = (
    inv: {
      invoiceNumber: string;
      total: number;
      dueDate: string;
      status: string;
      items?: Array<{ description: string; qty: number; unitPrice: number }>;
      notes?: string;
    },
    refOverride?: string,
    methodOverride?: string,
  ): SampleInvoicePayload | null => {
    if (!data) return null;
    const matchedPayment = data.payments.find(
      (p) => p.invoiceNumber === inv.invoiceNumber && p.status === 'Completed',
    );
    return {
      invoiceNumber: `DEMO-${inv.invoiceNumber}`,
      transactionRef: refOverride || matchedPayment?.reference || 'DEMO-PENDING',
      issuedDate: inv.dueDate || new Date().toISOString().slice(0, 10),
      sellerName: `${data.business.name} (DEMO)`,
      sellerEmail: data.business.email,
      buyerName: data.customer.name,
      buyerEmail: data.customer.email,
      status: inv.status,
      paymentMethod: methodOverride || matchedPayment?.method || 'Demo Checkout',
      currency: data.business.currency || 'USD',
      amount: inv.total,
      lineItems:
        inv.items && inv.items.length > 0
          ? inv.items
          : [{ description: `Invoice ${inv.invoiceNumber} [DEMO]`, qty: 1, unitPrice: inv.total }],
      notes: inv.notes || 'DEMO SAMPLE INVOICE — Customer Portal simulated billing record.',
    };
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white">BizFlow Customer Portal</div>
            <div className="text-[11px] font-mono text-amber-600">DEMO BILLING MODE · SIMULATED PAYMENTS ONLY</div>
          </div>
          <button type="button" onClick={onBack} className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer">
            Back to Workspace
          </button>
        </div>

        {!data ? (
          <form onSubmit={login} className="mx-auto max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h1 className="font-display text-lg font-bold">Sign in to Your Client Account</h1>
            <p className="text-xs text-slate-500">Enter the Portal Code provided by the business along with your email and 4-digit PIN (default demo PIN: 1234).</p>
            {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
            <input required placeholder="Business Portal Code (e.g. APEX1234)" value={portalCode} onChange={(e) => setPortalCode(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs uppercase" />
            <input required type="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required placeholder="Portal PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <button type="submit" className="w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-semibold text-white cursor-pointer">Access Portal</button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">{data.business.name}</div>
                <h2 className="font-display text-xl font-bold">{data.customer.name}</h2>
                <div className="text-xs text-slate-500">{data.customer.email}</div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <input value={phoneEdit} onChange={(e) => setPhoneEdit(e.target.value)} placeholder="Phone" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
                <button type="button" onClick={updatePhone} className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-1.5 text-white cursor-pointer">Update Phone</button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h3 className="font-display text-sm font-semibold">Your Appointments</h3>
                {data.appointments.length === 0 ? (
                  <p className="text-xs text-slate-500">No upcoming appointments.</p>
                ) : (
                  data.appointments.map((a) => (
                    <div key={a.id} className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span>{a.title}</span>
                      <span className="font-mono text-slate-500">{a.date} {a.timeSlot} · {a.status}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold">Invoices & Demo Checkout</h3>
                  <span className="text-[10px] font-mono text-amber-600">DEMO INVOICES</span>
                </div>
                {data.invoices.length === 0 ? (
                  <p className="text-xs text-slate-500">No invoices found.</p>
                ) : (
                  data.invoices.map((i) => (
                    <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5">
                      <div>
                        <div className="font-mono font-semibold">{i.invoiceNumber}</div>
                        <div className="text-[11px] text-slate-500">
                          Due {i.dueDate} · <span className={i.status === 'Paid' ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>{i.status}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-semibold tabular-nums">{formatMoney(i.total, data.business.currency)}</span>
                        <button
                          type="button"
                          onClick={() => setSampleInvoice(buildPortalInvoiceSample(i))}
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline text-[11px] cursor-pointer"
                        >
                          <FileText className="h-3 w-3" /> Sample Invoice
                        </button>
                        {i.status !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => setPayingInvoice(i)}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                          >
                            <CreditCard className="h-3 w-3" /> Demo Pay
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Customer Portal Billing History */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold">Billing History (DEMO)</h3>
                <span className="text-[11px] font-mono text-amber-600">SIMULATED TRANSACTIONS ONLY</span>
              </div>
              {data.payments.length === 0 ? (
                <div className="p-5 text-xs text-slate-500">No billing transactions recorded yet. Use Demo Pay above to test a simulated payment.</div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-2.5 px-4">Demo Reference</th>
                      <th className="py-2.5 px-4">Invoice</th>
                      <th className="py-2.5 px-4">Simulated Method</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-4 font-mono text-[11px]">
                          <span className="text-amber-600 font-bold mr-1.5">DEMO</span>
                          {p.reference || `DEMO-PTX-${p.id}`}
                          {p.failureReason && <div className="font-sans text-red-600 mt-0.5">{p.failureReason}</div>}
                        </td>
                        <td className="py-2.5 px-4 font-mono">{p.invoiceNumber || '—'}</td>
                        <td className="py-2.5 px-4">{p.method}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-500">{p.paidAt}</td>
                        <td className={`py-2.5 px-4 font-semibold ${p.status === 'Completed' ? 'text-emerald-600' : 'text-red-600'}`}>
                          DEMO · {p.status}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {formatMoney(p.amount, data.business.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <form onSubmit={submitEnquiry} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold">Submit Service Request or Enquiry</h3>
              <input required placeholder="Subject" value={enqSubject} onChange={(e) => setEnqSubject(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
              <textarea required rows={3} placeholder="How can we help?" value={enqMsg} onChange={(e) => setEnqMsg(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">Send to {data.business.name}</button>
            </form>
          </div>
        )}
      </div>

      {/* Customer Portal Demo Checkout Modal */}
      {payingInvoice && data && portalToken && (
        <DemoCheckoutModal
          isOpen={Boolean(payingInvoice)}
          onClose={() => setPayingInvoice(null)}
          title={`Pay Invoice ${payingInvoice.invoiceNumber} (Demo)`}
          subtitle={`${data.business.name} · Customer Portal Demo Checkout`}
          amountDisplay={formatMoney(payingInvoice.total, data.business.currency)}
          actionLabel="Simulate Invoice Payment"
          summaryRows={[
            { label: 'Biller', value: data.business.name },
            { label: 'Customer', value: data.customer.name },
            { label: 'Invoice Number', value: payingInvoice.invoiceNumber },
            { label: 'Due Date', value: payingInvoice.dueDate },
          ]}
          onProcessCheckout={async ({ paymentMethod, simulatedPreset, simulateOutcome, failureReason }) => {
            const res = await fetch('/api/portal/demo-pay', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${portalToken}`,
              },
              body: JSON.stringify({
                invoiceId: payingInvoice.id,
                paymentMethod,
                simulatedPreset,
                simulateOutcome,
                failureReason,
              }),
            });
            const json = await res.json();
            if (!res.ok) {
              throw new Error(json.error || 'Demo portal payment failed');
            }
            await loadPortal(portalToken);
            return {
              success: Boolean(json.success),
              transactionRef: json.payment?.reference || json.checkout?.transactionRef || 'DEMO-PTX',
              invoiceNumber: `DEMO-${payingInvoice.invoiceNumber}`,
              failureReason: json.payment?.failureReason || json.checkout?.failureReason,
              message: json.success
                ? `Invoice ${payingInvoice.invoiceNumber} marked Paid in Demo Mode.`
                : undefined,
              onDownloadInvoice: () => {
                const invCopy = payingInvoice;
                setPayingInvoice(null);
                setSampleInvoice(
                  buildPortalInvoiceSample(
                    { ...invCopy, status: json.success ? 'Paid' : 'Failed' },
                    json.payment?.reference,
                    `${paymentMethod} (${simulatedPreset})`,
                  ),
                );
              },
            };
          }}
        />
      )}

      <SampleInvoiceModal invoice={sampleInvoice} onClose={() => setSampleInvoice(null)} />
    </div>
  );
};

// 5. PLATFORM OWNER ADMIN DASHBOARD
export const PlatformAdminView: React.FC = () => {
  const [justification, setJustification] = useState('Routine SaaS platform health and tenant review');
  const [data, setData] = useState<{
    stats: {
      totalUsers: number;
      totalBusinesses: number;
      activeBusinesses: number;
      inactiveBusinesses: number;
      realRevenue: number;
      billingMode: string;
      totalAiCalls: number;
      totalAutomationRuns: number;
      openTickets: number;
    };
    demoStats: {
      activeDemoSubscriptions: number;
      expiringOrPastDueCount: number;
      canceledDemoSubscriptions: number;
      demoTransactionCount: number;
      demoSuccessfulVolume: number;
      demoFailedCount: number;
    };
    businesses: Array<{
      id: number;
      name: string;
      industry: string;
      plan: string;
      status: string;
      aiCallsUsed: number;
      aiCallsLimit: number;
      activeModulesCount: number;
    }>;
    demoSubscriptions: Array<{
      businessId: number;
      businessName: string;
      plan: string;
      billingCycle: string;
      subscriptionStatus: string;
      subscriptionExpiresAt: string | null;
      autoRenew: boolean;
      isDemo: boolean;
      expiryReminder: string;
      daysUntilExpiry: number | null;
    }>;
    demoTransactions: BillingTransactionItem[];
    tickets: Array<{ id: number; businessName: string; requesterEmail: string; subject: string; priority: string; status: string }>;
    recentAuditLogs: Array<{ id: number; actorEmail: string; action: string; justification: string; createdAt: string }>;
  } | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    const res = await authFetch(`/api/admin/overview?justification=${encodeURIComponent(justification)}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Access denied');
      return;
    }
    setData(json);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleBizStatus = async (id: number, current: string) => {
    await authFetch(`/api/admin/businesses/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: current === 'active' ? 'inactive' : 'active', justification }),
    });
    load();
  };

  const resolveTicket = async (id: number) => {
    await authFetch(`/api/admin/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Resolved' }),
    });
    load();
  };

  const publishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: annTitle, message: annMsg, severity: 'info' }),
    });
    setAnnTitle('');
    setAnnMsg('');
    load();
  };

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-xs text-red-700 flex items-center gap-2">
        <Lock className="h-4 w-4" /> {error}
      </div>
    );
  }

  if (!data) return <div className="p-8 text-xs text-slate-500">Loading Platform Owner Console...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-indigo-600" /> Platform Owner Administration
          </h1>
          <p className="text-xs text-slate-500">All tenant oversight actions require justification and are recorded to audit logs. Demo transactions are excluded from real revenue.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            placeholder="Access justification..."
            className="w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          <button type="button" onClick={load} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
            Log & Refresh
          </button>
        </div>
      </div>

      {/* KPI Row — Explicitly separates Real Revenue ($0) from Demo Volume */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Real Collected Revenue</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums text-slate-900 dark:text-white">
            ${data.stats.realRevenue.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Demo Mode — demo txns excluded</div>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-4">
          <div className="text-xs text-amber-800 dark:text-amber-300 font-medium">Demo Volume (Non-Revenue)</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums text-amber-700 dark:text-amber-400">
            ${data.demoStats.demoSuccessfulVolume.toFixed(2)}
          </div>
          <div className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5 font-mono">
            {data.demoStats.demoTransactionCount} DEMO txns · {data.demoStats.demoFailedCount} failed
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Registered Businesses / Users</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums">{data.stats.totalBusinesses} / {data.stats.totalUsers}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{data.demoStats.activeDemoSubscriptions} active demo subs</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">AI Calls / Automation Runs</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums">{data.stats.totalAiCalls} / {data.stats.totalAutomationRuns}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Open Support Tickets</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums">{data.stats.openTickets}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{data.demoStats.expiringOrPastDueCount} demo expiring/past due</div>
        </div>
      </div>

      {/* Demo Subscriptions & Demo Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold">Demo Subscriptions</span>
            <span className="text-[10px] font-mono text-amber-600">DEMO PLANS ONLY</span>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2.5 px-4">Tenant</th>
                <th className="py-2.5 px-4">Plan</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Expiry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.demoSubscriptions.map((sub) => (
                <tr key={sub.businessId}>
                  <td className="py-2.5 px-4 font-medium">{sub.businessName}</td>
                  <td className="py-2.5 px-4 capitalize">
                    <span className="font-mono text-[10px] text-amber-600 mr-1">DEMO</span>
                    {sub.plan} ({sub.billingCycle === 'annual' ? 'Yr' : 'Mo'})
                  </td>
                  <td className={`py-2.5 px-4 capitalize font-semibold ${sub.subscriptionStatus === 'active' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {sub.subscriptionStatus.replace('_', ' ')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-[11px] text-slate-500">
                    {sub.subscriptionExpiresAt ? new Date(sub.subscriptionExpiresAt).toISOString().slice(0, 10) : '—'}
                    {sub.daysUntilExpiry !== null && ` (${sub.daysUntilExpiry}d)`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold">Demo Transactions Ledger</span>
            <span className="text-[10px] font-mono text-amber-600">EXCLUDED FROM REAL REVENUE</span>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2.5 px-4">Tenant & Ref</th>
                <th className="py-2.5 px-4">Plan & Action</th>
                <th className="py-2.5 px-4">Method</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Demo Amt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.demoTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2.5 px-4">
                    <div className="font-medium">{tx.businessName}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      <span className="text-amber-600 font-bold mr-1">DEMO</span>
                      {tx.transactionRef || `DEMO-TXN-${tx.id}`}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 capitalize">
                    {tx.plan} · {tx.actionType || 'change'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{tx.paymentMethod || 'Demo'}</td>
                  <td className={`py-2.5 px-4 font-semibold ${tx.status === 'Paid' ? 'text-emerald-600' : tx.status === 'Failed' ? 'text-red-600' : 'text-slate-500'}`}>
                    DEMO · {tx.status}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">${tx.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">Tenant Workspaces</div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2.5 px-4">Business</th>
                <th className="py-2.5 px-4">Plan</th>
                <th className="py-2.5 px-4">AI Usage</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.businesses.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 px-4 font-medium">{b.name} <span className="text-slate-400">· {b.industry}</span></td>
                  <td className="py-2.5 px-4 capitalize">{b.plan} (DEMO)</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums">{b.aiCallsUsed}/{b.aiCallsLimit}</td>
                  <td className={`py-2.5 px-4 ${b.status === 'active' ? 'text-emerald-600' : 'text-red-600'}`}>{b.status}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button type="button" onClick={() => toggleBizStatus(b.id, b.status)} className="text-indigo-600 hover:underline cursor-pointer">
                      {b.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={publishAnnouncement} className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold">Publish Platform Announcement</h2>
          <input required placeholder="Announcement Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <textarea required rows={3} placeholder="Message to all tenants..." value={annMsg} onChange={(e) => setAnnMsg(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">Broadcast Announcement</button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">Customer Support Queue</div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-2.5 px-4">Tenant</th>
              <th className="py-2.5 px-4">Subject</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.tickets.map((t) => (
              <tr key={t.id}>
                <td className="py-2.5 px-4">{t.businessName} · {t.requesterEmail}</td>
                <td className="py-2.5 px-4 font-medium">{t.subject}</td>
                <td className="py-2.5 px-4">{t.status}</td>
                <td className="py-2.5 px-4 text-right">
                  {t.status !== 'Resolved' && (
                    <button type="button" onClick={() => resolveTicket(t.id)} className="text-emerald-600 hover:underline cursor-pointer">
                      Mark Resolved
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
