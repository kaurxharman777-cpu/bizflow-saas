import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Pause,
  Play,
  Plus,
  Printer,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { formatMoney } from '../shared/catalog.ts';
import type { AutomationRule, AutomationRunItem, BusinessWorkspace } from '../types/bizflow.ts';

// 1. AI BUSINESS ASSISTANT
interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  proposal?: {
    actionType: string;
    title: string;
    summary: string;
    payload: Record<string, string>;
    executed?: boolean;
  } | null;
}

export const AiAssistantView: React.FC<{
  business: BusinessWorkspace;
  onQuotaUpdated: (used: number, limit: number) => void;
}> = ({ business, onQuotaUpdated }) => {
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: `Hello! I am the BizFlow AI Assistant for ${business.name}. Ask me to analyze revenue, summarize overdue invoices, identify low stock, draft customer messages, or propose tasks, appointments, and automation workflows.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await authFetch(`/api/b/${business.id}/ai/chat`, {
        method: 'POST',
        body: JSON.stringify({ prompt: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'AI request failed');
      onQuotaUpdated(json.aiCallsUsed, json.aiCallsLimit);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: json.reply, proposal: json.proposal },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI assistant error');
    } finally {
      setLoading(false);
    }
  };

  const confirmProposal = async (idx: number) => {
    const msg = messages[idx];
    if (!msg.proposal) return;
    const res = await authFetch(`/api/b/${business.id}/ai/execute-action`, {
      method: 'POST',
      body: JSON.stringify({
        actionType: msg.proposal.actionType,
        payload: msg.proposal.payload,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to execute action');
      return;
    }
    setMessages((prev) =>
      prev.map((m, i) =>
        i === idx && m.proposal
          ? { ...m, proposal: { ...m.proposal, executed: true } }
          : m,
      ),
    );
  };

  const quickPrompts = [
    'Summarize our current business risks and overdue invoices.',
    'Identify low-stock items and create a high-priority restock task.',
    'Draft a follow-up email for our at-risk customers.',
    'Suggest an automation rule for high-priority leads.',
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">AI Business Assistant</h1>
          <p className="text-xs text-slate-500">
            Role-aware operational intelligence ({business.userRole} scope). Write actions require your confirmation.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
          Monthly AI Quota: {business.aiCallsUsed} / {business.aiCallsLimit}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendPrompt(qp)}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:border-indigo-500 cursor-pointer"
          >
            {qp}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 min-h-[360px] max-h-[520px] overflow-y-auto">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
              }`}
            >
              {m.text}
            </div>

            {m.proposal && (
              <div className="mt-2 max-w-[85%] rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3.5 text-xs space-y-2">
                <div className="font-semibold text-indigo-900 dark:text-indigo-200">
                  Proposed Action: {m.proposal.title}
                </div>
                <div className="text-slate-600 dark:text-slate-300">{m.proposal.summary}</div>
                {m.proposal.executed ? (
                  <div className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                    <Check className="h-3.5 w-3.5" /> Confirmed & Executed
                  </div>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => confirmProposal(idx)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Approve & Execute
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400">Analyzing live workspace metrics...</div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask BizFlow AI about sales, customers, tasks, or draft a message..."
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" /> Send
        </button>
      </form>
    </div>
  );
};

// 2. AUTOMATION ENGINE VIEW
export const AutomationsView: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [runs, setRuns] = useState<AutomationRunItem[]>([]);
  const [nlText, setNlText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    triggerType: 'lead.created',
    conditionField: 'priority',
    conditionOp: 'equals',
    conditionValue: 'High',
    actionType: 'create_task',
    actionTitle: 'Follow up with new lead',
    actionMessage: 'Triggered automatically by BizFlow.',
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/automations`);
    const json = await res.json();
    setRules(json.automations || []);
    setRuns(json.runs || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const generateWithAi = async () => {
    if (!nlText.trim()) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await authFetch(`/api/b/${business.id}/ai/propose-automation`, {
        method: 'POST',
        body: JSON.stringify({ description: nlText }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to generate rule');
      setForm({
        name: json.proposal.name || 'AI Workflow',
        description: json.proposal.description || nlText,
        triggerType: json.proposal.triggerType || 'lead.created',
        conditionField: json.proposal.conditionField || '',
        conditionOp: json.proposal.conditionOp || 'equals',
        conditionValue: json.proposal.conditionValue || '',
        actionType: json.proposal.actionType || 'send_notification',
        actionTitle: json.proposal.actionTitle || 'Workflow Triggered',
        actionMessage: json.proposal.actionMessage || '',
      });
      setShowBuilder(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const saveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await authFetch(`/api/b/${business.id}/automations`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to save workflow');
      return;
    }
    setShowBuilder(false);
    setNlText('');
    load();
  };

  const toggleRule = async (id: number) => {
    await authFetch(`/api/b/${business.id}/automations/${id}/toggle`, { method: 'PATCH' });
    load();
  };

  const runRule = async (id: number) => {
    await authFetch(`/api/b/${business.id}/automations/${id}/run`, { method: 'POST' });
    load();
  };

  const deleteRule = async (id: number) => {
    await authFetch(`/api/b/${business.id}/automations/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Automation Engine</h1>
          <p className="text-xs text-slate-500">Trigger → Condition → Action → Result workflows with deduplication.</p>
        </div>
        <button type="button" onClick={() => setShowBuilder((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> New Workflow
        </button>
      </div>

      {/* Natural-Language AI Workflow Generator */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Describe an Automation in Plain English
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={nlText}
            onChange={(e) => setNlText(e.target.value)}
            placeholder="e.g., When an invoice becomes overdue, send a reminder notification and create a follow-up task"
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={generating}
            onClick={generateWithAi}
            className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {generating ? 'Drafting...' : 'Propose Workflow'}
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}

      {showBuilder && (
        <form onSubmit={saveRule} className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Review & Approve Workflow Rule</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input required placeholder="Rule Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
            <select value={form.triggerType} onChange={(e) => setForm({ ...form, triggerType: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
              <option value="lead.created">Trigger: Lead Created</option>
              <option value="invoice.overdue">Trigger: Invoice Overdue</option>
              <option value="inventory.low_stock">Trigger: Low Inventory</option>
              <option value="appointment.created">Trigger: Appointment Created</option>
              <option value="payment.received">Trigger: Payment Received</option>
              <option value="customer.created">Trigger: Customer Created</option>
              <option value="schedule.daily">Trigger: Daily Schedule</option>
            </select>
            <input placeholder="Condition Field (optional, e.g. priority)" value={form.conditionField} onChange={(e) => setForm({ ...form, conditionField: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.conditionOp} onChange={(e) => setForm({ ...form, conditionOp: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                <option value="equals">equals</option>
                <option value="not_equals">not equals</option>
                <option value="contains">contains</option>
                <option value="gte">&gt;=</option>
                <option value="lte">&lt;=</option>
              </select>
              <input placeholder="Value (e.g. High)" value={form.conditionValue} onChange={(e) => setForm({ ...form, conditionValue: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
            </div>
            <select value={form.actionType} onChange={(e) => setForm({ ...form, actionType: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
              <option value="create_task">Action: Create Task</option>
              <option value="send_notification">Action: Send Notification</option>
              <option value="create_reminder">Action: Create Follow-Up Reminder</option>
              <option value="log_communication">Action: Log Outbound Message</option>
              <option value="update_status">Action: Update Record Status</option>
            </select>
            <input placeholder="Action Title" value={form.actionTitle} onChange={(e) => setForm({ ...form, actionTitle: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowBuilder(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Activate Workflow</button>
          </div>
        </form>
      )}

      {/* Rules List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rules.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{r.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{r.description}</p>
              </div>
              <span className={`text-xs font-medium ${r.isActive ? 'text-emerald-600' : 'text-slate-400'}`}>
                {r.isActive ? 'Active' : 'Paused'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-lg px-3 py-2 border border-slate-100 dark:border-slate-800">
              IF {r.triggerType} {r.conditionField ? `AND ${r.conditionField} ${r.conditionOp} ${r.conditionValue}` : ''} → {r.actions.map((a) => a.type).join(', ')}
            </div>
            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="font-mono text-slate-500 tabular-nums">Runs: {r.runCount}</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => runRule(r.id)} className="inline-flex items-center gap-1 text-indigo-600 hover:underline cursor-pointer">
                  <Play className="h-3 w-3" /> Test Run
                </button>
                <button type="button" onClick={() => toggleRule(r.id)} className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline cursor-pointer">
                  <Pause className="h-3 w-3" /> {r.isActive ? 'Pause' : 'Resume'}
                </button>
                <button type="button" onClick={() => deleteRule(r.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Execution History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
          Recent Workflow Executions
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-2.5 px-4">Workflow</th>
              <th className="py-2.5 px-4">Trigger</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {runs.map((run) => (
              <tr key={run.id}>
                <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">{run.automationName}</td>
                <td className="py-2.5 px-4 font-mono text-slate-500">{run.triggerEvent}</td>
                <td className={`py-2.5 px-4 font-medium ${run.status === 'success' ? 'text-emerald-600' : run.status === 'failed' ? 'text-red-600' : 'text-slate-500'}`}>
                  {run.status === 'failed' && <AlertCircle className="h-3 w-3 inline mr-1" />}
                  {run.status}
                </td>
                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{run.resultSummary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 3. REPORTS & ANALYTICS VIEW
interface ReportPayload {
  summary: {
    paidRevenue: number;
    salesOrderRevenue: number;
    overdueReceivables: number;
    totalCustomers: number;
    totalLeads: number;
    leadConversionRate: number;
    appointmentsTotal: number;
    appointmentsCompleted: number;
    inventoryValuation: number;
    lowStockCount: number;
  };
  branchComparison: Array<{
    branchName: string;
    code: string;
    customers: number;
    appointments: number;
    salesRevenue: number;
    staffCount: number;
  }>;
  employeePerformance: Array<{
    name: string;
    role: string;
    tasksCompleted: number;
    tasksTotal: number;
    appointmentsHandled: number;
  }>;
  leadPipelineBreakdown: Array<{ stage: string; count: number; value: number }>;
}

export const ReportsView: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    authFetch(`/api/b/${business.id}/reports`)
      .then((r) => r.json())
      .then((json) => setReport(json));
  }, [business.id]);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ['Metric', 'Value'],
      ['Paid Revenue', String(report.summary.paidRevenue)],
      ['Sales Order Revenue', String(report.summary.salesOrderRevenue)],
      ['Overdue Receivables', String(report.summary.overdueReceivables)],
      ['Customers', String(report.summary.totalCustomers)],
      ['Leads', String(report.summary.totalLeads)],
      ['Lead Conversion %', String(report.summary.leadConversionRate)],
      ['Inventory Valuation', String(report.summary.inventoryValuation)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.slug}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateAiBrief = async () => {
    if (!report) return;
    setLoadingAi(true);
    try {
      const res = await authFetch(`/api/b/${business.id}/ai/report-summary`, {
        method: 'POST',
        body: JSON.stringify({ metrics: report }),
      });
      const json = await res.json();
      setAiSummary(json.summary || json.error || '');
    } finally {
      setLoadingAi(false);
    }
  };

  if (!report) {
    return <div className="p-8 text-center text-xs text-slate-500">Generating analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Reports & Analytics</h1>
          <p className="text-xs text-slate-500">Cross-branch revenue, conversion funnel, inventory valuation, and team output.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={generateAiBrief} disabled={loadingAi} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
            <Sparkles className="h-3.5 w-3.5" /> {loadingAi ? 'Summarizing...' : 'AI Executive Brief'}
          </button>
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium cursor-pointer">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium cursor-pointer">
            <Printer className="h-3.5 w-3.5" /> Save PDF
          </button>
        </div>
      </div>

      {aiSummary && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30 p-5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
          <div className="font-semibold text-indigo-700 dark:text-indigo-300 mb-2">AI Executive Summary</div>
          {aiSummary}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Collected Payments</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums">{formatMoney(report.summary.paidRevenue, business.currency)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Overdue Receivables</div>
          <div className="font-mono text-xl font-bold text-red-600 mt-1 tabular-nums">{formatMoney(report.summary.overdueReceivables, business.currency)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Lead Conversion Rate</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums">{report.summary.leadConversionRate}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Inventory Valuation</div>
          <div className="font-mono text-xl font-bold mt-1 tabular-nums">{formatMoney(report.summary.inventoryValuation, business.currency)}</div>
        </div>
      </div>

      {/* Lead Funnel */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Sales Pipeline Breakdown</h2>
        <div className="space-y-2.5">
          {report.leadPipelineBreakdown.map((st) => {
            const max = Math.max(...report.leadPipelineBreakdown.map((x) => x.count), 1);
            const pct = Math.round((st.count / max) * 100);
            return (
              <div key={st.stage} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-2 font-medium">{st.stage}</span>
                <div className="col-span-7 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <span className="col-span-3 text-right font-mono tabular-nums text-slate-500">
                  {st.count} · {formatMoney(st.value, business.currency)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">Branch Comparison</div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2.5 px-4">Branch</th>
                <th className="py-2.5 px-4 text-right">Clients</th>
                <th className="py-2.5 px-4 text-right">Bookings</th>
                <th className="py-2.5 px-4 text-right">Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {report.branchComparison.map((b) => (
                <tr key={b.code}>
                  <td className="py-2.5 px-4 font-sans font-medium">{b.branchName}</td>
                  <td className="py-2.5 px-4 text-right">{b.customers}</td>
                  <td className="py-2.5 px-4 text-right">{b.appointments}</td>
                  <td className="py-2.5 px-4 text-right">{formatMoney(b.salesRevenue, business.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">Employee Performance</div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2.5 px-4">Employee</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4 text-right">Tasks Done</th>
                <th className="py-2.5 px-4 text-right">Bookings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {report.employeePerformance.map((e, i) => (
                <tr key={i}>
                  <td className="py-2.5 px-4 font-sans font-medium">{e.name}</td>
                  <td className="py-2.5 px-4 font-sans capitalize text-slate-500">{e.role}</td>
                  <td className="py-2.5 px-4 text-right">{e.tasksCompleted}/{e.tasksTotal}</td>
                  <td className="py-2.5 px-4 text-right">{e.appointmentsHandled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
