import React, { useEffect, useState } from 'react';
import { Bell, Check, Clock, Mail, MapPin, Plus, Send } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { INDUSTRIES, ROLE_PERMISSIONS, type UserRole } from '../shared/catalog.ts';
import type {
  AttendanceItem,
  BranchItem,
  BusinessWorkspace,
  CampaignItem,
  CommunicationItem,
  EmployeeItem,
  IndustryRecordItem,
  NotificationItem,
  ProjectItem,
  TaskItem,
} from '../types/bizflow.ts';

// 9. TEAM & ROLES MODULE
export const EmployeesModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    role: 'staff' as UserRole,
    department: 'Operations',
    designation: 'Specialist',
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/employees`);
    const json = await res.json();
    setEmployees(json.employees || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await authFetch(`/api/b/${business.id}/employees`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Invite failed');
      return;
    }
    setForm({ fullName: '', email: '', role: 'staff', department: 'Operations', designation: 'Specialist' });
    setShowForm(false);
    load();
  };

  const changeRole = async (id: number, role: UserRole) => {
    await authFetch(`/api/b/${business.id}/employees/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    load();
  };

  const avatars = [
    '/src/assets/images/avatar_founder_portrait_1797251270810.jpg',
    '/src/assets/images/avatar_ops_manager_1797251271288.jpg',
    '/src/assets/images/avatar_sales_lead_1797251271722.jpg',
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Team & Role Permissions</h1>
          <p className="text-xs text-slate-500">Invite staff, assign roles (Owner, Admin, Manager, Staff), and manage departments.</p>
        </div>
        {(business.userRole === 'owner' || business.userRole === 'admin') && (
          <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Plus className="h-3.5 w-3.5" /> Invite Member
          </button>
        )}
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}

      {showForm && (
        <form onSubmit={invite} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required type="email" placeholder="Work Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="staff">Staff</option>
            </select>
            <input placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Send Invite</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">Team Member</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Joined</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {employees.map((emp, idx) => (
              <tr key={emp.id}>
                <td className="py-3 px-4 flex items-center gap-3">
                  <img
                    src={avatars[idx % avatars.length]}
                    alt={emp.fullName}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  />
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{emp.fullName}</div>
                    <div className="text-slate-500">{emp.email}</div>
                  </div>
                </td>
                <td className="py-3 px-4">{emp.department} · {emp.designation}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{emp.joiningDate || '—'}</td>
                <td className="py-3 px-4 capitalize text-emerald-600">{emp.inviteStatus}</td>
                <td className="py-3 px-4">
                  <select
                    disabled={emp.role === 'owner' || (business.userRole !== 'owner' && business.userRole !== 'admin')}
                    value={emp.role}
                    onChange={(e) => changeRole(emp.id, e.target.value as UserRole)}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs capitalize"
                  >
                    <option value="owner">owner</option>
                    <option value="admin">admin</option>
                    <option value="manager">manager</option>
                    <option value="staff">staff</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* RBAC Matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">Role-Based Access Policy</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(Object.keys(ROLE_PERMISSIONS) as UserRole[]).map((role) => (
            <div key={role} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="font-semibold capitalize text-slate-900 dark:text-white">{role}</div>
              <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                {ROLE_PERMISSIONS[role].map((p) => p.replace('_', ' ')).join(' · ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 10. ATTENDANCE MODULE
export const AttendanceModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [records, setRecords] = useState<AttendanceItem[]>([]);
  const [showLeave, setShowLeave] = useState(false);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveDate, setLeaveDate] = useState(new Date().toISOString().slice(0, 10));

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/attendance`);
    const json = await res.json();
    setRecords(json.attendance || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const clockIn = async () => {
    const now = new Date().toTimeString().slice(0, 5);
    await authFetch(`/api/b/${business.id}/attendance`, {
      method: 'POST',
      body: JSON.stringify({ checkIn: now, recordType: 'Present' }),
    });
    load();
  };

  const clockOut = async (id: number) => {
    const now = new Date().toTimeString().slice(0, 5);
    await authFetch(`/api/b/${business.id}/attendance/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ checkOut: now }),
    });
    load();
  };

  const submitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/attendance`, {
      method: 'POST',
      body: JSON.stringify({ date: leaveDate, recordType: 'Leave', leaveReason }),
    });
    setLeaveReason('');
    setShowLeave(false);
    load();
  };

  const approveLeave = async (id: number, status: string) => {
    await authFetch(`/api/b/${business.id}/attendance/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Attendance & Leave</h1>
          <p className="text-xs text-slate-500">Daily check-in/check-out clock and team leave approvals.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowLeave((v) => !v)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer">
            Request Leave
          </button>
          <button type="button" onClick={clockIn} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Clock className="h-3.5 w-3.5" /> Check In Now
          </button>
        </div>
      </div>

      {showLeave && (
        <form onSubmit={submitLeave} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Date</label>
            <input type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-slate-500 mb-1">Reason</label>
            <input required placeholder="Annual or sick leave..." value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">Submit</button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Check In / Out</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {records.map((r) => (
              <tr key={r.id}>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{r.employeeName}</td>
                <td className="py-3 px-4 font-mono tabular-nums">{r.date}</td>
                <td className="py-3 px-4">{r.recordType} {r.leaveReason ? `· ${r.leaveReason}` : ''}</td>
                <td className="py-3 px-4 font-mono tabular-nums">{r.checkIn || '—'} / {r.checkOut || '—'}</td>
                <td className="py-3 px-4">{r.status}</td>
                <td className="py-3 px-4 text-right space-x-2">
                  {r.recordType === 'Present' && !r.checkOut && (
                    <button type="button" onClick={() => clockOut(r.id)} className="text-indigo-600 hover:underline cursor-pointer">Check Out</button>
                  )}
                  {r.recordType === 'Leave' && r.status === 'Pending' && (
                    <button type="button" onClick={() => approveLeave(r.id, 'Approved')} className="text-emerald-600 hover:underline cursor-pointer">Approve</button>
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

// 11. TASKS & PROJECTS MODULE
export const TasksModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    priority: 'Medium',
    dueDate: new Date().toISOString().slice(0, 10),
    assignedTo: '',
    projectId: '',
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/tasks`);
    const json = await res.json();
    setTasks(json.tasks || []);
    setProjects(json.projects || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/tasks`, {
      method: 'POST',
      body: JSON.stringify({ ...form, projectId: form.projectId ? Number(form.projectId) : null }),
    });
    setForm({ title: '', priority: 'Medium', dueDate: new Date().toISOString().slice(0, 10), assignedTo: '', projectId: '' });
    setShowTaskForm(false);
    load();
  };

  const setStatus = async (id: number, status: string) => {
    await authFetch(`/api/b/${business.id}/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Tasks & Projects</h1>
          <p className="text-xs text-slate-500">Assign priorities, deadlines, and monitor team execution.</p>
        </div>
        <button type="button" onClick={() => setShowTaskForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> New Task
        </button>
      </div>

      {projects.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {projects.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">{p.name}</div>
              <div className="text-[11px] text-slate-500 mt-1">{p.description}</div>
              <div className="text-[11px] text-indigo-600 mt-2 font-mono">{p.status} · Due {p.dueDate || 'TBD'}</div>
            </div>
          ))}
        </div>
      )}

      {showTaskForm && (
        <form onSubmit={createTask} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required placeholder="Task Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:col-span-2" />
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Assigned To" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowTaskForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Create Task</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-3 px-4">Task</th>
              <th className="py-3 px-4">Priority</th>
              <th className="py-3 px-4">Assignee</th>
              <th className="py-3 px-4">Due Date</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {tasks.map((t) => (
              <tr key={t.id}>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{t.title}</td>
                <td className={`py-3 px-4 font-medium ${t.priority === 'Urgent' ? 'text-red-600' : 'text-slate-600 dark:text-slate-300'}`}>{t.priority}</td>
                <td className="py-3 px-4">{t.assignedTo || 'Unassigned'}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{t.dueDate || '—'}</td>
                <td className="py-3 px-4">
                  <select value={t.status} onChange={(e) => setStatus(t.id, e.target.value)} className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs">
                    <option value="Todo">Todo</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Review">Review</option>
                    <option value="Done">Done</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 12. BRANCHES MODULE
export const BranchesModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', code: '', address: '', phone: '', managerName: '' });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/branches`);
    const json = await res.json();
    setBranches(json.branches || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const addBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await authFetch(`/api/b/${business.id}/branches`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to add branch');
      return;
    }
    setForm({ name: '', code: '', address: '', phone: '', managerName: '' });
    setShowForm(false);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Multi-Branch Locations</h1>
          <p className="text-xs text-slate-500">Manage storefronts, studios, or offices under {business.name}.</p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> Add Branch
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}

      {showForm && (
        <form onSubmit={addBranch} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Branch Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required placeholder="Code (e.g. NYC)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Manager Name" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:col-span-2" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Save Branch</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {branches.map((br) => (
          <div key={br.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-indigo-600">{br.code}</span>
              <span className="text-[11px] text-slate-500">{br.isPrimary ? 'Primary HQ' : 'Branch'}</span>
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{br.name}</h3>
            <div className="flex items-start gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>{br.address || 'No street address'}</span>
            </div>
            <div className="text-xs text-slate-500">Manager: {br.managerName || 'Assigned at HQ'}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// 13. MARKETING MODULE
export const MarketingModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', channel: 'Email', targetSegment: 'All', subject: '', message: '' });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/campaigns`);
    const json = await res.json();
    setCampaigns(json.campaigns || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const launch = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/campaigns`, {
      method: 'POST',
      body: JSON.stringify({ ...form, status: 'Active' }),
    });
    setForm({ name: '', channel: 'Email', targetSegment: 'All', subject: '', message: '' });
    setShowForm(false);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Marketing Campaigns</h1>
          <p className="text-xs text-slate-500">Segmented promotional campaigns and engagement performance.</p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Send className="h-3.5 w-3.5" /> Launch Campaign
        </button>
      </div>

      {showForm && (
        <form onSubmit={launch} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Campaign Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="Email">Email</option>
              <option value="SMS">SMS</option>
              <option value="In-App">In-App</option>
            </select>
            <select value={form.targetSegment} onChange={(e) => setForm({ ...form, targetSegment: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="All">All Segments</option>
              <option value="VIP">VIP</option>
              <option value="Regular">Regular</option>
              <option value="At-Risk">At-Risk</option>
            </select>
          </div>
          <input required placeholder="Promotional Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <textarea required rows={2} placeholder="Promotional message..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Send Campaign</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {campaigns.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
              <span className="text-emerald-600 font-medium">{c.status}</span>
            </div>
            <div className="text-xs text-slate-500">{c.channel} · Audience: {c.targetSegment}</div>
            <div className="text-xs text-slate-700 dark:text-slate-300 pt-1">{c.subject}</div>
            <div className="flex gap-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <span>Sent: {c.sentCount}</span>
              <span>Opens: {c.openCount}</span>
              <span>Conversions: {c.conversionCount}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// 14. COMMUNICATIONS & NOTIFICATIONS MODULE
export const CommunicationsModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const [comms, setComms] = useState<CommunicationItem[]>([]);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [form, setForm] = useState({ customerName: '', channel: 'Email', subject: '', body: '' });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/communications`);
    const json = await res.json();
    setComms(json.communications || []);
    setNotifs(json.notifications || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const sendMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/communications`, {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({ customerName: '', channel: 'Email', subject: '', body: '' });
    load();
  };

  const applyTemplate = (tpl: 'appt' | 'invoice') => {
    if (tpl === 'appt') {
      setForm({
        ...form,
        subject: `Appointment Reminder — ${business.name}`,
        body: 'Hello, this is a friendly reminder regarding your upcoming scheduled session with our team.',
      });
    } else {
      setForm({
        ...form,
        subject: `Invoice Follow-up — ${business.name}`,
        body: 'Hello, please review your open invoice inside your BizFlow Customer Portal at your earliest convenience.',
      });
    }
  };

  const markRead = async () => {
    await authFetch(`/api/b/${business.id}/notifications/mark-read`, { method: 'POST' });
    load();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-5">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Communications & Templates</h1>
          <p className="text-xs text-slate-500">Customer message logs and reusable outreach templates.</p>
        </div>

        <form onSubmit={sendMsg} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Log or Send Customer Message</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => applyTemplate('appt')} className="text-[11px] text-indigo-600 hover:underline cursor-pointer">Appointment Template</button>
              <button type="button" onClick={() => applyTemplate('invoice')} className="text-[11px] text-indigo-600 hover:underline cursor-pointer">Invoice Template</button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Customer Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              <option value="Email">Email</option>
              <option value="SMS">SMS</option>
              <option value="Note">Internal Note</option>
            </select>
          </div>
          <input required placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <textarea required rows={3} placeholder="Message body..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Mail className="h-3.5 w-3.5" /> Record Communication
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {comms.map((c) => (
            <div key={c.id} className="p-4 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">{c.subject}</span>
                <span className="text-slate-400">{c.channel} · {c.direction}</span>
              </div>
              <div className="text-slate-500">To/From: {c.customerName} · By {c.createdBy}</div>
              <p className="text-slate-700 dark:text-slate-300 pt-1">{c.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="h-4 w-4 text-indigo-600" /> Notifications
          </h2>
          <button type="button" onClick={markRead} className="text-xs text-indigo-600 hover:underline cursor-pointer">
            Mark all read
          </button>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {notifs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">All caught up.</div>
          ) : (
            notifs.map((n) => (
              <div key={n.id} className={`p-3.5 text-xs ${n.isRead ? 'opacity-65' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                  <span className="text-[11px] text-slate-400">{n.category}</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 mt-1">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// 15. INDUSTRY-SPECIFIC ADD-ON MODULE
export const IndustryAddonModule: React.FC<{ business: BusinessWorkspace }> = ({ business }) => {
  const industryDef = INDUSTRIES.find((i) => i.id === business.industry) || INDUSTRIES[INDUSTRIES.length - 1];
  const [records, setRecords] = useState<IndustryRecordItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    recordType: industryDef.addonRecordTypes[0],
    title: '',
    subtitle: '',
    status: 'Active',
    fieldA: '',
    fieldB: '',
  });

  const load = async () => {
    const res = await authFetch(`/api/b/${business.id}/industry-records`);
    const json = await res.json();
    setRecords(json.records || []);
  };

  useEffect(() => {
    load();
  }, [business.id]);

  const addRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    await authFetch(`/api/b/${business.id}/industry-records`, {
      method: 'POST',
      body: JSON.stringify({
        recordType: form.recordType,
        title: form.title,
        subtitle: form.subtitle,
        status: form.status,
        metadata: {
          [industryDef.addonFields[0] || 'detail']: form.fieldA,
          [industryDef.addonFields[1] || 'value']: form.fieldB,
        },
      }),
    });
    setForm({ ...form, title: '', subtitle: '', fieldA: '', fieldB: '' });
    setShowForm(false);
    load();
  };

  const toggleStatus = async (rec: IndustryRecordItem) => {
    const next = rec.status === 'Active' ? 'Completed' : 'Active';
    await authFetch(`/api/b/${business.id}/industry-records/${rec.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">{industryDef.addonTitle}</h1>
          <p className="text-xs text-slate-500">
            Optional {industryDef.name} module supporting {industryDef.addonRecordTypes.join(', ')}.
          </p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> Add {industryDef.addonRecordTypes[0]}
        </button>
      </div>

      {showForm && (
        <form onSubmit={addRecord} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              {industryDef.addonRecordTypes.map((rt) => (
                <option key={rt} value={rt}>{rt}</option>
              ))}
            </select>
            <input required placeholder="Record Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder="Subtitle / Summary" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder={industryDef.addonFields[0] || 'Attribute 1'} value={form.fieldA} onChange={(e) => setForm({ ...form, fieldA: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input placeholder={industryDef.addonFields[1] || 'Attribute 2'} value={form.fieldB} onChange={(e) => setForm({ ...form, fieldB: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">Save Record</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {records.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-indigo-600">{r.recordType}</span>
              <button type="button" onClick={() => toggleStatus(r)} className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <Check className="h-3 w-3" /> {r.status}
              </button>
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{r.title}</h3>
            <p className="text-xs text-slate-500">{r.subtitle}</p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {Object.entries(r.metadata || {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
