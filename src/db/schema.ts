import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  emailVerified: boolean('email_verified').notNull().default(false),
  isPlatformOwner: boolean('is_platform_owner').notNull().default(false),
  preferences: jsonb('preferences')
    .$type<{
      theme: 'light' | 'dark';
      emailNotifications: boolean;
      appointmentReminders: boolean;
      lowStockAlerts: boolean;
      marketingDigest: boolean;
    }>()
    .notNull()
    .default({
      theme: 'light',
      emailNotifications: true,
      appointmentReminders: true,
      lowStockAlerts: true,
      marketingDigest: false,
    }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businesses = pgTable('businesses', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  website: text('website').notNull().default(''),
  address: text('address').notNull().default(''),
  industry: text('industry').notNull().default('custom'),
  subcategory: text('subcategory').notNull().default(''),
  customIndustryName: text('custom_industry_name').notNull().default(''),
  country: text('country').notNull().default('United States'),
  currency: text('currency').notNull().default('USD'),
  timezone: text('timezone').notNull().default('America/New_York'),
  size: text('size').notNull().default('1-10'),
  employeeCount: integer('employee_count').notNull().default(1),
  activeModules: jsonb('active_modules').$type<string[]>().notNull().default([]),
  dashboardWidgets: jsonb('dashboard_widgets')
    .$type<Array<{ id: string; title: string; enabled: boolean; order: number }>>()
    .notNull()
    .default([]),
  plan: text('plan').notNull().default('starter'),
  billingCycle: text('billing_cycle').notNull().default('monthly'),
  subscriptionStatus: text('subscription_status').notNull().default('active'),
  trialEndsAt: timestamp('trial_ends_at'),
  subscriptionExpiresAt: timestamp('subscription_expires_at'),
  autoRenew: boolean('auto_renew').notNull().default(true),
  billingMode: text('billing_mode').notNull().default('demo'),
  aiCallsUsed: integer('ai_calls_used').notNull().default(0),
  aiCallsLimit: integer('ai_calls_limit').notNull().default(250),
  portalCode: text('portal_code').notNull(),
  status: text('status').notNull().default('active'),
  privacySettings: jsonb('privacy_settings')
    .$type<{
      dataRetentionDays: number;
      allowCustomerPortal: boolean;
      requireConsent: boolean;
    }>()
    .notNull()
    .default({
      dataRetentionDays: 365,
      allowCustomerPortal: true,
      requireConsent: true,
    }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  code: text('code').notNull().default('HQ'),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  managerName: text('manager_name').notNull().default(''),
  isPrimary: boolean('is_primary').notNull().default(false),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessMemberships = pgTable('business_memberships', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('staff'),
  department: text('department').notNull().default('Operations'),
  designation: text('designation').notNull().default('Associate'),
  branchId: integer('branch_id'),
  joiningDate: text('joining_date').notNull().default(''),
  inviteStatus: text('invite_status').notNull().default('active'),
  permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  company: text('company').notNull().default(''),
  segment: text('segment').notNull().default('Regular'),
  notes: text('notes').notNull().default(''),
  followUpDate: text('follow_up_date').notNull().default(''),
  portalPin: text('portal_pin').notNull().default('1234'),
  totalSpent: doublePrecision('total_spent').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const leads = pgTable('leads', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  name: text('name').notNull(),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  company: text('company').notNull().default(''),
  source: text('source').notNull().default('Website'),
  status: text('status').notNull().default('New'),
  priority: text('priority').notNull().default('Medium'),
  estimatedValue: doublePrecision('estimated_value').notNull().default(0),
  followUpDate: text('follow_up_date').notNull().default(''),
  assignedTo: text('assigned_to').notNull().default(''),
  notes: text('notes').notNull().default(''),
  convertedCustomerId: integer('converted_customer_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  customerId: integer('customer_id'),
  customerName: text('customer_name').notNull(),
  title: text('title').notNull(),
  date: text('date').notNull(),
  timeSlot: text('time_slot').notNull(),
  durationMins: integer('duration_mins').notNull().default(45),
  staffName: text('staff_name').notNull().default(''),
  status: text('status').notNull().default('Scheduled'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryItems = pgTable('inventory_items', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  sku: text('sku').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('General'),
  itemType: text('item_type').notNull().default('Product'),
  unitPrice: doublePrecision('unit_price').notNull().default(0),
  stockQty: integer('stock_qty').notNull().default(0),
  reorderLevel: integer('reorder_level').notNull().default(5),
  status: text('status').notNull().default('In Stock'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const salesOrders = pgTable('sales_orders', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  customerId: integer('customer_id'),
  customerName: text('customer_name').notNull(),
  orderNumber: text('order_number').notNull(),
  items: jsonb('items')
    .$type<Array<{ name: string; qty: number; price: number }>>()
    .notNull()
    .default([]),
  subtotal: doublePrecision('subtotal').notNull().default(0),
  discount: doublePrecision('discount').notNull().default(0),
  tax: doublePrecision('tax').notNull().default(0),
  total: doublePrecision('total').notNull().default(0),
  status: text('status').notNull().default('Completed'),
  orderDate: text('order_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  customerId: integer('customer_id'),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull().default(''),
  invoiceNumber: text('invoice_number').notNull(),
  items: jsonb('items')
    .$type<Array<{ description: string; qty: number; unitPrice: number }>>()
    .notNull()
    .default([]),
  subtotal: doublePrecision('subtotal').notNull().default(0),
  tax: doublePrecision('tax').notNull().default(0),
  discount: doublePrecision('discount').notNull().default(0),
  total: doublePrecision('total').notNull().default(0),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('Unpaid'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  invoiceId: integer('invoice_id'),
  invoiceNumber: text('invoice_number').notNull().default(''),
  customerId: integer('customer_id'),
  customerName: text('customer_name').notNull(),
  amount: doublePrecision('amount').notNull(),
  method: text('method').notNull().default('Card'),
  status: text('status').notNull().default('Completed'),
  reference: text('reference').notNull().default(''),
  isDemo: boolean('is_demo').notNull().default(true),
  failureReason: text('failure_reason').notNull().default(''),
  paidAt: text('paid_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: integer('branch_id'),
  employeeName: text('employee_name').notNull(),
  employeeEmail: text('employee_email').notNull().default(''),
  date: text('date').notNull(),
  checkIn: text('check_in').notNull().default(''),
  checkOut: text('check_out').notNull().default(''),
  recordType: text('record_type').notNull().default('Present'),
  leaveReason: text('leave_reason').notNull().default(''),
  status: text('status').notNull().default('Approved'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  status: text('status').notNull().default('Active'),
  dueDate: text('due_date').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: integer('project_id'),
  branchId: integer('branch_id'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  priority: text('priority').notNull().default('Medium'),
  status: text('status').notNull().default('Todo'),
  dueDate: text('due_date').notNull().default(''),
  assignedTo: text('assigned_to').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const campaigns = pgTable('campaigns', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  channel: text('channel').notNull().default('Email'),
  targetSegment: text('target_segment').notNull().default('All'),
  subject: text('subject').notNull().default(''),
  message: text('message').notNull().default(''),
  status: text('status').notNull().default('Draft'),
  sentCount: integer('sent_count').notNull().default(0),
  openCount: integer('open_count').notNull().default(0),
  conversionCount: integer('conversion_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const communications = pgTable('communications', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id'),
  customerName: text('customer_name').notNull().default(''),
  channel: text('channel').notNull().default('Email'),
  direction: text('direction').notNull().default('Outbound'),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  createdBy: text('created_by').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const automations = pgTable('automations', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  triggerType: text('trigger_type').notNull(),
  conditionField: text('condition_field').notNull().default(''),
  conditionOp: text('condition_op').notNull().default('equals'),
  conditionValue: text('condition_value').notNull().default(''),
  actions: jsonb('actions')
    .$type<Array<{ type: string; params: Record<string, string> }>>()
    .notNull()
    .default([]),
  isActive: boolean('is_active').notNull().default(true),
  runCount: integer('run_count').notNull().default(0),
  lastRunAt: timestamp('last_run_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const automationRuns = pgTable('automation_runs', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  automationId: integer('automation_id')
    .references(() => automations.id, { onDelete: 'cascade' })
    .notNull(),
  automationName: text('automation_name').notNull(),
  triggerEvent: text('trigger_event').notNull(),
  dedupeKey: text('dedupe_key').notNull().default(''),
  status: text('status').notNull().default('success'),
  resultSummary: text('result_summary').notNull(),
  executedAt: timestamp('executed_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('System'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const industryRecords = pgTable('industry_records', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  industryType: text('industry_type').notNull(),
  recordType: text('record_type').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  status: text('status').notNull().default('Active'),
  metadata: jsonb('metadata').$type<Record<string, string | number>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const billingHistory = pgTable('billing_history', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  plan: text('plan').notNull(),
  billingCycle: text('billing_cycle').notNull(),
  amount: doublePrecision('amount').notNull(),
  status: text('status').notNull().default('Paid'),
  isDemo: boolean('is_demo').notNull().default(true),
  paymentMethod: text('payment_method').notNull().default('Demo'),
  transactionRef: text('transaction_ref').notNull().default(''),
  invoiceNumber: text('invoice_number').notNull().default(''),
  actionType: text('action_type').notNull().default('change'),
  failureReason: text('failure_reason').notNull().default(''),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id'),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull().default(''),
  targetId: text('target_id').notNull().default(''),
  justification: text('justification').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformAnnouncements = pgTable('platform_announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  severity: text('severity').notNull().default('info'),
  isActive: boolean('is_active').notNull().default(true),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  businessName: text('business_name').notNull(),
  requesterEmail: text('requester_email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  priority: text('priority').notNull().default('Medium'),
  status: text('status').notNull().default('Open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
