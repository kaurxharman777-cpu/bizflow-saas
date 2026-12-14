import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  attendanceRecords,
  auditLogs,
  automationRuns,
  automations,
  billingHistory,
  branches,
  businessMemberships,
  businesses,
  campaigns,
  communications,
  customers,
  industryRecords,
  inventoryItems,
  invoices,
  leads,
  notifications,
  payments,
  platformAnnouncements,
  projects,
  salesOrders,
  supportTickets,
  tasks,
  users,
} from '../db/schema.ts';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  INDUSTRIES,
  SUBSCRIPTION_PLANS,
  type UserRole,
} from '../shared/catalog.ts';

const PLATFORM_OWNER_EMAILS = new Set(['kaurxharman777@gmail.com']);

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  emailVerified?: boolean;
}) {
  try {
    const isOwnerEmail = PLATFORM_OWNER_EMAILS.has(params.email.toLowerCase());
    const result = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: params.fullName || params.email.split('@')[0] || 'User',
        avatarUrl: params.avatarUrl || '',
        emailVerified: Boolean(params.emailVerified),
        isPlatformOwner: isOwnerEmail,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          emailVerified: Boolean(params.emailVerified),
          ...(params.fullName ? { fullName: params.fullName } : {}),
        },
      })
      .returning();

    const user = result[0];

    // Auto-link any pending team invitations matching this email
    await db
      .update(businessMemberships)
      .set({ userId: user.id, inviteStatus: 'active' })
      .where(eq(businessMemberships.email, params.email));

    // Seed initial platform announcement if none exist
    const existingAnn = await db.select({ id: platformAnnouncements.id }).from(platformAnnouncements);
    if (existingAnn.length === 0) {
      await db.insert(platformAnnouncements).values({
        title: 'BizFlow Universal Workspace Ready',
        message: 'Multi-tenant workspaces, AI assistant proposals, and Trigger-Condition-Action automations are live.',
        severity: 'info',
        isActive: true,
        createdBy: 'platform@bizflow.app',
      });
    }

    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database user sync failed.', { cause: error });
  }
}

export async function getUserBusinessMembership(userId: number, email: string, businessId: number) {
  const rows = await db
    .select()
    .from(businessMemberships)
    .where(
      and(
        eq(businessMemberships.businessId, businessId),
        eq(businessMemberships.userId, userId),
      ),
    );
  if (rows.length > 0) return rows[0];

  const byEmail = await db
    .select()
    .from(businessMemberships)
    .where(
      and(
        eq(businessMemberships.businessId, businessId),
        eq(businessMemberships.email, email),
      ),
    );
  if (byEmail.length > 0) return byEmail[0];

  return null;
}

const ROLE_WEIGHT: Record<UserRole, number> = {
  staff: 1,
  manager: 2,
  admin: 3,
  owner: 4,
};

export function hasMinRole(actual: string, minimum: UserRole): boolean {
  const actualWeight = ROLE_WEIGHT[(actual as UserRole) || 'staff'] || 1;
  return actualWeight >= ROLE_WEIGHT[minimum];
}

