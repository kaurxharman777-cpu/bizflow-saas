import React, { useEffect, useState } from 'react';
import { ArrowRight, Calendar as CalIcon, Check, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { formatMoney } from '../shared/catalog.ts';
import type {
  AppointmentItem,
  BusinessWorkspace,
  CustomerItem,
  LeadItem,
  TaskItem,
} from '../types/bizflow.ts';

// 1. CRM MODULE
export const CrmModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<CustomerItem | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    segment: 'Regular',
    notes: '',
    followUpDate: '',
  });
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/b/${business.id}/customers`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setCustomers(json.customers || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await authFetch(`/api/b/${business.id}/customers`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to add customer');
      return;
    }
    setForm({ name: '', email: '', phone: '', company: '', segment: 'Regular', notes: '', followUpDate: '' });
    setShowForm(false);
    load();
  };

  const handleSaveNotes = async () => {
    if (!selected) return;
    await authFetch(`/api/b/${business.id}/customers/${selected.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ notes: selected.notes, segment: selected.segment, followUpDate: selected.followUpDate }),
    });
    load();
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/b/${business.id}/customers/${id}`, { method: 'DELETE' });
    if (selected?.id === id) setSelected(null);
    load();
  };

  const filtered = customers.filter((c) => {
    const matchesSeg = segmentFilter === 'All' || c.segment === segmentFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q);
    return matchesSeg && matchesSearch;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">CRM & Customers</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Profiles, segments, follow-up reminders, and portal PIN access (Default PIN: 1234).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer shrink-0"
        >
          <UserPlus className="h-3.5 w-3.5" /> Add Customer
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="VIP">VIP</option>
              <option value="Regular">Regular</option>
              <option value="New">New</option>
              <option value="At-Risk">At-Risk</option>
            </select>
            <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <textarea placeholder="Customer notes..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Save Customer</button>
          </div>
        </form>
      )}

      {/* Search & Segment Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
          {['All', 'VIP', 'Regular', 'New', 'At-Risk'].map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setSegmentFilter(seg)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                segmentFilter === seg ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${selected ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto`}>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading customers...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No customers match your filter.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Segment</th>
                  <th className="py-3 px-4">Follow-Up</th>
                  <th className="py-3 px-4 text-right">Total Spent</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{c.name}</div>
                      <div className="text-slate-500">{c.email} {c.company ? `· ${c.company}` : ''}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{c.segment}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 tabular-nums">{c.followUpDate || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 dark:text-white tabular-nums">
                      {formatMoney(c.totalSpent, business.currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(c.id);
                        }}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Delete customer"
                      >
                        <Trash2 className="h-3.5 w-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {selected && (
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{selected.name}</h3>
                <p className="text-xs text-slate-500">{selected.email} · {selected.phone || 'No phone'}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer">Close</button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Segment</label>
                <select
                  value={selected.segment}
                  onChange={(e) => setSelected({ ...selected, segment: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
                >
                  <option value="VIP">VIP</option>
                  <option value="Regular">Regular</option>
                  <option value="New">New</option>
                  <option value="At-Risk">At-Risk</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Follow-Up Reminder</label>
                <input
                  type="date"
                  value={selected.followUpDate}
                  onChange={(e) => setSelected({ ...selected, followUpDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Notes & History</label>
                <textarea
                  rows={4}
                  value={selected.notes}
                  onChange={(e) => setSelected({ ...selected, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveNotes}
                className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Save Customer Record
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// 2. LEADS MODULE
export const LeadsModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'pipeline' | 'table'>('pipeline');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    source: 'Website',
    priority: 'Medium',
    estimatedValue: 1000,
    followUpDate: '',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    const res = await authFetch(`/api/b/${business.id}/leads`);
    const json = await res.json();
    setLeads(json.leads || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const createLead = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/leads`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({ name: '', email: '', phone: '', company: '', source: 'Website', priority: 'Medium', estimatedValue: 1000, followUpDate: '', notes: '' });
    setShowForm(false);
    load();
  };

  const updateStage = async (id: number, status: string) => {
    await authFetch(`/api/b/${business.id}/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  };

  const convertToCustomer = async (id: number) => {
    await authFetch(`/api/b/${business.id}/leads/${id}/convert`, { method: 'POST' });
    load();
  };

  const stages = ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Lead Pipeline</h1>
          <p className="text-xs text-slate-500">Track lead sources, priority, pipeline stage, and convert to customers.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setView('pipeline')} className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${view === 'pipeline' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}>Pipeline</button>
            <button type="button" onClick={() => setView('table')} className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${view === 'table' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}>Table</button>
          </div>
          <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Plus className="h-3.5 w-3.5" /> New Lead
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={createLead} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Lead Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="Website">Website</option>
              <option value="Referral">Referral</option>
              <option value="Paid Ads">Paid Ads</option>
              <option value="Walk-in">Walk-in</option>
              <option value="Social">Social</option>
            </select>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
            <input type="number" placeholder="Est. Value" value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Create Lead</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">Loading pipeline...</div>
      ) : view === 'pipeline' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {stages.map((stage) => {
            const items = leads.filter((l) => l.status === stage);
            return (
              <div key={stage} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span>{stage}</span>
                  <span className="font-mono text-slate-500 tabular-nums">{items.length}</span>
                </div>
                {items.map((l) => (
                  <div key={l.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">{l.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {l.source} · {l.priority}
                    </div>
                    <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {formatMoney(l.estimatedValue, business.currency)}
                    </div>
                    <select
                      value={l.status}
                      onChange={(e) => updateStage(l.id, e.target.value)}
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                    >
                      {stages.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {!l.convertedCustomerId && l.status !== 'Lost' && (
                      <button
                        type="button"
                        onClick={() => convertToCustomer(l.id)}
                        className="w-full inline-flex items-center justify-center gap-1 rounded bg-slate-900 dark:bg-slate-800 py-1 text-[11px] font-medium text-white hover:bg-indigo-600 cursor-pointer"
                      >
                        Convert <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    {l.convertedCustomerId && (
                      <div className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                        <Check className="h-3 w-3" /> Converted
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4 text-right">Value</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {leads.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{l.name} <span className="text-slate-400">· {l.company}</span></td>
                  <td className="py-3 px-4">{l.source}</td>
                  <td className="py-3 px-4">{l.priority}</td>
                  <td className="py-3 px-4">{l.status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatMoney(l.estimatedValue, business.currency)}</td>
                  <td className="py-3 px-4 text-right">
                    {!l.convertedCustomerId ? (
                      <button type="button" onClick={() => convertToCustomer(l.id)} className="text-indigo-600 hover:underline cursor-pointer">
                        Convert to Customer
                      </button>
                    ) : (
                      <span className="text-emerald-600">Converted</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// 3. APPOINTMENTS MODULE
export const AppointmentsModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    title: '',
    date: new Date().toISOString().slice(0, 10),
    timeSlot: '10:00',
    durationMins: 45,
    staffName: '',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    const res = await authFetch(`/api/b/${business.id}/appointments`);
    const json = await res.json();
    setAppointments(json.appointments || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const createAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/appointments`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({ customerName: '', title: '', date: new Date().toISOString().slice(0, 10), timeSlot: '10:00', durationMins: 45, staffName: '', notes: '' });
    setShowForm(false);
    load();
  };

  const updateStatus = async (id: number, status: string) => {
    await authFetch(`/api/b/${business.id}/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Appointments & Bookings</h1>
          <p className="text-xs text-slate-500">Schedule bookings, assign staff, and update attendance status.</p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> New Appointment
        </button>
      </div>

      {showForm && (
        <form onSubmit={createAppt} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Customer Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required placeholder="Service / Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Assigned Staff" value={form.staffName} onChange={(e) => setForm({ ...form, staffName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required type="time" value={form.timeSlot} onChange={(e) => setForm({ ...form, timeSlot: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input type="number" placeholder="Duration (mins)" value={form.durationMins} onChange={(e) => setForm({ ...form, durationMins: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Book Slot</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading bookings...</div>
        ) : appointments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No appointments booked yet.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-3 px-4">Date & Slot</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Staff</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-900 dark:text-white">{a.date} · {a.timeSlot} ({a.durationMins}m)</td>
                  <td className="py-3 px-4 font-medium">{a.title}</td>
                  <td className="py-3 px-4">{a.customerName}</td>
                  <td className="py-3 px-4 text-slate-500">{a.staffName || 'Unassigned'}</td>
                  <td className="py-3 px-4">
                    <select
                      value={a.status}
                      onChange={(e) => updateStatus(a.id, e.target.value)}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                    >
                      <option value="Scheduled">Scheduled</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                      <option value="No-Show">No-Show</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// 4. CALENDAR MODULE
export const CalendarModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [mode, setMode] = useState<'day' | 'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    Promise.all([
      authFetch(`/api/b/${business.id}/appointments`).then((r) => r.json()),
      authFetch(`/api/b/${business.id}/tasks`).then((r) => r.json()),
    ]).then(([aJson, tJson]) => {
      setAppointments(aJson.appointments || []);
      setTasks(tJson.tasks || []);
    });
  }, [business.id]);

  const events = [
    ...appointments.map((a) => ({
      id: `a-${a.id}`,
      date: a.date,
      time: a.timeSlot,
      title: `${a.title} (${a.customerName})`,
      kind: 'Appointment',
      owner: a.staffName,
    })),
    ...tasks
      .filter((t) => t.dueDate)
      .map((t) => ({
        id: `t-${t.id}`,
        date: t.dueDate,
        time: 'Due',
        title: t.title,
        kind: 'Task Deadline',
        owner: t.assignedTo,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const visibleEvents =
    mode === 'day'
      ? events.filter((e) => e.date === anchorDate)
      : mode === 'week'
        ? events.filter((e) => {
            const diff = Math.abs(new Date(e.date).getTime() - new Date(anchorDate).getTime());
            return diff <= 7 * 86400000;
          })
        : events;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Unified Calendar</h1>
          <p className="text-xs text-slate-500">Appointments and task deadlines synchronized in daily, weekly, and monthly views.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={anchorDate}
            onChange={(e) => setAnchorDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
            {(['day', 'week', 'month'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1 text-xs font-medium capitalize rounded-md cursor-pointer ${
                  mode === m ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {visibleEvents.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <CalIcon className="h-5 w-5 text-slate-400" />
            <span>No events or deadlines scheduled in this {mode} window.</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleEvents.map((ev) => (
              <div key={ev.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{ev.title}</div>
                  <div className="text-slate-500 mt-0.5">
                    {ev.kind} · {ev.owner || 'Team'}
                  </div>
                </div>
                <div className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                  {ev.date} · {ev.time}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
