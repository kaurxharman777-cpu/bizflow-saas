import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Calendar as CalendarIcon,
  ChevronDown,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Moon,
  Package,
  Plus,
  Settings,
  Shield,
  Sun,
  Target,
  UserCheck,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type { ModuleKey } from './shared/catalog.ts';
import type { BusinessWorkspace, UserProfile } from './types/bizflow.ts';
import { AuthLanding } from './components/AuthLanding.tsx';
import { OnboardingWizard } from './components/OnboardingWizard.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { AppointmentsModule, CalendarModule, CrmModule, LeadsModule } from './components/CoreModulesA.tsx';
import { InventoryModule, InvoicesModule, PaymentsModule, SalesModule } from './components/CoreModulesB.tsx';
import {
  AttendanceModule,
  BranchesModule,
  CommunicationsModule,
  EmployeesModule,
  IndustryAddonModule,
  MarketingModule,
  TasksModule,
} from './components/CoreModulesC.tsx';
import { AiAssistantView, AutomationsView, ReportsView } from './components/IntelligenceViews.tsx';
import {
  CustomerPortalView,
  PlatformAdminView,
  ProfileSettingsView,
  SubscriptionView,
  WorkspaceSettingsView,
} from './components/AccountAndGovernanceViews.tsx';

const MODULE_NAV_ITEMS: Array<{
  key: ModuleKey;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { key: 'crm', label: 'CRM & Customers', icon: Users },
  { key: 'leads', label: 'Lead Pipeline', icon: Target },
  { key: 'appointments', label: 'Appointments', icon: Clock },
  { key: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { key: 'sales', label: 'Sales & Orders', icon: DollarSign },
  { key: 'invoices', label: 'Invoices & PDF', icon: FileText },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'inventory', label: 'Inventory', icon: Package },
  { key: 'employees', label: 'Team & Roles', icon: UserCheck },
  { key: 'attendance', label: 'Attendance', icon: Briefcase },
  { key: 'tasks', label: 'Tasks & Projects', icon: FolderKanban },
  { key: 'branches', label: 'Branches', icon: Building2 },
  { key: 'marketing', label: 'Marketing', icon: Megaphone },
  { key: 'communications', label: 'Communications', icon: Mail },
  { key: 'industry_addon', label: 'Industry Hub', icon: Layers },
  { key: 'reports', label: 'Reports & Export', icon: BarChart3 },
  { key: 'automations', label: 'Automations', icon: Workflow },
  { key: 'ai_assistant', label: 'AI Assistant', icon: Bot },
];