export async function writeAuditLog(params: {
  businessId?: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType?: string;
  targetId?: string;
  justification?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      businessId: params.businessId ?? null,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType ?? '',
      targetId: params.targetId ?? '',
      justification: params.justification ?? '',
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export async function createBusinessWithDefaults(params: {
  ownerId: number;
  ownerEmail: string;
  ownerName: string;
  name: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: string;
  industry: string;
  subcategory?: string;
  customIndustryName?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  size?: string;
  employeeCount?: number;
  activeModules?: string[];
  branchesList?: Array<{ name: string; code: string; address: string; phone: string }>;
  plan?: 'free' | 'starter' | 'growth' | 'business';
}) {
  const industryDef = INDUSTRIES.find((i) => i.id === params.industry) || INDUSTRIES[INDUSTRIES.length - 1];
  const modulesToEnable =
    params.activeModules && params.activeModules.length > 0
      ? params.activeModules
      : industryDef.recommendedModules;

  const selectedPlan = SUBSCRIPTION_PLANS.find((p) => p.id === (params.plan || 'starter')) || SUBSCRIPTION_PLANS[1];
  const slug =
    params.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Math.floor(100 + Math.random() * 900);
  const portalCode =
    params.name
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() + Math.floor(1000 + Math.random() * 9000);

  const [biz] = await db
    .insert(businesses)
    .values({
      ownerId: params.ownerId,
      name: params.name,
      slug,
      email: params.email || params.ownerEmail,
      phone: params.phone || '',
      website: params.website || '',
      address: params.address || '',
      industry: params.industry,
      subcategory: params.subcategory || '',
      customIndustryName: params.customIndustryName || '',
      country: params.country || 'United States',
      currency: params.currency || 'USD',
      timezone: params.timezone || 'America/New_York',
      size: params.size || '1-10',
      employeeCount: params.employeeCount || 1,
      activeModules: modulesToEnable,
      dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS,
      plan: selectedPlan.id,
      billingCycle: 'monthly',
      subscriptionStatus: 'active',
      trialEndsAt: new Date(Date.now() + 14 * 86400000),
      subscriptionExpiresAt: new Date(Date.now() + 30 * 86400000),
      autoRenew: true,
      billingMode: 'demo',
      aiCallsUsed: 0,
      aiCallsLimit: selectedPlan.limits.aiCallsPerMonth,
      portalCode,
      status: 'active',
    })
    .returning();

  const branchInputs =
    params.branchesList && params.branchesList.length > 0
      ? params.branchesList
      : [{ name: 'Main Headquarters', code: 'HQ', address: params.address || '100 Commerce Ave', phone: params.phone || '' }];

  const createdBranches = [];
  for (let i = 0; i < branchInputs.length; i++) {
    const b = branchInputs[i];
    const [branch] = await db
      .insert(branches)
      .values({
        businessId: biz.id,
        name: b.name,
        code: b.code || `BR-${i + 1}`,
        address: b.address || '',
        phone: b.phone || '',
        managerName: params.ownerName,
        isPrimary: i === 0,
      })
      .returning();
    createdBranches.push(branch);
  }

  await db.insert(businessMemberships).values({
    businessId: biz.id,
    userId: params.ownerId,
    email: params.ownerEmail,
    fullName: params.ownerName,
    role: 'owner',
    department: 'Executive',
    designation: 'Founder & Owner',
    branchId: createdBranches[0]?.id ?? null,
    joiningDate: new Date().toISOString().slice(0, 10),
    inviteStatus: 'active',
    permissions: ['view_all', 'manage_billing', 'manage_modules', 'manage_team', 'manage_records'],
  });

  const demoRand = Math.floor(1000 + Math.random() * 9000);
  await db.insert(billingHistory).values({
    businessId: biz.id,
    plan: selectedPlan.id,
    billingCycle: 'monthly',
    amount: selectedPlan.monthlyPrice,
    status: 'Paid',
    isDemo: true,
    paymentMethod: selectedPlan.monthlyPrice > 0 ? 'Card' : 'None',
    transactionRef: `DEMO-TXN-${biz.id}${demoRand}`,
    invoiceNumber: `DEMO-INV-${biz.id}${demoRand}`,
    actionType: 'activation',
    failureReason: '',
    description: `[DEMO] Workspace activated on ${selectedPlan.name} plan (Demo Mode)`,
  });

  await db.insert(notifications).values({
    businessId: biz.id,
    title: 'Workspace Configured',
    message: `${biz.name} is ready with ${modulesToEnable.length} active modules and Customer Portal code ${portalCode}.`,
    category: 'System',
  });

  return { business: biz, branches: createdBranches };
}

export async function seedDemoWorkspacesForUser(user: {
  id: number;
  email: string;
  fullName: string;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  // Business 1: Apex Athletics & Wellness (Gym / Fitness)
  const { business: gymBiz, branches: gymBranches } = await createBusinessWithDefaults({
    ownerId: user.id,
    ownerEmail: user.email,
    ownerName: user.fullName || 'Workspace Owner',
    name: 'Apex Athletics & Wellness',
    email: 'concierge@apexathletics.example',
    phone: '+1 (415) 555-0192',
    website: 'https://apexathletics.example',
    address: '420 Howard St, San Francisco, CA',
    industry: 'gym',
    subcategory: 'Health Club',
    country: 'United States',
    currency: 'USD',
    timezone: 'America/Los_Angeles',
    size: '11-50',
    employeeCount: 14,
    plan: 'growth',
    branchesList: [
      { name: 'SoMa Flagship Club', code: 'SOMA', address: '420 Howard St, SF', phone: '+1 (415) 555-0192' },
      { name: 'Marina Recovery Studio', code: 'MAR', address: '2110 Chestnut St, SF', phone: '+1 (415) 555-0148' },
    ],
  });

  const gymBranch1 = gymBranches[0].id;
  const gymBranch2 = gymBranches[1].id;

  await db.insert(businessMemberships).values([
    {
      businessId: gymBiz.id,
      email: 'elena.vance@apexathletics.example',
      fullName: 'Elena Vance',
      role: 'admin',
      department: 'Operations',
      designation: 'Club Director',
      branchId: gymBranch1,
      joiningDate: '2025-03-10',
      inviteStatus: 'active',
    },
    {
      businessId: gymBiz.id,
      email: 'marcus.chen@apexathletics.example',
      fullName: 'Marcus Chen',
      role: 'manager',
      department: 'Coaching',
      designation: 'Head Strength Coach',
      branchId: gymBranch1,
      joiningDate: '2025-06-01',
      inviteStatus: 'active',
    },
    {
      businessId: gymBiz.id,
      email: 'priya.nair@apexathletics.example',
      fullName: 'Priya Nair',
      role: 'staff',
      department: 'Front Desk',
      designation: 'Member Experience Lead',
      branchId: gymBranch2,
      joiningDate: '2026-01-15',
      inviteStatus: 'active',
    },
  ]);

  const gymCustomers = await db
    .insert(customers)
    .values([
      {
        businessId: gymBiz.id,
        branchId: gymBranch1,
        name: 'Jordan Mercer',
        email: 'jordan@mercerlabs.example',
        phone: '+1 (415) 555-0811',
        company: 'Mercer Labs',
        segment: 'VIP',
        notes: 'All-access annual member; prefers 7am strength assessments.',
        followUpDate: tomorrow,
        portalPin: '1234',
        totalSpent: 2450,
      },
      {
        businessId: gymBiz.id,
        branchId: gymBranch1,
        name: 'claire.dubois@atelier.example',
        email: 'claire.dubois@atelier.example',
        phone: '+1 (415) 555-0822',
        company: 'Atelier Nine',
        segment: 'Regular',
        notes: 'Interested in recovery sauna add-on.',
        followUpDate: nextWeek,
        portalPin: '1234',
        totalSpent: 980,
      },
      {
        businessId: gymBiz.id,
        branchId: gymBranch2,
        name: 'Devon Brooks',
        email: 'devon.brooks@northstar.example',
        phone: '+1 (415) 555-0833',
        company: 'Northstar Capital',
        segment: 'At-Risk',
        notes: 'Missed last 3 scheduled mobility sessions.',
        followUpDate: today,
        portalPin: '1234',
        totalSpent: 640,
      },
    ])
    .returning();

  // Fix customer 2 name cleanly
  await db
    .update(customers)
    .set({ name: 'Claire Dubois' })
    .where(eq(customers.id, gymCustomers[1].id));

  await db.insert(leads).values([
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      name: 'Hannah Lindqvist',
      email: 'hannah@pacificbio.example',
      phone: '+1 (415) 555-0911',
      company: 'Pacific Bio',
      source: 'Referral',
      status: 'Qualified',
      priority: 'High',
      estimatedValue: 3600,
      followUpDate: tomorrow,
      assignedTo: 'Elena Vance',
      notes: 'Corporate wellness inquiry for 12 employees.',
    },
    {
      businessId: gymBiz.id,
      branchId: gymBranch2,
      name: 'Liam OConnor',
      email: 'liam@studiowest.example',
      phone: '+1 (415) 555-0922',
      company: 'Studio West',
      source: 'Website',
      status: 'Proposal',
      priority: 'Medium',
      estimatedValue: 1800,
      followUpDate: nextWeek,
      assignedTo: 'Marcus Chen',
      notes: 'Requested 6-month executive coaching quote.',
    },
  ]);

  await db.insert(appointments).values([
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      customerId: gymCustomers[0].id,
      customerName: 'Jordan Mercer',
      title: 'VO2 Max & Strength Baseline',
      date: today,
      timeSlot: '09:30',
      durationMins: 60,
      staffName: 'Marcus Chen',
      status: 'Confirmed',
      notes: 'Bring hydration protocol sheet.',
    },
    {
      businessId: gymBiz.id,
      branchId: gymBranch2,
      customerId: gymCustomers[1].id,
      customerName: 'Claire Dubois',
      title: 'Pilates & Mobility Session',
      date: tomorrow,
      timeSlot: '14:00',
      durationMins: 45,
      staffName: 'Priya Nair',
      status: 'Scheduled',
      notes: 'Studio B reserved.',
    },
  ]);

  await db.insert(inventoryItems).values([
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      sku: 'APX-PRO-01',
      name: 'Grass-Fed Whey Isolate (2lb)',
      category: 'Nutrition',
      itemType: 'Product',
      unitPrice: 68,
      stockQty: 4,
      reorderLevel: 8,
      status: 'Low Stock',
    },
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      sku: 'APX-PT-60',
      name: '1-on-1 Performance Coaching Session',
      category: 'Training',
      itemType: 'Service',
      unitPrice: 145,
      stockQty: 99,
      reorderLevel: 5,
      status: 'In Stock',
    },
    {
      businessId: gymBiz.id,
      branchId: gymBranch2,
      sku: 'APX-MAT-03',
      name: 'Cork Alignment Studio Mat',
      category: 'Gear',
      itemType: 'Product',
      unitPrice: 95,
      stockQty: 18,
      reorderLevel: 5,
      status: 'In Stock',
    },
  ]);

  await db.insert(salesOrders).values([
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      customerId: gymCustomers[0].id,
      customerName: 'Jordan Mercer',
      orderNumber: 'SO-2041',
      items: [
        { name: 'Annual Elite Membership', qty: 1, price: 2200 },
        { name: 'Grass-Fed Whey Isolate (2lb)', qty: 2, price: 68 },
      ],
      subtotal: 2336,
      discount: 100,
      tax: 190.06,
      total: 2426.06,
      status: 'Completed',
      orderDate: yesterday,
    },
    {
      businessId: gymBiz.id,
      branchId: gymBranch2,
      customerId: gymCustomers[1].id,
      customerName: 'Claire Dubois',
      orderNumber: 'SO-2042',
      items: [{ name: '1-on-1 Performance Coaching Session', qty: 4, price: 145 }],
      subtotal: 580,
      discount: 0,
      tax: 49.3,
      total: 629.3,
      status: 'Completed',
      orderDate: today,
    },
  ]);

  const gymInvoices = await db
    .insert(invoices)
    .values([
      {
        businessId: gymBiz.id,
        branchId: gymBranch1,
        customerId: gymCustomers[0].id,
        customerName: 'Jordan Mercer',
        customerEmail: 'jordan@mercerlabs.example',
        invoiceNumber: 'INV-1001',
        items: [{ description: 'Annual Elite Membership Renewal', qty: 1, unitPrice: 2200 }],
        subtotal: 2200,
        tax: 176,
        discount: 0,
        total: 2376,
        dueDate: yesterday,
        status: 'Paid',
        notes: 'Paid via corporate card.',
      },
      {
        businessId: gymBiz.id,
        branchId: gymBranch2,
        customerId: gymCustomers[2].id,
        customerName: 'Devon Brooks',
        customerEmail: 'devon.brooks@northstar.example',
        invoiceNumber: 'INV-1002',
        items: [{ description: 'Recovery & Mobility 8-Pack', qty: 1, unitPrice: 640 }],
        subtotal: 640,
        tax: 51.2,
        discount: 0,
        total: 691.2,
        dueDate: yesterday,
        status: 'Overdue',
        notes: 'Automated reminder pending.',
      },
    ])
    .returning();

  await db.insert(payments).values([
    {
      businessId: gymBiz.id,
      invoiceId: gymInvoices[0].id,
      invoiceNumber: 'INV-1001',
      customerId: gymCustomers[0].id,
      customerName: 'Jordan Mercer',
      amount: 2376,
      method: 'Card',
      status: 'Completed',
      reference: 'DEMO-TXN-88412',
      isDemo: true,
      failureReason: '',
      paidAt: yesterday,
    },
    {
      businessId: gymBiz.id,
      invoiceId: gymInvoices[1].id,
      invoiceNumber: 'INV-1002',
      customerId: gymCustomers[2].id,
      customerName: 'Devon Brooks',
      amount: 691.2,
      method: 'UPI',
      status: 'Failed',
      reference: 'DEMO-TXN-88499',
      isDemo: true,
      failureReason: 'Simulated UPI timeout in Demo Mode',
      paidAt: today,
    },
  ]);

  await db.insert(attendanceRecords).values([
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      employeeName: 'Elena Vance',
      employeeEmail: 'elena.vance@apexathletics.example',
      date: today,
      checkIn: '08:02',
      checkOut: '',
      recordType: 'Present',
      status: 'Approved',
    },
    {
      businessId: gymBiz.id,
      branchId: gymBranch1,
      employeeName: 'Marcus Chen',
      employeeEmail: 'marcus.chen@apexathletics.example',
      date: today,
      checkIn: '06:45',
      checkOut: '15:10',
      recordType: 'Present',
      status: 'Approved',
    },
  ]);

  const [gymProj] = await db
    .insert(projects)
    .values({
      businessId: gymBiz.id,
      name: 'Q1 Recovery Lounge Launch',
      description: 'Roll out infrared sauna & cold plunge bookings at Marina Studio.',
      status: 'Active',
      dueDate: nextWeek,
    })
    .returning();

  await db.insert(tasks).values([
    {
      businessId: gymBiz.id,
      projectId: gymProj.id,
      branchId: gymBranch1,
      title: 'Restock Grass-Fed Whey Isolate (SoMa)',
      description: 'Stock dropped below reorder threshold of 8 units.',
      priority: 'Urgent',
      status: 'Todo',
      dueDate: today,
      assignedTo: 'Elena Vance',
    },
    {
      businessId: gymBiz.id,
      projectId: gymProj.id,
      branchId: gymBranch2,
      title: 'Finalize Marina Studio trainer schedule',
      description: 'Publish morning pilates & mobility slots.',
      priority: 'High',
      status: 'In Progress',
      dueDate: tomorrow,
      assignedTo: 'Priya Nair',
    },
  ]);

  await db.insert(campaigns).values({
    businessId: gymBiz.id,
    name: 'Spring Executive Conditioning Offer',
    channel: 'Email',
    targetSegment: 'VIP',
    subject: 'Private Recovery Suite Access for VIP Members',
    message: 'Reserve complimentary contrast therapy sessions this month via your BizFlow Customer Portal.',
    status: 'Active',
    sentCount: 140,
    openCount: 98,
    conversionCount: 22,
  });

  await db.insert(communications).values({
    businessId: gymBiz.id,
    customerId: gymCustomers[0].id,
    customerName: 'Jordan Mercer',
    channel: 'Email',
    direction: 'Outbound',
    subject: 'Welcome to Apex Elite Performance',
    body: 'Your baseline assessment with Marcus Chen is confirmed for 09:30.',
    createdBy: 'Elena Vance',
  });

  const [gymAuto] = await db
    .insert(automations)
    .values([
      {
        businessId: gymBiz.id,
        name: 'High-Priority Lead Follow-Up',
        description: 'When a High priority lead arrives, create an urgent outreach task and notify operations.',
        triggerType: 'lead.created',
        conditionField: 'priority',
        conditionOp: 'equals',
        conditionValue: 'High',
        actions: [
          { type: 'create_task', params: { title: 'Call new high-priority lead within 2 hours', priority: 'Urgent', assignedTo: 'Elena Vance' } },
          { type: 'send_notification', params: { title: 'High-Priority Lead Captured', message: 'Automated outreach task assigned.' } },
        ],
        isActive: true,
        runCount: 3,
      },
      {
        businessId: gymBiz.id,
        name: 'Low Stock Restock Alert',
        description: 'Notify team and create procurement task when inventory drops below reorder level.',
        triggerType: 'inventory.low_stock',
        conditionField: '',
        conditionOp: 'equals',
        conditionValue: '',
        actions: [
          { type: 'send_notification', params: { title: 'Low Inventory Threshold Reached', message: 'Reorder item immediately to prevent stockout.' } },
        ],
        isActive: true,
        runCount: 1,
      },
    ])
    .returning();

  await db.insert(automationRuns).values({
    businessId: gymBiz.id,
    automationId: gymAuto.id,
    automationName: gymAuto.name,
    triggerEvent: 'lead.created',
    dedupeKey: `seed-${gymAuto.id}`,
    status: 'success',
    resultSummary: 'Created task "Call new high-priority lead within 2 hours"; Sent notification',
  });

  await db.insert(industryRecords).values([
    {
      businessId: gymBiz.id,
      industryType: 'gym',
      recordType: 'Membership',
      title: 'Elite Annual All-Access',
      subtitle: 'Jordan Mercer · Auto-renews Nov 2027',
      status: 'Active',
      metadata: { tier: 'Elite', monthlyFee: 220, coach: 'Marcus Chen' },
    },
    {
      businessId: gymBiz.id,
      industryType: 'gym',
      recordType: 'Trainer',
      title: 'Marcus Chen — CSCS',
      subtitle: 'Strength & Metabolic Conditioning',
      status: 'Available',
      metadata: { tier: 'Master Coach', monthlyFee: 145, coach: 'SoMa Flagship' },
    },
  ]);

  await db.insert(supportTickets).values({
    businessId: gymBiz.id,
    businessName: gymBiz.name,
    requesterEmail: user.email,
    subject: 'Custom branded domain for Customer Portal',
    message: 'Requesting CNAME setup guidance for portal.apexathletics.example.',
    priority: 'Low',
    status: 'Open',
  });

  // Business 2: Vanguard Precision Motors (Automotive — demonstrates strict multi-tenant isolation & expiry reminder)
  const { business: autoBiz, branches: autoBranches } = await createBusinessWithDefaults({
    ownerId: user.id,
    ownerEmail: user.email,
    ownerName: user.fullName || 'Workspace Owner',
    name: 'Vanguard Precision Motors',
    email: 'service@vanguardmotors.example',
    phone: '+1 (310) 555-0411',
    address: '880 Olympic Blvd, Los Angeles, CA',
    industry: 'automotive',
    subcategory: 'Service & Repair',
    country: 'United States',
    currency: 'USD',
    timezone: 'America/Los_Angeles',
    size: '11-50',
    employeeCount: 9,
    plan: 'starter',
    branchesList: [
      { name: 'Westside Service Bay', code: 'LAX-1', address: '880 Olympic Blvd, LA', phone: '+1 (310) 555-0411' },
    ],
  });

  // Set Business 2 demo subscription to expire in 2 days so expiry reminders are immediately visible
  await db
    .update(businesses)
    .set({
      subscriptionExpiresAt: new Date(Date.now() + 2 * 86400000),
      autoRenew: false,
    })
    .where(eq(businesses.id, autoBiz.id));

  await db.insert(notifications).values({
    businessId: autoBiz.id,
    title: 'DEMO Subscription Expiring Soon',
    message: 'Your Starter DEMO plan expires in 2 days. Renew in Demo Checkout to avoid interruption.',
    category: 'Billing',
  });

  const autoCust = await db
    .insert(customers)
    .values({
      businessId: autoBiz.id,
      branchId: autoBranches[0].id,
      name: 'Arthur Pendelton',
      email: 'arthur@pendelton.example',
      phone: '+1 (310) 555-0744',
      company: 'Pendelton Architecture',
      segment: 'VIP',
      notes: 'Owns 2024 Porsche Taycan & 2022 Defender 110.',
      portalPin: '1234',
      totalSpent: 4820,
    })
    .returning();

  await db.insert(appointments).values({
    businessId: autoBiz.id,
    branchId: autoBranches[0].id,
    customerId: autoCust[0].id,
    customerName: 'Arthur Pendelton',
    title: '30,000-Mile Brake & Diagnostics Service',
    date: today,
    timeSlot: '11:00',
    durationMins: 90,
    staffName: 'Master Tech Diaz',
    status: 'Confirmed',
  });

  await db.insert(invoices).values({
    businessId: autoBiz.id,
    branchId: autoBranches[0].id,
    customerId: autoCust[0].id,
    customerName: 'Arthur Pendelton',
    customerEmail: 'arthur@pendelton.example',
    invoiceNumber: 'VPM-401',
    items: [
      { description: 'Ceramic Brake Pad Replacement (Front & Rear)', qty: 1, unitPrice: 1280 },
      { description: 'Alignment & Sensor Calibration', qty: 1, unitPrice: 340 },
    ],
    subtotal: 1620,
    tax: 145.8,
    discount: 0,
    total: 1765.8,
    dueDate: nextWeek,
    status: 'Unpaid',
  });

  await db.insert(inventoryItems).values({
    businessId: autoBiz.id,
    branchId: autoBranches[0].id,
    sku: 'VPM-OIL-0W40',
    name: 'Synthetic Motor Oil 0W-40 (Case)',
    category: 'Fluids',
    itemType: 'Product',
    unitPrice: 112,
    stockQty: 14,
    reorderLevel: 6,
    status: 'In Stock',
  });

  await db.insert(industryRecords).values({
    businessId: autoBiz.id,
    industryType: 'automotive',
    recordType: 'Vehicle Record',
    title: '2024 Porsche Taycan 4S',
    subtitle: 'Arthur Pendelton · Ceramic Brake Inspection Complete',
    status: 'In Service',
    metadata: { plateOrVin: '8VPM492', mileage: 18420, technician: 'Carlos Diaz' },
  });

  return [gymBiz, autoBiz];
}
