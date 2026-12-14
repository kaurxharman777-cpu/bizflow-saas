import type { ModuleKey, UserRole } from '../shared/catalog.ts';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  emailVerified: boolean;
  isPlatformOwner: boolean;
  preferences: {
    theme: 'light' | 'dark';
    emailNotifications: boolean;
    appointmentReminders: boolean;
    lowStockAlerts: boolean;
    marketingDigest: boolean;
  };
}

export interface DashboardWidgetConfig {
  id: string;
  title: string;
  enabled: boolean;
  order: number;
}

export interface BusinessWorkspace {
  id: number;
  ownerId: number;
  name: string;
  slug: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  industry: string;
  subcategory: string;
  customIndustryName: string;
  country: string;
  currency: string;
  timezone: string;
  size: string;
  employeeCount: number;
  activeModules: ModuleKey[];
  dashboardWidgets: DashboardWidgetConfig[];
  plan: 'free' | 'starter' | 'growth' | 'business';
  billingCycle: 'monthly' | 'annual';
  subscriptionStatus: string;
  trialEndsAt: string | null;
  subscriptionExpiresAt: string | null;
  autoRenew: boolean;
  billingMode: string;
  aiCallsUsed: number;
  aiCallsLimit: number;
  portalCode: string;
  status: string;
  privacySettings: {
    dataRetentionDays: number;
    allowCustomerPortal: boolean;
    requireConsent: boolean;
  };
  userRole: UserRole;
  createdAt: string;
}

export interface BranchItem {
  id: number;
  businessId: number;
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  isPrimary: boolean;
  status: string;
}

export interface CustomerItem {
  id: number;
  businessId: number;
  branchId: number | null;
  name: string;
  email: string;
  phone: string;
  company: string;
  segment: string;
  notes: string;
  followUpDate: string;
  portalPin: string;
  totalSpent: number;
  createdAt: string;
}

export interface LeadItem {
  id: number;
  businessId: number;
  branchId: number | null;
  name: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  status: string;
  priority: string;
  estimatedValue: number;
  followUpDate: string;
  assignedTo: string;
  notes: string;
  convertedCustomerId: number | null;
  createdAt: string;
}

export interface AppointmentItem {
  id: number;
  businessId: number;
  branchId: number | null;
  customerId: number | null;
  customerName: string;
  title: string;
  date: string;
  timeSlot: string;
  durationMins: number;
  staffName: string;
  status: string;
  notes: string;
}

export interface InventoryItem {
  id: number;
  businessId: number;
  branchId: number | null;
  sku: string;
  name: string;
  category: string;
  itemType: string;
  unitPrice: number;
  stockQty: number;
  reorderLevel: number;
  status: string;
}

export interface SalesOrderItem {
  id: number;
  businessId: number;
  customerName: string;
  orderNumber: string;
  items: Array<{ name: string; qty: number; price: number }>;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  status: string;
  orderDate: string;
}

export interface InvoiceItem {
  id: number;
  businessId: number;
  customerName: string;
  customerEmail: string;
  invoiceNumber: string;
  items: Array<{ description: string; qty: number; unitPrice: number }>;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  dueDate: string;
  status: string;
  notes: string;
}

export interface PaymentItem {
  id: number;
  businessId: number;
  invoiceId: number | null;
  invoiceNumber: string;
  customerName: string;
  amount: number;
  method: string;
  status: string;
  reference: string;
  isDemo?: boolean;
  failureReason?: string;
  paidAt: string;
}

export interface BillingTransactionItem {
  id: number;
  businessId: number;
  businessName?: string;
  plan: string;
  billingCycle: string;
  amount: number;
  status: string;
  isDemo: boolean;
  paymentMethod: string;
  transactionRef: string;
  invoiceNumber: string;
  actionType: string;
  failureReason: string;
  description: string;
  createdAt: string;
}

export interface EmployeeItem {
  id: number;
  businessId: number;
  email: string;
  fullName: string;
  role: UserRole;
  department: string;
  designation: string;
  branchId: number | null;
  joiningDate: string;
  inviteStatus: string;
}

export interface AttendanceItem {
  id: number;
  businessId: number;
  employeeName: string;
  employeeEmail: string;
  date: string;
  checkIn: string;
  checkOut: string;
  recordType: string;
  leaveReason: string;
  status: string;
}

export interface ProjectItem {
  id: number;
  businessId: number;
  name: string;
  description: string;
  status: string;
  dueDate: string;
}

export interface TaskItem {
  id: number;
  businessId: number;
  projectId: number | null;
  title: string;
  description: string;
  priority: string;
  status: string;
  dueDate: string;
  assignedTo: string;
}

export interface CampaignItem {
  id: number;
  businessId: number;
  name: string;
  channel: string;
  targetSegment: string;
  subject: string;
  message: string;
  status: string;
  sentCount: number;
  openCount: number;
  conversionCount: number;
}

export interface CommunicationItem {
  id: number;
  businessId: number;
  customerName: string;
  channel: string;
  direction: string;
  subject: string;
  body: string;
  createdBy: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  businessId: number;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export interface AutomationRule {
  id: number;
  businessId: number;
  name: string;
  description: string;
  triggerType: string;
  conditionField: string;
  conditionOp: string;
  conditionValue: string;
  actions: Array<{ type: string; params: Record<string, string> }>;
  isActive: boolean;
  runCount: number;
  lastRunAt: string | null;
}

export interface AutomationRunItem {
  id: number;
  automationId: number;
  automationName: string;
  triggerEvent: string;
  status: string;
  resultSummary: string;
  executedAt: string;
}

export interface IndustryRecordItem {
  id: number;
  businessId: number;
  industryType: string;
  recordType: string;
  title: string;
  subtitle: string;
  status: string;
  metadata: Record<string, string | number>;
}