export default function App() {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [businesses, setBusinesses] = useState<BusinessWorkspace[]>([]);
  const [activeBizId, setActiveBizId] = useState<number | null>(null);
  const [announcements, setAnnouncements] = useState<Array<{ id: number; title: string; message: string }>>([]);

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [portalMode, setPortalMode] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadAccount = async (preferBizId?: number) => {
    const res = await authFetch('/api/me');
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to load workspace');
    setProfile(json.user);
    setBusinesses(json.businesses || []);
    setAnnouncements(json.announcements || []);
    if (json.user?.preferences?.theme === 'dark') {
      setDarkMode(true);
    }
    const list: BusinessWorkspace[] = json.businesses || [];
    if (preferBizId && list.some((b) => b.id === preferBizId)) {
      setActiveBizId(preferBizId);
    } else if (list.length > 0 && (!activeBizId || !list.some((b) => b.id === activeBizId))) {
      setActiveBizId(list[0].id);
    } else if (list.length === 0) {
      setActiveBizId(null);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        try {
          await loadAccount();
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Failed to sync session');
        }
      } else {
        setProfile(null);
        setBusinesses([]);
        setActiveBizId(null);
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled or failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeedingDemo(true);
    try {
      const res = await authFetch('/api/demo/seed', { method: 'POST' });
      const json = await res.json();
      if (res.ok && json.businesses?.length) {
        await loadAccount(json.businesses[0].id);
        setShowOnboarding(false);
        setActiveTab('dashboard');
      }
    } finally {
      setSeedingDemo(false);
    }
  };

  if (portalMode) {
    return <CustomerPortalView onBack={() => setPortalMode(false)} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500">
        Initializing BizFlow...
      </div>
    );
  }

  if (!fbUser || !profile) {
    return (
      <AuthLanding
        onSignIn={handleSignIn}
        onOpenPortal={() => setPortalMode(true)}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  const activeBiz = businesses.find((b) => b.id === activeBizId) || null;

  // Empty account -> Onboarding or 1-click Dual-Tenant Demo Loader
  if (showOnboarding || !activeBiz) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-3 flex items-center justify-between">
          <div className="font-display text-lg font-bold">BizFlow</div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">{profile.email}</span>
            <button type="button" onClick={() => logOut()} className="text-slate-600 hover:text-slate-900 dark:text-slate-300 cursor-pointer">
              Sign out
            </button>
          </div>
        </header>

        {!showOnboarding && businesses.length === 0 && (
          <div className="mx-auto max-w-4xl px-4 pt-8">
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Want to explore BizFlow with realistic multi-business data?
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Load two isolated sample companies (Apex Athletics & Vanguard Motors) or complete the onboarding wizard below.
                </p>
              </div>
              <button
                type="button"
                disabled={seedingDemo}
                onClick={handleSeedDemo}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {seedingDemo ? 'Loading Demo...' : 'Load Sample Workspaces'}
              </button>
            </div>
          </div>
        )}

        <OnboardingWizard
          defaultEmail={profile.email}
          onCreated={async (id) => {
            await loadAccount(id);
            setShowOnboarding(false);
            setActiveTab('dashboard');
          }}
          onCancel={businesses.length > 0 ? () => setShowOnboarding(false) : undefined}
        />
      </div>
    );
  }

  const visibleModules = MODULE_NAV_ITEMS.filter((m) => activeBiz.activeModules.includes(m.key));

  const updateBizInState = (updated: BusinessWorkspace) => {
    setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col transition-transform lg:static lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">BizFlow</span>
            <button type="button" onClick={() => setMobileMenuOpen(false)} className="lg:hidden text-slate-500 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Multi-Business Switcher */}
          <div className="space-y-1.5">
            <div className="relative">
              <select
                value={activeBiz.id}
                onChange={(e) => {
                  setActiveBizId(Number(e.target.value));
                  setActiveTab('dashboard');
                }}
                className="w-full appearance-none rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 pr-8 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-2.5" />
            </div>
            <button
              type="button"
              onClick={() => {
                setShowOnboarding(true);
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:border-indigo-500 hover:text-indigo-600 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Add Another Business
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium transition-colors cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span className="truncate">Dashboard</span>
          </button>

          <div className="pt-3 pb-1 px-3 text-[11px] font-medium text-slate-400">Active Modules</div>
          {visibleModules.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 pb-1 px-3 text-[11px] font-medium text-slate-400">Workspace & Platform</div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('subscription');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium cursor-pointer ${
              activeTab === 'subscription' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <CreditCard className="h-4 w-4 shrink-0" />
            <span>Subscription & Billing</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('workspace_settings');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium cursor-pointer ${
              activeTab === 'workspace_settings' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Workspace & Modules</span>
          </button>
          <button
            type="button"
            onClick={() => setPortalMode(true)}
            className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Users className="h-4 w-4 shrink-0" />
            <span>Customer Portal</span>
          </button>
          {profile.isPlatformOwner && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('platform_admin');
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium cursor-pointer ${
                activeTab === 'platform_admin' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              <span>Platform Admin</span>
            </button>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="truncate text-left hover:text-indigo-600 cursor-pointer"
          >
            <div className="font-semibold truncate">{profile.fullName}</div>
            <div className="text-[11px] text-slate-500 truncate">{profile.email}</div>
          </button>
          <button type="button" onClick={() => logOut()} title="Sign out" className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-6 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="lg:hidden text-slate-600 cursor-pointer">
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span className="font-medium text-slate-900 dark:text-white">{activeBiz.name}</span>
              <span className="mx-2">/</span>
              <span className="capitalize">{activeTab.replace('_', ' ')}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              Account
            </button>
          </div>
        </header>

        {announcements.length > 0 && (
          <div className="bg-indigo-600 text-white px-6 py-1.5 text-xs flex items-center justify-between no-print">
            <span>
              <strong>{announcements[0].title}:</strong> {announcements[0].message}
            </span>
          </div>
        )}

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView business={activeBiz} onNavigate={setActiveTab} onBusinessUpdated={updateBizInState} />
          )}
          {activeTab === 'crm' && <CrmModule business={activeBiz} />}
          {activeTab === 'leads' && <LeadsModule business={activeBiz} />}
          {activeTab === 'appointments' && <AppointmentsModule business={activeBiz} />}
          {activeTab === 'calendar' && <CalendarModule business={activeBiz} />}
          {activeTab === 'sales' && <SalesModule business={activeBiz} />}
          {activeTab === 'invoices' && <InvoicesModule business={activeBiz} />}
          {activeTab === 'payments' && <PaymentsModule business={activeBiz} />}
          {activeTab === 'inventory' && <InventoryModule business={activeBiz} />}
          {activeTab === 'employees' && <EmployeesModule business={activeBiz} />}
          {activeTab === 'attendance' && <AttendanceModule business={activeBiz} />}
          {activeTab === 'tasks' && <TasksModule business={activeBiz} />}
          {activeTab === 'branches' && <BranchesModule business={activeBiz} />}
          {activeTab === 'marketing' && <MarketingModule business={activeBiz} />}
          {activeTab === 'communications' && <CommunicationsModule business={activeBiz} />}
          {activeTab === 'industry_addon' && <IndustryAddonModule business={activeBiz} />}
          {activeTab === 'reports' && <ReportsView business={activeBiz} />}
          {activeTab === 'automations' && <AutomationsView business={activeBiz} />}
          {activeTab === 'ai_assistant' && (
            <AiAssistantView
              business={activeBiz}
              onQuotaUpdated={(used, limit) => updateBizInState({ ...activeBiz, aiCallsUsed: used, aiCallsLimit: limit })}
            />
          )}
          {activeTab === 'subscription' && (
            <SubscriptionView business={activeBiz} onUpdated={updateBizInState} />
          )}
          {activeTab === 'workspace_settings' && (
            <WorkspaceSettingsView
              business={activeBiz}
              onUpdated={updateBizInState}
              onDeleted={() => loadAccount()}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileSettingsView user={profile} onUpdated={setProfile} />
          )}
          {activeTab === 'platform_admin' && <PlatformAdminView />}
        </main>
      </div>
    </div>
  );
}
