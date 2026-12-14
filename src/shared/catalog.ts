export type UserRole = 'owner' | 'admin' | 'manager' | 'staff';

export type ModuleKey =
  | 'crm'
  | 'leads'
  | 'appointments'
  | 'calendar'
  | 'sales'
  | 'invoices'
  | 'payments'
  | 'inventory'
  | 'employees'
  | 'attendance'
  | 'tasks'
  | 'branches'
  | 'marketing'
  | 'communications'
  | 'reports'
  | 'automations'
  | 'ai_assistant'
  | 'industry_addon';

export interface ModuleDefinition {
  key: ModuleKey;
  label: string;
  category: 'Customer & Sales' | 'Operations & Stock' | 'People & Projects' | 'Intelligence & Growth';
  description: string;
  minPlan: 'free' | 'starter' | 'growth' | 'business';
}

export const MODULE_CATALOG: ModuleDefinition[] = [
  { key: 'crm', label: 'CRM & Customers', category: 'Customer & Sales', description: 'Customer profiles, segments, notes, and follow-ups', minPlan: 'free' },
  { key: 'leads', label: 'Lead Pipeline', category: 'Customer & Sales', description: 'Lead sources, pipeline stages, priority, and conversion', minPlan: 'free' },
  { key: 'appointments', label: 'Appointments', category: 'Customer & Sales', description: 'Bookings, staff assignments, and slot scheduling', minPlan: 'free' },
  { key: 'calendar', label: 'Calendar', category: 'Customer & Sales', description: 'Daily, weekly, and monthly unified schedule views', minPlan: 'free' },
  { key: 'sales', label: 'Sales & Orders', category: 'Customer & Sales', description: 'Order records, discounts, taxes, and sales ledger', minPlan: 'free' },
  { key: 'invoices', label: 'Invoices & PDF', category: 'Customer & Sales', description: 'Numbered invoices, due dates, and PDF downloads', minPlan: 'free' },
  { key: 'payments', label: 'Payments', category: 'Customer & Sales', description: 'Payment methods, receipts, and refund tracking', minPlan: 'free' },
  { key: 'inventory', label: 'Inventory & Catalog', category: 'Operations & Stock', description: 'SKUs, services, stock counts, and low-stock alerts', minPlan: 'free' },
  { key: 'employees', label: 'Team & Roles', category: 'People & Projects', description: 'Employee directory, invitations, and role permissions', minPlan: 'free' },
  { key: 'attendance', label: 'Attendance & Leave', category: 'People & Projects', description: 'Daily check-ins, check-outs, and leave approvals', minPlan: 'starter' },
  { key: 'tasks', label: 'Tasks & Projects', category: 'People & Projects', description: 'Project boards, priorities, deadlines, and assignees', minPlan: 'free' },
  { key: 'branches', label: 'Multi-Branch', category: 'Operations & Stock', description: 'Locations, branch staff, and branch comparisons', minPlan: 'starter' },
  { key: 'marketing', label: 'Marketing', category: 'Intelligence & Growth', description: 'Segmented campaigns and engagement tracking', minPlan: 'starter' },
  { key: 'communications', label: 'Communications', category: 'Intelligence & Growth', description: 'Notification center, templates, and customer logs', minPlan: 'free' },
  { key: 'reports', label: 'Reports & Export', category: 'Intelligence & Growth', description: 'Cross-module analytics with CSV and PDF exports', minPlan: 'free' },
  { key: 'automations', label: 'Automation Engine', category: 'Intelligence & Growth', description: 'Trigger-condition-action rules and run logs', minPlan: 'starter' },
  { key: 'ai_assistant', label: 'AI Business Assistant', category: 'Intelligence & Growth', description: 'Natural-language insights, drafts, and action proposals', minPlan: 'free' },
  { key: 'industry_addon', label: 'Industry Add-On', category: 'Operations & Stock', description: 'Specialized workspace records tailored to your industry', minPlan: 'free' },
];

export interface IndustryDefinition {
  id: string;
  name: string;
  subcategories: string[];
  recommendedModules: ModuleKey[];
  addonTitle: string;
  addonRecordTypes: string[];
  addonFields: string[];
}

