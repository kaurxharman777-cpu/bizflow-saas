import React, { useState } from 'react';
import { ArrowRight, Building2, Check, Layers, ShieldCheck, Sparkles, Workflow } from 'lucide-react';
import { INDUSTRIES, SUBSCRIPTION_PLANS } from '../shared/catalog.ts';

interface AuthLandingProps {
  onSignIn: () => Promise<void>;
  onOpenPortal: () => void;
  authLoading: boolean;
  authError: string | null;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({
  onSignIn,
  onOpenPortal,
  authLoading,
  authError,
}) => {
  const [selectedIndustry, setSelectedIndustry] = useState(INDUSTRIES[0].id);
  const activeIndustry = INDUSTRIES.find((i) => i.id === selectedIndustry) || INDUSTRIES[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a href="#top" className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            BizFlow
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#industries" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Industries
            </a>
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <button
              type="button"
              onClick={onOpenPortal}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Customer Portal
            </button>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authLoading ? 'Connecting...' : 'Sign in with Google'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Split Hero */}
        <section className="mx-auto max-w-7xl px-6 pt-14 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Multi-Tenant Business Operating System
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] text-balance">
                One modular workspace for every business you run.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Select your industry, activate only the operational modules you need, automate daily
                workflows, and manage multiple branches and teams from one isolated PostgreSQL workspace.
              </p>

              {authError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authLoading}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {authLoading ? 'Signing in...' : 'Launch Your Workspace'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Customer Portal
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-2">
                <span>18 Toggleable Modules</span>
                <span aria-hidden="true">·</span>
                <span>Strict Tenant Isolation</span>
                <span aria-hidden="true">·</span>
                <span>AI Assistant & Automation Engine</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] overflow-hidden rounded-xl border border-slate-200 bg-slate-200 dark:border-slate-800 dark:bg-slate-900">
                <img
                  src="/src/assets/images/bizflow_hero_workspace_1797251269788.jpg"
                  alt="Modern executive business workspace running BizFlow"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white">
                  <p className="text-xs font-medium text-slate-200">
                    Multi-Business Command Center
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold">
                    Switch seamlessly between gyms, workshops, clinics, and retail branches.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column metric strip below hero */}
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">18</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Independent core & growth modules</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">12</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Industry-tailored workspace presets</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">4 Roles</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Owner, Admin, Manager & Staff RBAC</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">100%</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Isolated per-business data queries</div>
            </div>
          </div>
        </section>

        {/* Interactive Industry Configurator Preview */}
        <section id="industries" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-14">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Tailored by Industry, Configured in Seconds
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Select an industry to inspect its recommended module bundle and specialized records.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-6">
              {INDUSTRIES.slice(0, 10).map((ind) => (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => setSelectedIndustry(ind.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedIndustry === ind.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
                  }`}
                >
                  {ind.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-6">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Selected Industry</div>
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white mt-1">
                  {activeIndustry.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                  Subcategories: {activeIndustry.subcategories.join(' · ')}
                </p>
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Industry Add-On Module</div>
                  <div className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                    {activeIndustry.addonTitle}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Record types: {activeIndustry.addonRecordTypes.join(', ')}
                  </div>
                </div>
              </div>
              <div className="lg:col-span-2">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                  Recommended Modules Activated Automatically
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {activeIndustry.recommendedModules.map((mod) => (
                    <div
                      key={mod}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate capitalize">{mod.replace('_', ' ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="capabilities" className="mx-auto max-w-7xl px-6 py-14">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-8">
            Built for Real Multi-Tenant Operations
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <Building2 className="h-5 w-5 text-indigo-600 mb-3" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Multi-Business & Branch Isolation</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Run separate companies under one login with strict PostgreSQL tenant scoping and branch-level comparisons.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <Layers className="h-5 w-5 text-indigo-600 mb-3" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">CRM, Sales, Invoices & Stock</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Convert leads into customers, issue numbered PDF invoices, record payments, and monitor low-stock alerts.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <Workflow className="h-5 w-5 text-indigo-600 mb-3" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Trigger → Condition → Action</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Automate follow-ups, restock tasks, and overdue invoice alerts with duplicate prevention and execution logs.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <Sparkles className="h-5 w-5 text-indigo-600 mb-3" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">Role-Aware AI Assistant</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Analyze business trends, draft customer messages, and propose tasks or workflows requiring explicit confirmation.
              </p>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-14">
          <div className="mx-auto max-w-7xl px-6">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-2">
              Transparent SaaS Plans
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-8">
              Start with a 14-day trial and scale branches, team seats, and AI quota as you grow.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {SUBSCRIPTION_PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-5"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{plan.audience}</div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">{plan.name}</h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                        ${plan.monthlyPrice}
                      </span>
                      <span className="text-xs text-slate-500">/month</span>
                    </div>
                    <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      {plan.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="mt-6 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Start with {plan.name}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <span>BizFlow Multi-Tenant SaaS Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={onOpenPortal} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Customer Portal
            </button>
            <button type="button" onClick={onSignIn} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Workspace Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