export const INDUSTRIES: IndustryDefinition[] = [
  {
    id: 'gym',
    name: 'Fitness & Gyms',
    subcategories: ['Health Club', 'CrossFit Box', 'Yoga & Pilates Studio', 'Personal Training'],
    recommendedModules: ['crm', 'leads', 'appointments', 'calendar', 'invoices', 'payments', 'employees', 'attendance', 'marketing', 'automations', 'ai_assistant', 'reports', 'industry_addon'],
    addonTitle: 'Memberships & Training',
    addonRecordTypes: ['Membership', 'Trainer', 'Workout Schedule'],
    addonFields: ['tier', 'monthlyFee', 'coach'],
  },
  {
    id: 'restaurant',
    name: 'Restaurants & Cafes',
    subcategories: ['Fine Dining', 'Fast Casual', 'Coffee Roastery', 'Catering'],
    recommendedModules: ['sales', 'inventory', 'appointments', 'employees', 'attendance', 'branches', 'invoices', 'payments', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Menus & Floor Tables',
    addonRecordTypes: ['Menu Item', 'Table', 'Table Order'],
    addonFields: ['category', 'price', 'capacity'],
  },
  {
    id: 'hotel',
    name: 'Hotels & Hospitality',
    subcategories: ['Boutique Hotel', 'Resort', 'Serviced Apartments', 'Hostel'],
    recommendedModules: ['crm', 'appointments', 'calendar', 'invoices', 'payments', 'employees', 'attendance', 'branches', 'communications', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Rooms & Reservations',
    addonRecordTypes: ['Room', 'Reservation', 'Housekeeping'],
    addonFields: ['roomNumber', 'nightlyRate', 'guests'],
  },
  {
    id: 'education',
    name: 'Education & Academies',
    subcategories: ['Coaching Institute', 'Vocational School', 'Music & Arts Academy', 'K-12 Tutoring'],
    recommendedModules: ['crm', 'leads', 'calendar', 'invoices', 'payments', 'employees', 'attendance', 'tasks', 'communications', 'reports', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Students & Examinations',
    addonRecordTypes: ['Student', 'Class Session', 'Examination'],
    addonFields: ['cohort', 'score', 'instructor'],
  },
  {
    id: 'real_estate',
    name: 'Real Estate & Property',
    subcategories: ['Residential Brokerage', 'Commercial Leasing', 'Property Management'],
    recommendedModules: ['crm', 'leads', 'appointments', 'calendar', 'invoices', 'tasks', 'marketing', 'communications', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Property Listings & Enquiries',
    addonRecordTypes: ['Property Listing', 'Client Enquiry', 'Viewing'],
    addonFields: ['location', 'askingPrice', 'areaSqFt'],
  },
  {
    id: 'automotive',
    name: 'Automotive & Workshops',
    subcategories: ['Service & Repair', 'Detailing Studio', 'Dealership', 'Fleet Maintenance'],
    recommendedModules: ['crm', 'appointments', 'calendar', 'inventory', 'sales', 'invoices', 'payments', 'employees', 'tasks', 'branches', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Vehicles & Service History',
    addonRecordTypes: ['Vehicle Record', 'Service Job', 'Inspection'],
    addonFields: ['plateOrVin', 'mileage', 'technician'],
  },
  {
    id: 'healthcare',
    name: 'Healthcare & Clinics',
    subcategories: ['Dental Clinic', 'Physiotherapy', 'General Practice', 'Diagnostics Lab'],
    recommendedModules: ['crm', 'appointments', 'calendar', 'invoices', 'payments', 'inventory', 'employees', 'attendance', 'communications', 'reports', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Patient Visits & Care Records',
    addonRecordTypes: ['Patient Visit', 'Care Plan', 'Lab Order'],
    addonFields: ['clinician', 'visitCode', 'followUp'],
  },
  {
    id: 'manufacturing',
    name: 'Manufacturing & Fabrication',
    subcategories: ['Precision Machining', 'Food Processing', 'Apparel', 'Electronics Assembly'],
    recommendedModules: ['crm', 'sales', 'inventory', 'invoices', 'payments', 'employees', 'attendance', 'tasks', 'branches', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Production Orders & Materials',
    addonRecordTypes: ['Production Order', 'Raw Material', 'Quality Check'],
    addonFields: ['batchCode', 'targetUnits', 'supervisor'],
  },
  {
    id: 'logistics',
    name: 'Logistics & Courier',
    subcategories: ['Last-Mile Delivery', 'Freight Forwarding', '3PL Warehousing'],
    recommendedModules: ['crm', 'sales', 'inventory', 'invoices', 'payments', 'employees', 'tasks', 'branches', 'communications', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Shipments & Fleet Tracking',
    addonRecordTypes: ['Shipment', 'Route Manifest', 'Carrier'],
    addonFields: ['trackingCode', 'destination', 'weightKg'],
  },
  {
    id: 'freelance',
    name: 'Agencies & Freelancers',
    subcategories: ['Design & Software Studio', 'Consulting Practice', 'Legal / Accounting'],
    recommendedModules: ['crm', 'leads', 'appointments', 'calendar', 'invoices', 'payments', 'tasks', 'communications', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Client Proposals & Retainers',
    addonRecordTypes: ['Proposal', 'Retainer Contract', 'Deliverable'],
    addonFields: ['clientName', 'contractValue', 'milestone'],
  },
  {
    id: 'retail',
    name: 'Retail & E-Commerce',
    subcategories: ['Specialty Store', 'Wholesale', 'Omnichannel Boutique'],
    recommendedModules: ['crm', 'leads', 'sales', 'inventory', 'invoices', 'payments', 'employees', 'branches', 'marketing', 'reports', 'automations', 'ai_assistant'],
    addonTitle: 'Storefront & Merchandising',
    addonRecordTypes: ['Supplier Order', 'Store Display', 'Return Claim'],
    addonFields: ['supplier', 'units', 'reference'],
  },
  {
    id: 'custom',
    name: 'Custom Industry',
    subcategories: ['General Services', 'Non-Profit', 'Custom Operations'],
    recommendedModules: ['crm', 'leads', 'appointments', 'calendar', 'sales', 'invoices', 'payments', 'inventory', 'employees', 'tasks', 'communications', 'reports', 'automations', 'ai_assistant', 'industry_addon'],
    addonTitle: 'Custom Operational Records',
    addonRecordTypes: ['Service Record', 'Asset', 'Request'],
    addonFields: ['category', 'value', 'owner'],
  },
];

export type SubscriptionPlanId = 'free' | 'starter' | 'growth' | 'business';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  annualPrice: number;
  limits: {
    branches: number;
    teamMembers: number;
    aiCallsPerMonth: number;
    automations: number;
  };
  highlights: string[];
}

export const PLAN_RANK: Record<SubscriptionPlanId, number> = {
  free: 0,
  starter: 1,
  growth: 2,
  business: 3,
};

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For solo founders exploring operations',
    monthlyPrice: 0,
    annualPrice: 0,
    limits: { branches: 1, teamMembers: 3, aiCallsPerMonth: 25, automations: 2 },
    highlights: ['1 branch location', 'Up to 3 team members', '25 AI assistant requests/mo', 'Core CRM, Invoicing & Tasks'],
  },
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For early-stage teams',
    monthlyPrice: 29,
    annualPrice: 24,
    limits: { branches: 3, teamMembers: 15, aiCallsPerMonth: 250, automations: 10 },
    highlights: ['Up to 3 branches', 'Up to 15 team members', '250 AI assistant requests/mo', '10 active automation rules'],
  },
  {
    id: 'growth',
    name: 'Growth',
    audience: 'For scaling operations',
    monthlyPrice: 79,
    annualPrice: 65,
    limits: { branches: 10, teamMembers: 50, aiCallsPerMonth: 1500, automations: 50 },
    highlights: ['Up to 10 branches', 'Up to 50 team members', '1,500 AI assistant requests/mo', 'Marketing & Customer Portal'],
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For multi-location enterprises',
    monthlyPrice: 199,
    annualPrice: 165,
    limits: { branches: 999, teamMembers: 500, aiCallsPerMonth: 10000, automations: 500 },
    highlights: ['Unlimited branches', 'Up to 500 team members', '10,000 AI requests/mo', 'Full audit exports & priority SLA'],
  },
];

export interface PlanComparisonRow {
  feature: string;
  category: 'Limits & Team' | 'Modules & AI' | 'Governance & Support';
  values: Record<SubscriptionPlanId, string>;
}

export const PLAN_COMPARISON_ROWS: PlanComparisonRow[] = [
  { feature: 'Branch Locations', category: 'Limits & Team', values: { free: '1 branch', starter: 'Up to 3', growth: 'Up to 10', business: 'Unlimited' } },
  { feature: 'Team Members & RBAC', category: 'Limits & Team', values: { free: 'Up to 3', starter: 'Up to 15', growth: 'Up to 50', business: 'Up to 500' } },
  { feature: 'Multi-Branch Reports', category: 'Limits & Team', values: { free: 'Basic', starter: 'Included', growth: 'Advanced', business: 'Custom + Export' } },
  { feature: 'AI Business Assistant', category: 'Modules & AI', values: { free: '25 calls / mo', starter: '250 calls / mo', growth: '1,500 calls / mo', business: '10,000 calls / mo' } },
  { feature: 'Automation Engine Rules', category: 'Modules & AI', values: { free: '2 rules', starter: '10 rules', growth: '50 rules', business: '500 rules' } },
  { feature: 'Attendance & Marketing', category: 'Modules & AI', values: { free: '—', starter: 'Included', growth: 'Included', business: 'Included' } },
  { feature: 'Customer Self-Service Portal', category: 'Modules & AI', values: { free: 'Demo Access', starter: 'Included', growth: 'Full Billing & Requests', business: 'White-Label Ready' } },
  { feature: 'Workspace Audit Trail & Backups', category: 'Governance & Support', values: { free: '7-day log', starter: '90-day log', growth: '365-day log', business: 'Unlimited + Priority SLA' } },
];

export const DEMO_PAYMENT_PRESETS: Array<{
  method: 'UPI' | 'Card' | 'Net Banking';
  label: string;
  description: string;
  presets: string[];
}> = [
  {
    method: 'UPI',
    label: 'Simulated UPI',
    description: 'Instant simulated UPI handle — no real bank link or PIN required',
    presets: ['demo.instant@sandboxupi', 'bizflow.test@okdemo'],
  },
  {
    method: 'Card',
    label: 'Simulated Card',
    description: 'Pre-configured sandbox test card — never enter real card numbers',
    presets: ['DEMO VISA •••• 4242', 'DEMO MASTERCARD •••• 5555'],
  },
  {
    method: 'Net Banking',
    label: 'Simulated Net Banking',
    description: 'Virtual sandbox bank redirect — no real banking credentials collected',
    presets: ['Demo National Bank (Sandbox)', 'Sandbox Commerce Bank'],
  },
];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'SGD', 'AUD', 'CAD', 'AED'];
export const TIMEZONES = [
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Australia/Sydney',
];

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  owner: ['view_all', 'manage_billing', 'manage_modules', 'manage_team', 'manage_records', 'delete_business', 'export_data', 'view_financials'],
  admin: ['view_all', 'manage_modules', 'manage_team', 'manage_records', 'export_data', 'view_financials'],
  manager: ['view_operations', 'manage_records', 'manage_attendance', 'export_data', 'view_financials'],
  staff: ['view_assigned', 'create_records', 'clock_attendance'],
};

export const DEFAULT_DASHBOARD_WIDGETS = [
  { id: 'revenue_summary', title: 'Revenue & Collections', enabled: true, order: 0 },
  { id: 'pipeline_customers', title: 'Customers & Lead Funnel', enabled: true, order: 1 },
  { id: 'upcoming_appointments', title: 'Upcoming Appointments', enabled: true, order: 2 },
  { id: 'pending_invoices', title: 'Pending & Overdue Invoices', enabled: true, order: 3 },
  { id: 'tasks_team', title: 'Team Tasks & Attendance', enabled: true, order: 4 },
  { id: 'inventory_alerts', title: 'Low-Stock & Alerts', enabled: true, order: 5 },
];

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toFixed(2)}`;
  }
}
