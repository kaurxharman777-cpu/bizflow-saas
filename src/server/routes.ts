import crypto from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { and, desc, eq } from 'drizzle-orm';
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
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { SUBSCRIPTION_PLANS, type SubscriptionPlanId, type UserRole } from '../shared/catalog.ts';
import {
  generateAutomationProposalFromNL,
  generateExecutiveReportSummary,
  runBusinessAssistantChat,
} from './aiService.ts';
import { dispatchAutomationTrigger } from './automationEngine.ts';
import {
  billingGateway,
  classifySubscriptionAction,
  computeExpiryReminder,
  type SimulatedPaymentMethod,
} from './billingGateway.ts';
import {
  createBusinessWithDefaults,
  getOrCreateUser,
  getUserBusinessMembership,
  hasMinRole,
  seedDemoWorkspacesForUser,
  writeAuditLog,
} from './dbHelpers.ts';

const PORTAL_SECRET = process.env['PORTAL_SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

const rateMap = new Map<string, { count: number; resetAt: number }>();
function rateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateMap.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= 240) {
    res.status(429).json({ error: 'Too many requests. Please slow down.' });
    return;
  }
  entry.count++;
  next();
}

function signPortalToken(payload: { businessId: number; customerId: number; email: string }): string {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const data = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', PORTAL_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyPortalToken(
  token: string,
): { businessId: number; customerId: number; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', PORTAL_SECRET).update(data).digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      businessId: number;
      customerId: number;
      email: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return { businessId: parsed.businessId, customerId: parsed.customerId, email: parsed.email };
  } catch {
    return null;
  }
}

interface TenantContext {
  user: typeof users.$inferSelect;
  business: typeof businesses.$inferSelect;
  membership: typeof businessMemberships.$inferSelect;
}

async function resolveTenant(
  req: AuthRequest,
  res: Response,
  minRole: UserRole = 'staff',
): Promise<TenantContext | null> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }
  const businessId = Number(req.params['businessId']);
  if (!Number.isInteger(businessId) || businessId <= 0) {
    res.status(400).json({ error: 'Invalid business ID' });
    return null;
  }

  const dbUser = await getOrCreateUser({
    uid: req.user.uid,
    email: req.user.email || '',
    fullName: (req.user['name'] as string | undefined) || '',
    avatarUrl: (req.user['picture'] as string | undefined) || '',
    emailVerified: Boolean(req.user.email_verified),
  });

  const [biz] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!biz) {
    res.status(404).json({ error: 'Business workspace not found' });
    return null;
  }

  const membership = await getUserBusinessMembership(dbUser.id, dbUser.email, businessId);
  if (!membership || membership.inviteStatus === 'suspended') {
    res.status(403).json({ error: 'Forbidden: You do not have access to this business workspace.' });
    return null;
  }

  if (!hasMinRole(membership.role, minRole)) {
    res.status(403).json({ error: `Forbidden: Requires ${minRole} role or higher.` });
    return null;
  }

  return { user: dbUser, business: biz, membership };
}

export function createApiRouter() {
  const router = Router();
  router.use(rateLimit);

  // Health check
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'bizflow-api', timestamp: new Date().toISOString() });
  });

  // Current user profile & all businesses they belong to
  router.get('/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({
        uid: req.user!.uid,
        email: req.user!.email || '',
        fullName: (req.user!['name'] as string | undefined) || '',
        avatarUrl: (req.user!['picture'] as string | undefined) || '',
        emailVerified: Boolean(req.user!.email_verified),
      });

      const memberships = await db
        .select()
        .from(businessMemberships)
        .where(eq(businessMemberships.userId, dbUser.id));

      const bizIds = memberships.map((m) => m.businessId);
      const allBusinesses = await db.select().from(businesses).orderBy(desc(businesses.createdAt));
      const userBusinesses = allBusinesses
        .filter((b) => bizIds.includes(b.id) || b.ownerId === dbUser.id)
        .map((b) => {
          const m = memberships.find((mem) => mem.businessId === b.id);
          return { ...b, userRole: m?.role || (b.ownerId === dbUser.id ? 'owner' : 'staff') };
        });

      const announcements = await db
        .select()
        .from(platformAnnouncements)
        .where(eq(platformAnnouncements.isActive, true))
        .orderBy(desc(platformAnnouncements.createdAt));

      res.json({ user: dbUser, businesses: userBusinesses, announcements });
    } catch (error) {
      console.error('GET /api/me error:', error);
      res.status(500).json({ error: 'Failed to load account profile' });
    }
  });

  router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({
        uid: req.user!.uid,
        email: req.user!.email || '',
      });
      const { fullName, phone, preferences } = req.body as {
        fullName?: string;
        phone?: string;
        preferences?: typeof dbUser.preferences;
      };
      const [updated] = await db
        .update(users)
        .set({
          ...(fullName !== undefined ? { fullName: String(fullName).slice(0, 120) } : {}),
          ...(phone !== undefined ? { phone: String(phone).slice(0, 40) } : {}),
          ...(preferences ? { preferences } : {}),
        })
        .where(eq(users.id, dbUser.id))
        .returning();
      res.json({ user: updated });
    } catch (error) {
      console.error('PATCH /api/me error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // Seed 2 realistic multi-tenant sample workspaces for the logged-in user
  router.post('/demo/seed', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({
        uid: req.user!.uid,
        email: req.user!.email || '',
        fullName: (req.user!['name'] as string | undefined) || '',
      });

      const existing = await db
        .select({ id: businesses.id })
        .from(businesses)
        .where(eq(businesses.ownerId, dbUser.id));

      if (existing.length >= 4) {
        res.status(400).json({ error: 'Sample workspaces already loaded for this account.' });
        return;
      }

      const seeded = await seedDemoWorkspacesForUser({
        id: dbUser.id,
        email: dbUser.email,
        fullName: dbUser.fullName,
      });

      await writeAuditLog({
        actorEmail: dbUser.email,
        actorRole: 'owner',
        action: 'SEED_DEMO_WORKSPACES',
        targetType: 'businesses',
        targetId: seeded.map((b) => b.id).join(','),
      });

      res.json({ businesses: seeded });
    } catch (error) {
      console.error('POST /api/demo/seed error:', error);
      res.status(500).json({ error: 'Failed to seed sample workspaces' });
    }
  });

  // Create new business via onboarding wizard
  router.post('/businesses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({
        uid: req.user!.uid,
        email: req.user!.email || '',
        fullName: (req.user!['name'] as string | undefined) || '',
      });
      const body = req.body as Record<string, unknown>;
      const name = String(body['name'] || '').trim();
      if (!name) {
        res.status(400).json({ error: 'Business name is required.' });
        return;
      }

      const created = await createBusinessWithDefaults({
        ownerId: dbUser.id,
        ownerEmail: dbUser.email,
        ownerName: dbUser.fullName || dbUser.email,
        name,
        email: String(body['email'] || dbUser.email),
        phone: String(body['phone'] || ''),
        website: String(body['website'] || ''),
        address: String(body['address'] || ''),
        industry: String(body['industry'] || 'custom'),
        subcategory: String(body['subcategory'] || ''),
        customIndustryName: String(body['customIndustryName'] || ''),
        country: String(body['country'] || 'United States'),
        currency: String(body['currency'] || 'USD'),
        timezone: String(body['timezone'] || 'America/New_York'),
        size: String(body['size'] || '1-10'),
        employeeCount: Number(body['employeeCount'] || 1),
        activeModules: Array.isArray(body['activeModules']) ? (body['activeModules'] as string[]) : undefined,
        branchesList: Array.isArray(body['branchesList'])
          ? (body['branchesList'] as Array<{ name: string; code: string; address: string; phone: string }>)
          : undefined,
        plan: (body['plan'] as 'free' | 'starter' | 'growth' | 'business') || 'starter',
      });

      await writeAuditLog({
        businessId: created.business.id,
        actorEmail: dbUser.email,
        actorRole: 'owner',
        action: 'CREATE_BUSINESS',
        targetType: 'business',
        targetId: String(created.business.id),
      });

      res.status(201).json(created);
    } catch (error) {
      console.error('POST /api/businesses error:', error);
      res.status(500).json({ error: 'Failed to create business workspace' });
    }
  });

  // Update business config, active modules, widgets, privacy settings
  router.patch('/b/:businessId/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'admin');
      if (!ctx) return;

      const body = req.body as Record<string, unknown>;
      const updates: Partial<typeof businesses.$inferInsert> = {};
      if (typeof body['name'] === 'string' && body['name'].trim()) updates.name = body['name'].trim();
      if (typeof body['email'] === 'string') updates.email = body['email'];
      if (typeof body['phone'] === 'string') updates.phone = body['phone'];
      if (typeof body['website'] === 'string') updates.website = body['website'];
      if (typeof body['address'] === 'string') updates.address = body['address'];
      if (typeof body['currency'] === 'string') updates.currency = body['currency'];
      if (typeof body['timezone'] === 'string') updates.timezone = body['timezone'];
      if (Array.isArray(body['activeModules'])) updates.activeModules = body['activeModules'] as string[];
      if (Array.isArray(body['dashboardWidgets'])) {
        updates.dashboardWidgets = body['dashboardWidgets'] as typeof ctx.business.dashboardWidgets;
      }
      if (body['privacySettings'] && typeof body['privacySettings'] === 'object') {
        updates.privacySettings = body['privacySettings'] as typeof ctx.business.privacySettings;
      }

      const [updated] = await db
        .update(businesses)
        .set(updates)
        .where(eq(businesses.id, ctx.business.id))
        .returning();

      await writeAuditLog({
        businessId: ctx.business.id,
        actorEmail: ctx.user.email,
        actorRole: ctx.membership.role,
        action: 'UPDATE_WORKSPACE_SETTINGS',
        targetType: 'business',
        targetId: String(ctx.business.id),
      });

      res.json({ business: updated });
    } catch (error) {
      console.error('PATCH settings error:', error);
      res.status(500).json({ error: 'Failed to update business settings' });
    }
  });

  // Delete business (Owner only)
  router.delete('/b/:businessId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'owner');
      if (!ctx) return;
      await db.delete(businesses).where(eq(businesses.id, ctx.business.id));
      await writeAuditLog({
        actorEmail: ctx.user.email,
        actorRole: 'owner',
        action: 'DELETE_BUSINESS',
        targetType: 'business',
        targetId: String(ctx.business.id),
      });
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE business error:', error);
      res.status(500).json({ error: 'Failed to delete business' });
    }
  });

  // Full Tenant Data Export (GDPR / Backup)
  router.get('/b/:businessId/export', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'admin');
      if (!ctx) return;
      const bId = ctx.business.id;
      const [custs, lds, appts, invs, pmts, items, ords, emps, tsks, brs] = await Promise.all([
        db.select().from(customers).where(eq(customers.businessId, bId)),
        db.select().from(leads).where(eq(leads.businessId, bId)),
        db.select().from(appointments).where(eq(appointments.businessId, bId)),
        db.select().from(invoices).where(eq(invoices.businessId, bId)),
        db.select().from(payments).where(eq(payments.businessId, bId)),
        db.select().from(inventoryItems).where(eq(inventoryItems.businessId, bId)),
        db.select().from(salesOrders).where(eq(salesOrders.businessId, bId)),
        db.select().from(businessMemberships).where(eq(businessMemberships.businessId, bId)),
        db.select().from(tasks).where(eq(tasks.businessId, bId)),
        db.select().from(branches).where(eq(branches.businessId, bId)),
      ]);

      await writeAuditLog({
        businessId: bId,
        actorEmail: ctx.user.email,
        actorRole: ctx.membership.role,
        action: 'EXPORT_TENANT_BACKUP',
        targetType: 'business',
        targetId: String(bId),
      });

      res.json({
        exportedAt: new Date().toISOString(),
        business: ctx.business,
        branches: brs,
        team: emps,
        customers: custs,
        leads: lds,
        appointments: appts,
        invoices: invs,
        payments: pmts,
        inventory: items,
        salesOrders: ords,
        tasks: tsks,
      });
    } catch (error) {
      console.error('GET export error:', error);
      res.status(500).json({ error: 'Failed to export workspace data' });
    }
  });

  // Personalized Dashboard & Overview
  router.get('/b/:businessId/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const bId = ctx.business.id;
      const branchIdFilter = req.query['branchId'] ? Number(req.query['branchId']) : null;

      const [custs, lds, appts, invs, pmts, items, ords, tsks, notifs, brs, emps, att] =
        await Promise.all([
          db.select().from(customers).where(eq(customers.businessId, bId)),
          db.select().from(leads).where(eq(leads.businessId, bId)),
          db.select().from(appointments).where(eq(appointments.businessId, bId)),
          db.select().from(invoices).where(eq(invoices.businessId, bId)),
          db.select().from(payments).where(eq(payments.businessId, bId)),
          db.select().from(inventoryItems).where(eq(inventoryItems.businessId, bId)),
          db.select().from(salesOrders).where(eq(salesOrders.businessId, bId)),
          db.select().from(tasks).where(eq(tasks.businessId, bId)),
          db.select().from(notifications).where(eq(notifications.businessId, bId)).orderBy(desc(notifications.createdAt)),
          db.select().from(branches).where(eq(branches.businessId, bId)),
          db.select().from(businessMemberships).where(eq(businessMemberships.businessId, bId)),
          db.select().from(attendanceRecords).where(eq(attendanceRecords.businessId, bId)),
        ]);

      const f = <T extends { branchId?: number | null }>(arr: T[]) =>
        branchIdFilter ? arr.filter((r) => r.branchId === branchIdFilter) : arr;

      const fCusts = f(custs);
      const fLeads = f(lds);
      const fAppts = f(appts);
      const fInvs = f(invs);
      const fItems = f(items);
      const fOrders = f(ords);
      const fTasks = f(tsks);

      const totalRevenue =
        pmts.filter((p) => p.status === 'Completed').reduce((s, p) => s + p.amount, 0) +
        fOrders.filter((o) => o.status === 'Completed').reduce((s, o) => s + o.total, 0);
      const pendingReceivables = fInvs
        .filter((i) => i.status === 'Unpaid' || i.status === 'Overdue')
        .reduce((s, i) => s + i.total, 0);
      const overdueCount = fInvs.filter((i) => i.status === 'Overdue').length;
      const lowStockItems = fItems.filter((i) => i.itemType === 'Product' && i.stockQty <= i.reorderLevel);
      const openTasks = fTasks.filter((t) => t.status !== 'Done');
      const pipelineValue = fLeads
        .filter((l) => l.status !== 'Lost' && l.status !== 'Won')
        .reduce((s, l) => s + l.estimatedValue, 0);

      res.json({
        business: ctx.business,
        role: ctx.membership.role,
        branches: brs,
        kpis: {
          totalRevenue: hasMinRole(ctx.membership.role, 'manager') ? totalRevenue : null,
          pendingReceivables: hasMinRole(ctx.membership.role, 'manager') ? pendingReceivables : null,
          overdueCount,
          customerCount: fCusts.length,
          leadCount: fLeads.length,
          pipelineValue: hasMinRole(ctx.membership.role, 'manager') ? pipelineValue : null,
          appointmentCount: fAppts.length,
          lowStockCount: lowStockItems.length,
          openTaskCount: openTasks.length,
          teamCount: emps.length,
          presentToday: att.filter((a) => a.date === new Date().toISOString().slice(0, 10) && a.recordType === 'Present').length,
        },
        upcomingAppointments: fAppts.slice(0, 5),
        pendingInvoices: fInvs.filter((i) => i.status !== 'Paid').slice(0, 5),
        lowStockItems: lowStockItems.slice(0, 5),
        openTasks: openTasks.slice(0, 5),
        notifications: notifs.slice(0, 12),
      });
    } catch (error) {
      console.error('GET dashboard error:', error);
      res.status(500).json({ error: 'Failed to load dashboard metrics' });
    }
  });

  // ---------------- CRM: CUSTOMERS ----------------
  router.get('/b/:businessId/customers', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(customers)
        .where(eq(customers.businessId, ctx.business.id))
        .orderBy(desc(customers.createdAt));
      res.json({ customers: rows });
    } catch (error) {
      console.error('GET customers error:', error);
      res.status(500).json({ error: 'Failed to load customers' });
    }
  });

  router.post('/b/:businessId/customers', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      if (!String(b['name'] || '').trim() || !String(b['email'] || '').trim()) {
        res.status(400).json({ error: 'Customer name and email are required.' });
        return;
      }
      const [created] = await db
        .insert(customers)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          name: String(b['name']).trim(),
          email: String(b['email']).trim(),
          phone: String(b['phone'] || ''),
          company: String(b['company'] || ''),
          segment: String(b['segment'] || 'Regular'),
          notes: String(b['notes'] || ''),
          followUpDate: String(b['followUpDate'] || ''),
          portalPin: String(b['portalPin'] || '1234'),
        })
        .returning();

      await dispatchAutomationTrigger({
        businessId: ctx.business.id,
        triggerType: 'customer.created',
        entityId: created.id,
        data: created as unknown as Record<string, unknown>,
      });

      res.status(201).json({ customer: created });
    } catch (error) {
      console.error('POST customer error:', error);
      res.status(500).json({ error: 'Failed to create customer' });
    }
  });

  router.patch('/b/:businessId/customers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(customers)
        .set({
          ...(b['name'] !== undefined ? { name: String(b['name']) } : {}),
          ...(b['email'] !== undefined ? { email: String(b['email']) } : {}),
          ...(b['phone'] !== undefined ? { phone: String(b['phone']) } : {}),
          ...(b['company'] !== undefined ? { company: String(b['company']) } : {}),
          ...(b['segment'] !== undefined ? { segment: String(b['segment']) } : {}),
          ...(b['notes'] !== undefined ? { notes: String(b['notes']) } : {}),
          ...(b['followUpDate'] !== undefined ? { followUpDate: String(b['followUpDate']) } : {}),
        })
        .where(and(eq(customers.id, id), eq(customers.businessId, ctx.business.id)))
        .returning();
      res.json({ customer: updated });
    } catch (error) {
      console.error('PATCH customer error:', error);
      res.status(500).json({ error: 'Failed to update customer' });
    }
  });

  router.delete('/b/:businessId/customers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const id = Number(req.params['id']);
      await db.delete(customers).where(and(eq(customers.id, id), eq(customers.businessId, ctx.business.id)));
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE customer error:', error);
      res.status(500).json({ error: 'Failed to delete customer' });
    }
  });

  // ---------------- LEADS ----------------
  router.get('/b/:businessId/leads', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(leads)
        .where(eq(leads.businessId, ctx.business.id))
        .orderBy(desc(leads.createdAt));
      res.json({ leads: rows });
    } catch (error) {
      console.error('GET leads error:', error);
      res.status(500).json({ error: 'Failed to load leads' });
    }
  });

  router.post('/b/:businessId/leads', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      if (!String(b['name'] || '').trim()) {
        res.status(400).json({ error: 'Lead name is required.' });
        return;
      }
      const [created] = await db
        .insert(leads)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          name: String(b['name']).trim(),
          email: String(b['email'] || ''),
          phone: String(b['phone'] || ''),
          company: String(b['company'] || ''),
          source: String(b['source'] || 'Website'),
          status: String(b['status'] || 'New'),
          priority: String(b['priority'] || 'Medium'),
          estimatedValue: Number(b['estimatedValue'] || 0),
          followUpDate: String(b['followUpDate'] || ''),
          assignedTo: String(b['assignedTo'] || ''),
          notes: String(b['notes'] || ''),
        })
        .returning();

      await dispatchAutomationTrigger({
        businessId: ctx.business.id,
        triggerType: 'lead.created',
        entityId: created.id,
        data: created as unknown as Record<string, unknown>,
      });

      res.status(201).json({ lead: created });
    } catch (error) {
      console.error('POST lead error:', error);
      res.status(500).json({ error: 'Failed to create lead' });
    }
  });

  router.patch('/b/:businessId/leads/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(leads)
        .set({
          ...(b['status'] !== undefined ? { status: String(b['status']) } : {}),
          ...(b['priority'] !== undefined ? { priority: String(b['priority']) } : {}),
          ...(b['followUpDate'] !== undefined ? { followUpDate: String(b['followUpDate']) } : {}),
          ...(b['assignedTo'] !== undefined ? { assignedTo: String(b['assignedTo']) } : {}),
          ...(b['notes'] !== undefined ? { notes: String(b['notes']) } : {}),
        })
        .where(and(eq(leads.id, id), eq(leads.businessId, ctx.business.id)))
        .returning();
      res.json({ lead: updated });
    } catch (error) {
      console.error('PATCH lead error:', error);
      res.status(500).json({ error: 'Failed to update lead' });
    }
  });

  router.post('/b/:businessId/leads/:id/convert', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const [lead] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.id, id), eq(leads.businessId, ctx.business.id)));
      if (!lead) {
        res.status(404).json({ error: 'Lead not found' });
        return;
      }

      const [cust] = await db
        .insert(customers)
        .values({
          businessId: ctx.business.id,
          branchId: lead.branchId,
          name: lead.name,
          email: lead.email || `${lead.name.toLowerCase().replace(/\s+/g, '.')}@client.example`,
          phone: lead.phone,
          company: lead.company,
          segment: lead.priority === 'High' ? 'VIP' : 'Regular',
          notes: `Converted from ${lead.source} lead. ${lead.notes}`,
        })
        .returning();

      const [updatedLead] = await db
        .update(leads)
        .set({ status: 'Won', convertedCustomerId: cust.id })
        .where(eq(leads.id, lead.id))
        .returning();

      res.json({ lead: updatedLead, customer: cust });
    } catch (error) {
      console.error('POST convert lead error:', error);
      res.status(500).json({ error: 'Failed to convert lead' });
    }
  });

  // ---------------- APPOINTMENTS ----------------
  router.get('/b/:businessId/appointments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(appointments)
        .where(eq(appointments.businessId, ctx.business.id))
        .orderBy(desc(appointments.date));
      res.json({ appointments: rows });
    } catch (error) {
      console.error('GET appointments error:', error);
      res.status(500).json({ error: 'Failed to load appointments' });
    }
  });

  router.post('/b/:businessId/appointments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      if (!String(b['customerName'] || '').trim() || !String(b['title'] || '').trim() || !String(b['date'] || '').trim()) {
        res.status(400).json({ error: 'Customer name, title, and date are required.' });
        return;
      }
      const [created] = await db
        .insert(appointments)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          customerId: b['customerId'] ? Number(b['customerId']) : null,
          customerName: String(b['customerName']).trim(),
          title: String(b['title']).trim(),
          date: String(b['date']),
          timeSlot: String(b['timeSlot'] || '10:00'),
          durationMins: Number(b['durationMins'] || 45),
          staffName: String(b['staffName'] || ''),
          status: String(b['status'] || 'Scheduled'),
          notes: String(b['notes'] || ''),
        })
        .returning();

      await db.insert(notifications).values({
        businessId: ctx.business.id,
        title: 'New Booking Scheduled',
        message: `${created.title} with ${created.customerName} on ${created.date} at ${created.timeSlot}.`,
        category: 'Appointment',
      });

      await dispatchAutomationTrigger({
        businessId: ctx.business.id,
        triggerType: 'appointment.created',
        entityId: created.id,
        data: created as unknown as Record<string, unknown>,
      });

      res.status(201).json({ appointment: created });
    } catch (error) {
      console.error('POST appointment error:', error);
      res.status(500).json({ error: 'Failed to create appointment' });
    }
  });

  router.patch('/b/:businessId/appointments/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(appointments)
        .set({
          ...(b['status'] !== undefined ? { status: String(b['status']) } : {}),
          ...(b['date'] !== undefined ? { date: String(b['date']) } : {}),
          ...(b['timeSlot'] !== undefined ? { timeSlot: String(b['timeSlot']) } : {}),
          ...(b['staffName'] !== undefined ? { staffName: String(b['staffName']) } : {}),
          ...(b['notes'] !== undefined ? { notes: String(b['notes']) } : {}),
        })
        .where(and(eq(appointments.id, id), eq(appointments.businessId, ctx.business.id)))
        .returning();
      res.json({ appointment: updated });
    } catch (error) {
      console.error('PATCH appointment error:', error);
      res.status(500).json({ error: 'Failed to update appointment' });
    }
  });

  // ---------------- INVENTORY ----------------
  router.get('/b/:businessId/inventory', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.businessId, ctx.business.id))
        .orderBy(desc(inventoryItems.createdAt));
      res.json({ items: rows });
    } catch (error) {
      console.error('GET inventory error:', error);
      res.status(500).json({ error: 'Failed to load inventory' });
    }
  });

  router.post('/b/:businessId/inventory', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const qty = Number(b['stockQty'] || 0);
      const reorder = Number(b['reorderLevel'] || 5);
      const status = String(b['itemType']) === 'Service' ? 'In Stock' : qty <= 0 ? 'Out of Stock' : qty <= reorder ? 'Low Stock' : 'In Stock';

      const [created] = await db
        .insert(inventoryItems)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          sku: String(b['sku'] || `SKU-${Date.now().toString().slice(-5)}`),
          name: String(b['name'] || 'Untitled Item'),
          category: String(b['category'] || 'General'),
          itemType: String(b['itemType'] || 'Product'),
          unitPrice: Number(b['unitPrice'] || 0),
          stockQty: qty,
          reorderLevel: reorder,
          status,
        })
        .returning();

      if (status === 'Low Stock' || status === 'Out of Stock') {
        await dispatchAutomationTrigger({
          businessId: ctx.business.id,
          triggerType: 'inventory.low_stock',
          entityId: created.id,
          data: created as unknown as Record<string, unknown>,
        });
      }

      res.status(201).json({ item: created });
    } catch (error) {
      console.error('POST inventory error:', error);
      res.status(500).json({ error: 'Failed to add inventory item' });
    }
  });

  router.post('/b/:businessId/inventory/:id/adjust', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const delta = Number((req.body as { delta?: number })['delta'] || 0);
      const [item] = await db
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, id), eq(inventoryItems.businessId, ctx.business.id)));
      if (!item) {
        res.status(404).json({ error: 'Inventory item not found' });
        return;
      }
      const nextQty = Math.max(0, item.stockQty + delta);
      const nextStatus =
        item.itemType === 'Service'
          ? 'In Stock'
          : nextQty <= 0
            ? 'Out of Stock'
            : nextQty <= item.reorderLevel
              ? 'Low Stock'
              : 'In Stock';

      const [updated] = await db
        .update(inventoryItems)
        .set({ stockQty: nextQty, status: nextStatus })
        .where(eq(inventoryItems.id, item.id))
        .returning();

      if (nextStatus === 'Low Stock' || nextStatus === 'Out of Stock') {
        await db.insert(notifications).values({
          businessId: ctx.business.id,
          title: `Low Stock Alert: ${updated.name}`,
          message: `Only ${updated.stockQty} units remaining (threshold ${updated.reorderLevel}).`,
          category: 'Inventory',
        });
        await dispatchAutomationTrigger({
          businessId: ctx.business.id,
          triggerType: 'inventory.low_stock',
          entityId: updated.id,
          data: updated as unknown as Record<string, unknown>,
        });
      }

      res.json({ item: updated });
    } catch (error) {
      console.error('Adjust stock error:', error);
      res.status(500).json({ error: 'Failed to adjust stock' });
    }
  });

  // ---------------- SALES ORDERS ----------------
  router.get('/b/:businessId/sales', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(salesOrders)
        .where(eq(salesOrders.businessId, ctx.business.id))
        .orderBy(desc(salesOrders.createdAt));
      res.json({ orders: rows });
    } catch (error) {
      console.error('GET sales error:', error);
      res.status(500).json({ error: 'Failed to load sales orders' });
    }
  });

  router.post('/b/:businessId/sales', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const itemsList = Array.isArray(b['items'])
        ? (b['items'] as Array<{ name: string; qty: number; price: number }>)
        : [{ name: String(b['itemName'] || 'Standard Order'), qty: Number(b['qty'] || 1), price: Number(b['unitPrice'] || 0) }];
      const subtotal = itemsList.reduce((s, it) => s + Number(it.qty) * Number(it.price), 0);
      const discount = Number(b['discount'] || 0);
      const taxRate = Number(b['taxRate'] || 8);
      const taxable = Math.max(0, subtotal - discount);
      const tax = Number(((taxable * taxRate) / 100).toFixed(2));
      const total = Number((taxable + tax).toFixed(2));

      const [created] = await db
        .insert(salesOrders)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          customerId: b['customerId'] ? Number(b['customerId']) : null,
          customerName: String(b['customerName'] || 'Walk-in Customer'),
          orderNumber: `SO-${Math.floor(1000 + Math.random() * 9000)}`,
          items: itemsList,
          subtotal,
          discount,
          tax,
          total,
          status: String(b['status'] || 'Completed'),
          orderDate: String(b['orderDate'] || new Date().toISOString().slice(0, 10)),
        })
        .returning();

      res.status(201).json({ order: created });
    } catch (error) {
      console.error('POST sales error:', error);
      res.status(500).json({ error: 'Failed to create sales order' });
    }
  });

  // ---------------- INVOICES ----------------
  router.get('/b/:businessId/invoices', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(invoices)
        .where(eq(invoices.businessId, ctx.business.id))
        .orderBy(desc(invoices.createdAt));
      res.json({ invoices: rows });
    } catch (error) {
      console.error('GET invoices error:', error);
      res.status(500).json({ error: 'Failed to load invoices' });
    }
  });

  router.post('/b/:businessId/invoices', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const itemsList = Array.isArray(b['items'])
        ? (b['items'] as Array<{ description: string; qty: number; unitPrice: number }>)
        : [{ description: String(b['description'] || 'Services Rendered'), qty: Number(b['qty'] || 1), unitPrice: Number(b['unitPrice'] || 0) }];

      const subtotal = itemsList.reduce((s, it) => s + Number(it.qty) * Number(it.unitPrice), 0);
      const discount = Number(b['discount'] || 0);
      const taxRate = Number(b['taxRate'] || 8);
      const taxable = Math.max(0, subtotal - discount);
      const tax = Number(((taxable * taxRate) / 100).toFixed(2));
      const total = Number((taxable + tax).toFixed(2));

      const [created] = await db
        .insert(invoices)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          customerId: b['customerId'] ? Number(b['customerId']) : null,
          customerName: String(b['customerName'] || 'Customer'),
          customerEmail: String(b['customerEmail'] || ''),
          invoiceNumber: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
          items: itemsList,
          subtotal,
          discount,
          tax,
          total,
          dueDate: String(b['dueDate'] || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)),
          status: String(b['status'] || 'Unpaid'),
          notes: String(b['notes'] || ''),
        })
        .returning();

      res.status(201).json({ invoice: created });
    } catch (error) {
      console.error('POST invoice error:', error);
      res.status(500).json({ error: 'Failed to create invoice' });
    }
  });

  router.patch('/b/:businessId/invoices/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const status = String((req.body as { status?: string })['status'] || 'Unpaid');
      const [updated] = await db
        .update(invoices)
        .set({ status })
        .where(and(eq(invoices.id, id), eq(invoices.businessId, ctx.business.id)))
        .returning();

      if (updated && status === 'Overdue') {
        await db.insert(notifications).values({
          businessId: ctx.business.id,
          title: `Overdue Invoice ${updated.invoiceNumber}`,
          message: `Invoice for ${updated.customerName} (${updated.total}) is marked Overdue.`,
          category: 'Invoice',
        });
        await dispatchAutomationTrigger({
          businessId: ctx.business.id,
          triggerType: 'invoice.overdue',
          entityId: updated.id,
          data: updated as unknown as Record<string, unknown>,
        });
      }

      res.json({ invoice: updated });
    } catch (error) {
      console.error('PATCH invoice status error:', error);
      res.status(500).json({ error: 'Failed to update invoice status' });
    }
  });

  // ---------------- PAYMENTS ----------------
  router.get('/b/:businessId/payments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(payments)
        .where(eq(payments.businessId, ctx.business.id))
        .orderBy(desc(payments.createdAt));
      res.json({ payments: rows });
    } catch (error) {
      console.error('GET payments error:', error);
      res.status(500).json({ error: 'Failed to load payments' });
    }
  });

  router.post('/b/:businessId/payments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const invoiceId = b['invoiceId'] ? Number(b['invoiceId']) : null;
      let invoiceNumber = String(b['invoiceNumber'] || '');
      let customerName = String(b['customerName'] || 'Customer');

      if (invoiceId) {
        const [inv] = await db
          .select()
          .from(invoices)
          .where(and(eq(invoices.id, invoiceId), eq(invoices.businessId, ctx.business.id)));
        if (inv) {
          invoiceNumber = inv.invoiceNumber;
          customerName = inv.customerName;
          await db.update(invoices).set({ status: 'Paid' }).where(eq(invoices.id, inv.id));
        }
      }

      const [created] = await db
        .insert(payments)
        .values({
          businessId: ctx.business.id,
          invoiceId,
          invoiceNumber,
          customerId: b['customerId'] ? Number(b['customerId']) : null,
          customerName,
          amount: Number(b['amount'] || 0),
          method: String(b['method'] || 'Card'),
          status: String(b['status'] || 'Completed'),
          reference: String(b['reference'] || `TXN-${Math.floor(10000 + Math.random() * 90000)}`),
          paidAt: String(b['paidAt'] || new Date().toISOString().slice(0, 10)),
        })
        .returning();

      await dispatchAutomationTrigger({
        businessId: ctx.business.id,
        triggerType: 'payment.received',
        entityId: created.id,
        data: created as unknown as Record<string, unknown>,
      });

      res.status(201).json({ payment: created });
    } catch (error) {
      console.error('POST payment error:', error);
      res.status(500).json({ error: 'Failed to record payment' });
    }
  });

  router.post('/b/:businessId/payments/:id/refund', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const [updated] = await db
        .update(payments)
        .set({ status: 'Refunded' })
        .where(and(eq(payments.id, id), eq(payments.businessId, ctx.business.id)))
        .returning();
      res.json({ payment: updated });
    } catch (error) {
      console.error('POST refund error:', error);
      res.status(500).json({ error: 'Failed to refund payment' });
    }
  });

  // ---------------- EMPLOYEES / TEAM & ROLES ----------------
  router.get('/b/:businessId/employees', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(businessMemberships)
        .where(eq(businessMemberships.businessId, ctx.business.id))
        .orderBy(desc(businessMemberships.createdAt));
      res.json({ employees: rows });
    } catch (error) {
      console.error('GET employees error:', error);
      res.status(500).json({ error: 'Failed to load team members' });
    }
  });

  router.post('/b/:businessId/employees', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'admin');
      if (!ctx) return;

      const planDef = SUBSCRIPTION_PLANS.find((p) => p.id === ctx.business.plan) || SUBSCRIPTION_PLANS[0];
      const existing = await db
        .select()
        .from(businessMemberships)
        .where(eq(businessMemberships.businessId, ctx.business.id));
      if (existing.length >= planDef.limits.teamMembers) {
        res.status(403).json({
          error: `Plan limit reached (${planDef.limits.teamMembers} team members on ${planDef.name}). Upgrade in Subscription & Billing.`,
        });
        return;
      }

      const b = req.body as Record<string, unknown>;
      const email = String(b['email'] || '').trim().toLowerCase();
      const fullName = String(b['fullName'] || '').trim();
      if (!email || !fullName) {
        res.status(400).json({ error: 'Full name and email are required.' });
        return;
      }

      const [matchedUser] = await db.select().from(users).where(eq(users.email, email));
      const [created] = await db
        .insert(businessMemberships)
        .values({
          businessId: ctx.business.id,
          userId: matchedUser?.id ?? null,
          email,
          fullName,
          role: String(b['role'] || 'staff'),
          department: String(b['department'] || 'Operations'),
          designation: String(b['designation'] || 'Associate'),
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          joiningDate: String(b['joiningDate'] || new Date().toISOString().slice(0, 10)),
          inviteStatus: matchedUser ? 'active' : 'invited',
        })
        .returning();

      await writeAuditLog({
        businessId: ctx.business.id,
        actorEmail: ctx.user.email,
        actorRole: ctx.membership.role,
        action: 'INVITE_TEAM_MEMBER',
        targetType: 'membership',
        targetId: String(created.id),
      });

      res.status(201).json({ employee: created });
    } catch (error) {
      console.error('POST employee error:', error);
      res.status(500).json({ error: 'Failed to invite team member' });
    }
  });

  router.patch('/b/:businessId/employees/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'admin');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(businessMemberships)
        .set({
          ...(b['role'] !== undefined ? { role: String(b['role']) } : {}),
          ...(b['department'] !== undefined ? { department: String(b['department']) } : {}),
          ...(b['designation'] !== undefined ? { designation: String(b['designation']) } : {}),
          ...(b['inviteStatus'] !== undefined ? { inviteStatus: String(b['inviteStatus']) } : {}),
        })
        .where(and(eq(businessMemberships.id, id), eq(businessMemberships.businessId, ctx.business.id)))
        .returning();
      res.json({ employee: updated });
    } catch (error) {
      console.error('PATCH employee error:', error);
      res.status(500).json({ error: 'Failed to update employee' });
    }
  });

  // ---------------- ATTENDANCE ----------------
  router.get('/b/:businessId/attendance', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.businessId, ctx.business.id))
        .orderBy(desc(attendanceRecords.createdAt));
      res.json({ attendance: rows });
    } catch (error) {
      console.error('GET attendance error:', error);
      res.status(500).json({ error: 'Failed to load attendance' });
    }
  });

  router.post('/b/:businessId/attendance', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(attendanceRecords)
        .values({
          businessId: ctx.business.id,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          employeeName: String(b['employeeName'] || ctx.user.fullName || ctx.user.email),
          employeeEmail: String(b['employeeEmail'] || ctx.user.email),
          date: String(b['date'] || new Date().toISOString().slice(0, 10)),
          checkIn: String(b['checkIn'] || ''),
          checkOut: String(b['checkOut'] || ''),
          recordType: String(b['recordType'] || 'Present'),
          leaveReason: String(b['leaveReason'] || ''),
          status: String(b['recordType']) === 'Leave' ? 'Pending' : 'Approved',
        })
        .returning();
      res.status(201).json({ record: created });
    } catch (error) {
      console.error('POST attendance error:', error);
      res.status(500).json({ error: 'Failed to save attendance' });
    }
  });

  router.patch('/b/:businessId/attendance/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(attendanceRecords)
        .set({
          ...(b['checkOut'] !== undefined ? { checkOut: String(b['checkOut']) } : {}),
          ...(b['status'] !== undefined ? { status: String(b['status']) } : {}),
        })
        .where(and(eq(attendanceRecords.id, id), eq(attendanceRecords.businessId, ctx.business.id)))
        .returning();
      res.json({ record: updated });
    } catch (error) {
      console.error('PATCH attendance error:', error);
      res.status(500).json({ error: 'Failed to update attendance' });
    }
  });

  // ---------------- PROJECTS & TASKS ----------------
  router.get('/b/:businessId/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const [taskRows, projectRows] = await Promise.all([
        db.select().from(tasks).where(eq(tasks.businessId, ctx.business.id)).orderBy(desc(tasks.createdAt)),
        db.select().from(projects).where(eq(projects.businessId, ctx.business.id)).orderBy(desc(projects.createdAt)),
      ]);
      res.json({ tasks: taskRows, projects: projectRows });
    } catch (error) {
      console.error('GET tasks error:', error);
      res.status(500).json({ error: 'Failed to load tasks' });
    }
  });

  router.post('/b/:businessId/projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(projects)
        .values({
          businessId: ctx.business.id,
          name: String(b['name'] || 'Untitled Project'),
          description: String(b['description'] || ''),
          status: String(b['status'] || 'Active'),
          dueDate: String(b['dueDate'] || ''),
        })
        .returning();
      res.status(201).json({ project: created });
    } catch (error) {
      console.error('POST project error:', error);
      res.status(500).json({ error: 'Failed to create project' });
    }
  });

  router.post('/b/:businessId/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(tasks)
        .values({
          businessId: ctx.business.id,
          projectId: b['projectId'] ? Number(b['projectId']) : null,
          branchId: b['branchId'] ? Number(b['branchId']) : null,
          title: String(b['title'] || 'Untitled Task'),
          description: String(b['description'] || ''),
          priority: String(b['priority'] || 'Medium'),
          status: String(b['status'] || 'Todo'),
          dueDate: String(b['dueDate'] || ''),
          assignedTo: String(b['assignedTo'] || ''),
        })
        .returning();

      await db.insert(notifications).values({
        businessId: ctx.business.id,
        title: `Task Assigned: ${created.title}`,
        message: `${created.priority} priority${created.assignedTo ? ` · Assigned to ${created.assignedTo}` : ''}.`,
        category: 'Task',
      });

      res.status(201).json({ task: created });
    } catch (error) {
      console.error('POST task error:', error);
      res.status(500).json({ error: 'Failed to create task' });
    }
  });

  router.patch('/b/:businessId/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(tasks)
        .set({
          ...(b['status'] !== undefined ? { status: String(b['status']) } : {}),
          ...(b['priority'] !== undefined ? { priority: String(b['priority']) } : {}),
          ...(b['assignedTo'] !== undefined ? { assignedTo: String(b['assignedTo']) } : {}),
        })
        .where(and(eq(tasks.id, id), eq(tasks.businessId, ctx.business.id)))
        .returning();
      res.json({ task: updated });
    } catch (error) {
      console.error('PATCH task error:', error);
      res.status(500).json({ error: 'Failed to update task' });
    }
  });

  // ---------------- BRANCHES ----------------
  router.get('/b/:businessId/branches', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(branches)
        .where(eq(branches.businessId, ctx.business.id));
      res.json({ branches: rows });
    } catch (error) {
      console.error('GET branches error:', error);
      res.status(500).json({ error: 'Failed to load branches' });
    }
  });

  router.post('/b/:businessId/branches', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'admin');
      if (!ctx) return;
      const planDef = SUBSCRIPTION_PLANS.find((p) => p.id === ctx.business.plan) || SUBSCRIPTION_PLANS[0];
      const existing = await db.select().from(branches).where(eq(branches.businessId, ctx.business.id));
      if (existing.length >= planDef.limits.branches) {
        res.status(403).json({
          error: `Branch limit reached (${planDef.limits.branches} branch on ${planDef.name} plan). Upgrade plan to add locations.`,
        });
        return;
      }

      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(branches)
        .values({
          businessId: ctx.business.id,
          name: String(b['name'] || 'New Branch'),
          code: String(b['code'] || `BR-${existing.length + 1}`),
          address: String(b['address'] || ''),
          phone: String(b['phone'] || ''),
          managerName: String(b['managerName'] || ''),
          isPrimary: false,
        })
        .returning();
      res.status(201).json({ branch: created });
    } catch (error) {
      console.error('POST branch error:', error);
      res.status(500).json({ error: 'Failed to create branch' });
    }
  });

  // ---------------- MARKETING CAMPAIGNS ----------------
  router.get('/b/:businessId/campaigns', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.businessId, ctx.business.id))
        .orderBy(desc(campaigns.createdAt));
      res.json({ campaigns: rows });
    } catch (error) {
      console.error('GET campaigns error:', error);
      res.status(500).json({ error: 'Failed to load campaigns' });
    }
  });

  router.post('/b/:businessId/campaigns', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const targetSeg = String(b['targetSegment'] || 'All');
      const custRows = await db.select().from(customers).where(eq(customers.businessId, ctx.business.id));
      const matchedCount =
        targetSeg === 'All' ? custRows.length : custRows.filter((c) => c.segment === targetSeg).length;

      const status = String(b['status'] || 'Active');
      const [created] = await db
        .insert(campaigns)
        .values({
          businessId: ctx.business.id,
          name: String(b['name'] || 'Campaign'),
          channel: String(b['channel'] || 'Email'),
          targetSegment: targetSeg,
          subject: String(b['subject'] || ''),
          message: String(b['message'] || ''),
          status,
          sentCount: status === 'Active' ? Math.max(matchedCount, 1) : 0,
        })
        .returning();
      res.status(201).json({ campaign: created });
    } catch (error) {
      console.error('POST campaign error:', error);
      res.status(500).json({ error: 'Failed to create campaign' });
    }
  });

  // ---------------- COMMUNICATIONS & NOTIFICATIONS ----------------
  router.get('/b/:businessId/communications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const [comms, notifs] = await Promise.all([
        db.select().from(communications).where(eq(communications.businessId, ctx.business.id)).orderBy(desc(communications.createdAt)),
        db.select().from(notifications).where(eq(notifications.businessId, ctx.business.id)).orderBy(desc(notifications.createdAt)),
      ]);
      res.json({ communications: comms, notifications: notifs });
    } catch (error) {
      console.error('GET communications error:', error);
      res.status(500).json({ error: 'Failed to load communications' });
    }
  });

  router.post('/b/:businessId/communications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(communications)
        .values({
          businessId: ctx.business.id,
          customerId: b['customerId'] ? Number(b['customerId']) : null,
          customerName: String(b['customerName'] || 'Internal Team'),
          channel: String(b['channel'] || 'Email'),
          direction: String(b['direction'] || 'Outbound'),
          subject: String(b['subject'] || 'Message'),
          body: String(b['body'] || ''),
          createdBy: ctx.user.fullName || ctx.user.email,
        })
        .returning();
      res.status(201).json({ communication: created });
    } catch (error) {
      console.error('POST communication error:', error);
      res.status(500).json({ error: 'Failed to log communication' });
    }
  });

  router.post('/b/:businessId/notifications/mark-read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.businessId, ctx.business.id));
      res.json({ success: true });
    } catch (error) {
      console.error('Mark read error:', error);
      res.status(500).json({ error: 'Failed to mark notifications read' });
    }
  });

  // ---------------- INDUSTRY ADD-ON RECORDS ----------------
  router.get('/b/:businessId/industry-records', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(industryRecords)
        .where(eq(industryRecords.businessId, ctx.business.id))
        .orderBy(desc(industryRecords.createdAt));
      res.json({ records: rows });
    } catch (error) {
      console.error('GET industry records error:', error);
      res.status(500).json({ error: 'Failed to load industry records' });
    }
  });

  router.post('/b/:businessId/industry-records', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(industryRecords)
        .values({
          businessId: ctx.business.id,
          industryType: ctx.business.industry,
          recordType: String(b['recordType'] || 'Record'),
          title: String(b['title'] || 'Untitled'),
          subtitle: String(b['subtitle'] || ''),
          status: String(b['status'] || 'Active'),
          metadata: (b['metadata'] as Record<string, string | number>) || {},
        })
        .returning();
      res.status(201).json({ record: created });
    } catch (error) {
      console.error('POST industry record error:', error);
      res.status(500).json({ error: 'Failed to create industry record' });
    }
  });

  router.patch('/b/:businessId/industry-records/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const b = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(industryRecords)
        .set({
          ...(b['status'] !== undefined ? { status: String(b['status']) } : {}),
        })
        .where(and(eq(industryRecords.id, id), eq(industryRecords.businessId, ctx.business.id)))
        .returning();
      res.json({ record: updated });
    } catch (error) {
      console.error('PATCH industry record error:', error);
      res.status(500).json({ error: 'Failed to update record' });
    }
  });

  // ---------------- AUTOMATION ENGINE ----------------
  router.get('/b/:businessId/automations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const [rules, runs] = await Promise.all([
        db.select().from(automations).where(eq(automations.businessId, ctx.business.id)).orderBy(desc(automations.createdAt)),
        db.select().from(automationRuns).where(eq(automationRuns.businessId, ctx.business.id)).orderBy(desc(automationRuns.executedAt)),
      ]);
      res.json({ automations: rules, runs: runs.slice(0, 40) });
    } catch (error) {
      console.error('GET automations error:', error);
      res.status(500).json({ error: 'Failed to load automations' });
    }
  });

  router.post('/b/:businessId/automations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const planDef = SUBSCRIPTION_PLANS.find((p) => p.id === ctx.business.plan) || SUBSCRIPTION_PLANS[0];
      const existing = await db.select().from(automations).where(eq(automations.businessId, ctx.business.id));
      if (existing.length >= planDef.limits.automations) {
        res.status(403).json({
          error: `Automation limit reached (${planDef.limits.automations} rules on ${planDef.name}). Upgrade plan to add more.`,
        });
        return;
      }

      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(automations)
        .values({
          businessId: ctx.business.id,
          name: String(b['name'] || 'Custom Workflow'),
          description: String(b['description'] || ''),
          triggerType: String(b['triggerType'] || 'lead.created'),
          conditionField: String(b['conditionField'] || ''),
          conditionOp: String(b['conditionOp'] || 'equals'),
          conditionValue: String(b['conditionValue'] || ''),
          actions: Array.isArray(b['actions'])
            ? (b['actions'] as Array<{ type: string; params: Record<string, string> }>)
            : [
                {
                  type: String(b['actionType'] || 'send_notification'),
                  params: {
                    title: String(b['actionTitle'] || b['name'] || 'Automation Triggered'),
                    message: String(b['actionMessage'] || 'Workflow executed successfully.'),
                  },
                },
              ],
          isActive: true,
        })
        .returning();
      res.status(201).json({ automation: created });
    } catch (error) {
      console.error('POST automation error:', error);
      res.status(500).json({ error: 'Failed to create automation' });
    }
  });

  router.patch('/b/:businessId/automations/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const [rule] = await db
        .select()
        .from(automations)
        .where(and(eq(automations.id, id), eq(automations.businessId, ctx.business.id)));
      if (!rule) {
        res.status(404).json({ error: 'Automation not found' });
        return;
      }
      const [updated] = await db
        .update(automations)
        .set({ isActive: !rule.isActive })
        .where(eq(automations.id, rule.id))
        .returning();
      res.json({ automation: updated });
    } catch (error) {
      console.error('Toggle automation error:', error);
      res.status(500).json({ error: 'Failed to toggle automation' });
    }
  });

  router.post('/b/:businessId/automations/:id/run', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const id = Number(req.params['id']);
      const [rule] = await db
        .select()
        .from(automations)
        .where(and(eq(automations.id, id), eq(automations.businessId, ctx.business.id)));
      if (!rule) {
        res.status(404).json({ error: 'Automation not found' });
        return;
      }
      const count = await dispatchAutomationTrigger({
        businessId: ctx.business.id,
        triggerType: rule.triggerType,
        data: {
          [rule.conditionField || 'manual']: rule.conditionValue || 'true',
          name: 'Manual Test Trigger',
        },
      });
      res.json({ executedCount: count });
    } catch (error) {
      console.error('Run automation error:', error);
      res.status(500).json({ error: 'Failed to run automation' });
    }
  });

  router.delete('/b/:businessId/automations/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const id = Number(req.params['id']);
      await db.delete(automations).where(and(eq(automations.id, id), eq(automations.businessId, ctx.business.id)));
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete automation error:', error);
      res.status(500).json({ error: 'Failed to delete automation' });
    }
  });

  // ---------------- REPORTS & ANALYTICS ----------------
  router.get('/b/:businessId/reports', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      const bId = ctx.business.id;
      const [custs, lds, appts, invs, pmts, items, ords, brs, emps, tsks] = await Promise.all([
        db.select().from(customers).where(eq(customers.businessId, bId)),
        db.select().from(leads).where(eq(leads.businessId, bId)),
        db.select().from(appointments).where(eq(appointments.businessId, bId)),
        db.select().from(invoices).where(eq(invoices.businessId, bId)),
        db.select().from(payments).where(eq(payments.businessId, bId)),
        db.select().from(inventoryItems).where(eq(inventoryItems.businessId, bId)),
        db.select().from(salesOrders).where(eq(salesOrders.businessId, bId)),
        db.select().from(branches).where(eq(branches.businessId, bId)),
        db.select().from(businessMemberships).where(eq(businessMemberships.businessId, bId)),
        db.select().from(tasks).where(eq(tasks.businessId, bId)),
      ]);

      const paidTotal = pmts.filter((p) => p.status === 'Completed').reduce((s, p) => s + p.amount, 0);
      const salesTotal = ords.filter((o) => o.status === 'Completed').reduce((s, o) => s + o.total, 0);
      const overdueTotal = invs.filter((i) => i.status === 'Overdue').reduce((s, i) => s + i.total, 0);
      const wonLeads = lds.filter((l) => l.status === 'Won').length;
      const conversionRate = lds.length > 0 ? Math.round((wonLeads / lds.length) * 100) : 0;
      const inventoryValuation = items.reduce((s, i) => s + i.unitPrice * i.stockQty, 0);

      const branchComparison = brs.map((br) => ({
        branchName: br.name,
        code: br.code,
        customers: custs.filter((c) => c.branchId === br.id).length,
        appointments: appts.filter((a) => a.branchId === br.id).length,
        salesRevenue: ords.filter((o) => o.branchId === br.id).reduce((s, o) => s + o.total, 0),
        staffCount: emps.filter((e) => e.branchId === br.id).length,
      }));

      const employeePerformance = emps.map((emp) => ({
        name: emp.fullName,
        role: emp.role,
        tasksCompleted: tsks.filter((t) => t.assignedTo === emp.fullName && t.status === 'Done').length,
        tasksTotal: tsks.filter((t) => t.assignedTo === emp.fullName).length,
        appointmentsHandled: appts.filter((a) => a.staffName === emp.fullName).length,
      }));

      res.json({
        summary: {
          paidRevenue: paidTotal,
          salesOrderRevenue: salesTotal,
          overdueReceivables: overdueTotal,
          totalCustomers: custs.length,
          totalLeads: lds.length,
          leadConversionRate: conversionRate,
          appointmentsTotal: appts.length,
          appointmentsCompleted: appts.filter((a) => a.status === 'Completed').length,
          inventoryValuation,
          lowStockCount: items.filter((i) => i.itemType === 'Product' && i.stockQty <= i.reorderLevel).length,
        },
        branchComparison,
        employeePerformance,
        leadPipelineBreakdown: ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost'].map((st) => ({
          stage: st,
          count: lds.filter((l) => l.status === st).length,
          value: lds.filter((l) => l.status === st).reduce((s, l) => s + l.estimatedValue, 0),
        })),
      });
    } catch (error) {
      console.error('GET reports error:', error);
      res.status(500).json({ error: 'Failed to compute reports' });
    }
  });

  // ---------------- AI BUSINESS ASSISTANT ----------------
  router.post('/b/:businessId/ai/chat', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;

      if (ctx.business.aiCallsUsed >= ctx.business.aiCallsLimit) {
        res.status(403).json({
          error: `Monthly AI quota reached (${ctx.business.aiCallsUsed}/${ctx.business.aiCallsLimit}). Upgrade your plan to continue.`,
        });
        return;
      }

      const prompt = String((req.body as { prompt?: string })['prompt'] || '').trim();
      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const bId = ctx.business.id;
      const [custs, lds, appts, invs, items, tsks] = await Promise.all([
        db.select().from(customers).where(eq(customers.businessId, bId)),
        db.select().from(leads).where(eq(leads.businessId, bId)),
        db.select().from(appointments).where(eq(appointments.businessId, bId)),
        db.select().from(invoices).where(eq(invoices.businessId, bId)),
        db.select().from(inventoryItems).where(eq(inventoryItems.businessId, bId)),
        db.select().from(tasks).where(eq(tasks.businessId, bId)),
      ]);

      const canSeeFinancials = hasMinRole(ctx.membership.role, 'manager');
      const contextSnapshot = {
        customers: custs.slice(0, 10).map((c) => ({ name: c.name, segment: c.segment, notes: c.notes })),
        leads: lds.slice(0, 10).map((l) => ({ name: l.name, status: l.status, priority: l.priority, value: canSeeFinancials ? l.estimatedValue : 'restricted' })),
        appointments: appts.slice(0, 10).map((a) => ({ title: a.title, customer: a.customerName, date: a.date, time: a.timeSlot, status: a.status })),
        invoices: canSeeFinancials
          ? invs.slice(0, 10).map((i) => ({ num: i.invoiceNumber, customer: i.customerName, total: i.total, status: i.status, due: i.dueDate }))
          : 'Restricted for staff role',
        lowStock: items.filter((i) => i.stockQty <= i.reorderLevel).map((i) => ({ name: i.name, qty: i.stockQty })),
        openTasks: tsks.filter((t) => t.status !== 'Done').slice(0, 10).map((t) => ({ title: t.title, priority: t.priority, due: t.dueDate })),
      };

      const aiResult = await runBusinessAssistantChat({
        businessName: ctx.business.name,
        industry: ctx.business.industry,
        currency: ctx.business.currency,
        userRole: ctx.membership.role,
        prompt,
        contextSnapshot,
      });

      await db
        .update(businesses)
        .set({ aiCallsUsed: ctx.business.aiCallsUsed + 1 })
        .where(eq(businesses.id, ctx.business.id));

      res.json({
        ...aiResult,
        aiCallsUsed: ctx.business.aiCallsUsed + 1,
        aiCallsLimit: ctx.business.aiCallsLimit,
      });
    } catch (error) {
      console.error('AI chat error:', error);
      const msg = error instanceof Error ? error.message : 'AI assistant error';
      res.status(500).json({ error: msg });
    }
  });

  // Execute confirmed AI action proposal
  router.post('/b/:businessId/ai/execute-action', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const { actionType, payload } = req.body as {
        actionType: string;
        payload: Record<string, string>;
      };

      const today = new Date().toISOString().slice(0, 10);
      if (actionType === 'create_task') {
        const [task] = await db
          .insert(tasks)
          .values({
            businessId: ctx.business.id,
            title: payload['title'] || 'AI Recommended Task',
            description: payload['description'] || 'Created via AI Business Assistant',
            priority: payload['priority'] || 'High',
            dueDate: payload['dueDate'] || today,
            assignedTo: ctx.user.fullName || ctx.user.email,
          })
          .returning();
        res.json({ executed: true, message: `Task "${task.title}" created.` });
        return;
      }

      if (actionType === 'create_appointment') {
        const [appt] = await db
          .insert(appointments)
          .values({
            businessId: ctx.business.id,
            customerName: payload['customerName'] || 'Client',
            title: payload['title'] || 'Consultation',
            date: payload['dueDate'] || today,
            timeSlot: payload['timeSlot'] || '10:00',
            staffName: ctx.user.fullName || ctx.user.email,
          })
          .returning();
        res.json({ executed: true, message: `Appointment "${appt.title}" scheduled.` });
        return;
      }

      if (actionType === 'draft_email') {
        await db.insert(communications).values({
          businessId: ctx.business.id,
          customerName: payload['customerName'] || 'Customer',
          channel: 'Email',
          direction: 'Outbound',
          subject: payload['subject'] || 'Follow-up from ' + ctx.business.name,
          body: payload['body'] || '',
          createdBy: ctx.user.email,
        });
        res.json({ executed: true, message: 'Email draft logged in Communications.' });
        return;
      }

      if (actionType === 'create_automation') {
        const [rule] = await db
          .insert(automations)
          .values({
            businessId: ctx.business.id,
            name: payload['title'] || 'AI Suggested Workflow',
            description: payload['description'] || '',
            triggerType: payload['triggerType'] || 'lead.created',
            conditionField: payload['conditionField'] || '',
            conditionOp: 'equals',
            conditionValue: payload['conditionValue'] || '',
            actions: [
              {
                type: 'send_notification',
                params: { title: payload['title'] || 'Workflow Alert', message: payload['description'] || 'Executed.' },
              },
            ],
          })
          .returning();
        res.json({ executed: true, message: `Automation "${rule.name}" activated.` });
        return;
      }

      res.status(400).json({ error: 'Unknown action type' });
    } catch (error) {
      console.error('Execute AI action error:', error);
      res.status(500).json({ error: 'Failed to execute confirmed AI action' });
    }
  });

  // AI Natural-Language Automation Proposal
  router.post('/b/:businessId/ai/propose-automation', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      if (ctx.business.aiCallsUsed >= ctx.business.aiCallsLimit) {
        res.status(403).json({ error: 'Monthly AI quota reached.' });
        return;
      }
      const description = String((req.body as { description?: string })['description'] || '').trim();
      if (!description) {
        res.status(400).json({ error: 'Describe the workflow first.' });
        return;
      }
      const proposal = await generateAutomationProposalFromNL(ctx.business.name, description);
      await db
        .update(businesses)
        .set({ aiCallsUsed: ctx.business.aiCallsUsed + 1 })
        .where(eq(businesses.id, ctx.business.id));
      res.json({ proposal });
    } catch (error) {
      console.error('AI automation proposal error:', error);
      res.status(500).json({ error: 'Failed to generate automation proposal' });
    }
  });

  // AI Executive Report Summary
  router.post('/b/:businessId/ai/report-summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'manager');
      if (!ctx) return;
      if (ctx.business.aiCallsUsed >= ctx.business.aiCallsLimit) {
        res.status(403).json({ error: 'Monthly AI quota reached.' });
        return;
      }
      const metrics = (req.body as { metrics?: Record<string, unknown> })['metrics'] || {};
      const summary = await generateExecutiveReportSummary({
        businessName: ctx.business.name,
        industry: ctx.business.industry,
        currency: ctx.business.currency,
        metrics,
      });
      await db
        .update(businesses)
        .set({ aiCallsUsed: ctx.business.aiCallsUsed + 1 })
        .where(eq(businesses.id, ctx.business.id));
      res.json({ summary });
    } catch (error) {
      console.error('AI report summary error:', error);
      res.status(500).json({ error: 'Failed to summarize report' });
    }
  });

  // ---------------- SUBSCRIPTION & DEMO BILLING ----------------
  router.get('/b/:businessId/subscription', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const history = await db
        .select()
        .from(billingHistory)
        .where(eq(billingHistory.businessId, ctx.business.id))
        .orderBy(desc(billingHistory.createdAt));

      const expiry = computeExpiryReminder(
        ctx.business.subscriptionExpiresAt,
        ctx.business.subscriptionStatus,
      );

      res.json({
        plan: ctx.business.plan,
        billingCycle: ctx.business.billingCycle,
        subscriptionStatus: ctx.business.subscriptionStatus,
        trialEndsAt: ctx.business.trialEndsAt,
        subscriptionExpiresAt: ctx.business.subscriptionExpiresAt,
        autoRenew: ctx.business.autoRenew,
        billingMode: ctx.business.billingMode || 'demo',
        isDemo: true,
        daysUntilExpiry: expiry.daysUntilExpiry,
        expiryReminder: expiry.expiryReminder,
        reminderMessage: expiry.reminderMessage,
        aiCallsUsed: ctx.business.aiCallsUsed,
        aiCallsLimit: ctx.business.aiCallsLimit,
        history,
      });
    } catch (error) {
      console.error('GET subscription error:', error);
      res.status(500).json({ error: 'Failed to load subscription details' });
    }
  });

  router.post('/b/:businessId/subscription/change', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'owner');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;

      // Safeguard: never accept real payment card/PIN fields
      if (
        b['cardNumber'] !== undefined ||
        b['cvv'] !== undefined ||
        b['upiPin'] !== undefined ||
        b['bankPassword'] !== undefined
      ) {
        res.status(400).json({ error: 'Demo mode never collects real payment credentials.' });
        return;
      }

      const action = String(b['action'] || 'change');

      if (action === 'toggle_auto_renew') {
        const nextAutoRenew = Boolean(b['autoRenew']);
        const [updated] = await db
          .update(businesses)
          .set({ autoRenew: nextAutoRenew })
          .where(eq(businesses.id, ctx.business.id))
          .returning();
        res.json({ success: true, business: updated });
        return;
      }

      if (action === 'cancel') {
        const [updated] = await db
          .update(businesses)
          .set({ subscriptionStatus: 'canceled', autoRenew: false })
          .where(eq(businesses.id, ctx.business.id))
          .returning();
        const [tx] = await db
          .insert(billingHistory)
          .values({
            businessId: ctx.business.id,
            plan: ctx.business.plan,
            billingCycle: ctx.business.billingCycle,
            amount: 0,
            status: 'Canceled',
            isDemo: true,
            paymentMethod: 'None',
            transactionRef: `DEMO-CAN-${Date.now().toString(36).toUpperCase().slice(-6)}`,
            invoiceNumber: `DEMO-INV-${Date.now().toString(36).toUpperCase().slice(-6)}`,
            actionType: 'cancellation',
            failureReason: '',
            description: '[DEMO] Subscription canceled by workspace owner.',
          })
          .returning();
        await writeAuditLog({
          businessId: ctx.business.id,
          actorEmail: ctx.user.email,
          actorRole: 'owner',
          action: 'DEMO_CANCEL_SUBSCRIPTION',
          targetType: 'subscription',
          targetId: ctx.business.plan,
        });
        res.json({ success: true, business: updated, transaction: tx });
        return;
      }

      const targetPlanId = (String(b['plan'] || ctx.business.plan) as SubscriptionPlanId);
      const nextPlan = SUBSCRIPTION_PLANS.find((p) => p.id === targetPlanId) || SUBSCRIPTION_PLANS[0];
      const nextCycle: 'monthly' | 'annual' = b['billingCycle'] === 'annual' ? 'annual' : 'monthly';
      const paymentMethod = (String(b['paymentMethod'] || 'Card') as SimulatedPaymentMethod);
      const simulatedPreset = String(b['simulatedPreset'] || '');
      const simulateOutcome = b['simulateOutcome'] === 'failure' ? 'failure' : 'success';
      const failureReason = String(b['failureReason'] || '');
      const actionType = classifySubscriptionAction({
        currentPlan: ctx.business.plan,
        currentStatus: ctx.business.subscriptionStatus,
        targetPlan: nextPlan.id,
        requestedAction: action,
      });

      const checkout = await billingGateway.processSubscriptionCheckout({
        businessId: ctx.business.id,
        planId: nextPlan.id,
        billingCycle: nextCycle,
        actionType,
        paymentMethod,
        simulatedPreset,
        simulateOutcome,
        failureReason,
      });

      const methodNote = simulatedPreset ? `${checkout.paymentMethod} (${simulatedPreset})` : checkout.paymentMethod;

      if (!checkout.success) {
        const [updated] = await db
          .update(businesses)
          .set({ subscriptionStatus: 'past_due' })
          .where(eq(businesses.id, ctx.business.id))
          .returning();

        const [tx] = await db
          .insert(billingHistory)
          .values({
            businessId: ctx.business.id,
            plan: nextPlan.id,
            billingCycle: nextCycle,
            amount: checkout.amount,
            status: 'Failed',
            isDemo: true,
            paymentMethod: methodNote,
            transactionRef: checkout.transactionRef,
            invoiceNumber: checkout.invoiceNumber,
            actionType,
            failureReason: checkout.failureReason,
            description: `[DEMO] Failed ${actionType} to ${nextPlan.name} (${nextCycle}) via ${checkout.paymentMethod}`,
          })
          .returning();

        await db.insert(notifications).values({
          businessId: ctx.business.id,
          title: 'DEMO Payment Failed',
          message: `${checkout.failureReason} (Ref: ${checkout.transactionRef})`,
          category: 'Billing',
        });

        await writeAuditLog({
          businessId: ctx.business.id,
          actorEmail: ctx.user.email,
          actorRole: 'owner',
          action: 'DEMO_SUBSCRIPTION_PAYMENT_FAILED',
          targetType: 'subscription',
          targetId: checkout.transactionRef,
        });

        res.json({ success: false, business: updated, transaction: tx, checkout });
        return;
      }

      const [updated] = await db
        .update(businesses)
        .set({
          plan: nextPlan.id,
          billingCycle: nextCycle,
          subscriptionStatus: 'active',
          subscriptionExpiresAt: checkout.nextExpiresAt,
          autoRenew: b['autoRenew'] !== undefined ? Boolean(b['autoRenew']) : true,
          billingMode: 'demo',
          aiCallsLimit: nextPlan.limits.aiCallsPerMonth,
        })
        .where(eq(businesses.id, ctx.business.id))
        .returning();

      const [tx] = await db
        .insert(billingHistory)
        .values({
          businessId: ctx.business.id,
          plan: nextPlan.id,
          billingCycle: nextCycle,
          amount: checkout.amount,
          status: 'Paid',
          isDemo: true,
          paymentMethod: methodNote,
          transactionRef: checkout.transactionRef,
          invoiceNumber: checkout.invoiceNumber,
          actionType,
          failureReason: '',
          description: `[DEMO] ${actionType.charAt(0).toUpperCase() + actionType.slice(1)} to ${nextPlan.name} (${nextCycle}) via ${checkout.paymentMethod}`,
        })
        .returning();

      await db.insert(notifications).values({
        businessId: ctx.business.id,
        title: `DEMO Plan ${actionType === 'renewal' ? 'Renewed' : 'Updated'}`,
        message: `${ctx.business.name} is now active on ${nextPlan.name} (${nextCycle}) in Demo Mode. Ref: ${checkout.transactionRef}`,
        category: 'Billing',
      });

      await writeAuditLog({
        businessId: ctx.business.id,
        actorEmail: ctx.user.email,
        actorRole: 'owner',
        action: `DEMO_SUBSCRIPTION_${actionType.toUpperCase()}`,
        targetType: 'subscription',
        targetId: `${nextPlan.id}:${checkout.transactionRef}`,
      });

      res.json({ success: true, business: updated, transaction: tx, checkout });
    } catch (error) {
      console.error('POST subscription change error:', error);
      res.status(500).json({ error: 'Failed to process demo subscription change' });
    }
  });

  router.post('/b/:businessId/subscription/simulate-expiry', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'owner');
      if (!ctx) return;
      const { preset } = req.body as { preset?: 'expiring_soon' | 'expired' | 'active_30d' };
      let nextExpires = new Date(Date.now() + 30 * 86400000);
      let nextStatus = 'active';
      if (preset === 'expiring_soon') {
        nextExpires = new Date(Date.now() + 2 * 86400000);
        nextStatus = 'active';
      } else if (preset === 'expired') {
        nextExpires = new Date(Date.now() - 2 * 86400000);
        nextStatus = 'expired';
      }

      const [updated] = await db
        .update(businesses)
        .set({
          subscriptionExpiresAt: nextExpires,
          subscriptionStatus: nextStatus,
        })
        .where(eq(businesses.id, ctx.business.id))
        .returning();

      if (preset === 'expiring_soon' || preset === 'expired') {
        await db.insert(notifications).values({
          businessId: ctx.business.id,
          title: preset === 'expired' ? 'DEMO Subscription Expired' : 'DEMO Subscription Expiring in 2 Days',
          message:
            preset === 'expired'
              ? 'Your simulated DEMO subscription has expired. Open Subscription & Billing to renew.'
              : 'Your simulated DEMO subscription expires in 2 days. Renew in Demo Checkout.',
          category: 'Billing',
        });
      }

      res.json({ business: updated });
    } catch (error) {
      console.error('Simulate expiry error:', error);
      res.status(500).json({ error: 'Failed to simulate expiry state' });
    }
  });

  // ---------------- SUPPORT TICKETS & AUDIT LOGS ----------------
  router.get('/b/:businessId/audit-logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'admin');
      if (!ctx) return;
      const rows = await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.businessId, ctx.business.id))
        .orderBy(desc(auditLogs.createdAt));
      res.json({ logs: rows.slice(0, 50) });
    } catch (error) {
      console.error('GET audit logs error:', error);
      res.status(500).json({ error: 'Failed to load audit logs' });
    }
  });

  router.post('/b/:businessId/support-tickets', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveTenant(req, res, 'staff');
      if (!ctx) return;
      const b = req.body as Record<string, unknown>;
      const [created] = await db
        .insert(supportTickets)
        .values({
          businessId: ctx.business.id,
          businessName: ctx.business.name,
          requesterEmail: ctx.user.email,
          subject: String(b['subject'] || 'Support Request'),
          message: String(b['message'] || ''),
          priority: String(b['priority'] || 'Medium'),
        })
        .returning();
      res.status(201).json({ ticket: created });
    } catch (error) {
      console.error('POST support ticket error:', error);
      res.status(500).json({ error: 'Failed to submit support ticket' });
    }
  });

  // ---------------- CUSTOMER PORTAL (STRICTLY CUSTOMER-SCOPED) ----------------
  router.post('/portal/login', async (req, res) => {
    try {
      const { portalCode, email, pin } = req.body as {
        portalCode?: string;
        email?: string;
        pin?: string;
      };
      if (!portalCode || !email || !pin) {
        res.status(400).json({ error: 'Portal code, email, and PIN are required.' });
        return;
      }

      const [biz] = await db
        .select()
        .from(businesses)
        .where(eq(businesses.portalCode, portalCode.trim().toUpperCase()));
      if (!biz || !biz.privacySettings.allowCustomerPortal) {
        res.status(404).json({ error: 'Workspace portal not found or disabled.' });
        return;
      }

      const [cust] = await db
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.businessId, biz.id),
            eq(customers.email, email.trim().toLowerCase()),
            eq(customers.portalPin, pin.trim()),
          ),
        );
      if (!cust) {
        res.status(401).json({ error: 'Invalid customer email or PIN for this business portal.' });
        return;
      }

      const token = signPortalToken({ businessId: biz.id, customerId: cust.id, email: cust.email });
      res.json({ token, businessName: biz.name, currency: biz.currency, customer: cust });
    } catch (error) {
      console.error('Portal login error:', error);
      res.status(500).json({ error: 'Portal sign-in failed' });
    }
  });

  router.get('/portal/me', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const session = verifyPortalToken(token);
      if (!session) {
        res.status(401).json({ error: 'Invalid or expired customer portal session' });
        return;
      }

      const [biz] = await db.select().from(businesses).where(eq(businesses.id, session.businessId));
      const [cust] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.id, session.customerId), eq(customers.businessId, session.businessId)));
      if (!biz || !cust) {
        res.status(404).json({ error: 'Portal account not found' });
        return;
      }

      const [appts, invs, pmts, comms] = await Promise.all([
        db.select().from(appointments).where(and(eq(appointments.businessId, biz.id), eq(appointments.customerName, cust.name))),
        db.select().from(invoices).where(and(eq(invoices.businessId, biz.id), eq(invoices.customerName, cust.name))).orderBy(desc(invoices.createdAt)),
        db.select().from(payments).where(and(eq(payments.businessId, biz.id), eq(payments.customerName, cust.name))).orderBy(desc(payments.createdAt)),
        db.select().from(communications).where(and(eq(communications.businessId, biz.id), eq(communications.customerName, cust.name))),
      ]);

      res.json({
        business: {
          name: biz.name,
          currency: biz.currency,
          email: biz.email,
          phone: biz.phone,
          address: biz.address,
          billingMode: biz.billingMode || 'demo',
        },
        customer: cust,
        appointments: appts,
        invoices: invs,
        payments: pmts,
        communications: comms,
      });
    } catch (error) {
      console.error('GET portal me error:', error);
      res.status(500).json({ error: 'Failed to load portal data' });
    }
  });

  router.post('/portal/demo-pay', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const session = verifyPortalToken(token);
      if (!session) {
        res.status(401).json({ error: 'Unauthorized customer portal session' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      if (
        body['cardNumber'] !== undefined ||
        body['cvv'] !== undefined ||
        body['upiPin'] !== undefined ||
        body['bankPassword'] !== undefined
      ) {
        res.status(400).json({ error: 'Demo mode never collects real payment credentials.' });
        return;
      }

      const invoiceId = Number(body['invoiceId']);
      const paymentMethod = (String(body['paymentMethod'] || 'UPI') as 'UPI' | 'Card' | 'Net Banking');
      const simulatedPreset = String(body['simulatedPreset'] || '');
      const simulateOutcome = body['simulateOutcome'] === 'failure' ? 'failure' : 'success';
      const failureReason = String(body['failureReason'] || '');

      const [cust] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.id, session.customerId), eq(customers.businessId, session.businessId)));
      const [inv] = await db
        .select()
        .from(invoices)
        .where(and(eq(invoices.id, invoiceId), eq(invoices.businessId, session.businessId)));

      if (!cust || !inv || inv.customerName !== cust.name) {
        res.status(404).json({ error: 'Invoice not found for your account.' });
        return;
      }
      if (inv.status === 'Paid') {
        res.status(400).json({ error: 'This invoice is already marked Paid.' });
        return;
      }

      const checkout = await billingGateway.processPortalInvoicePayment({
        businessId: session.businessId,
        customerId: cust.id,
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        amount: inv.total,
        paymentMethod,
        simulatedPreset,
        simulateOutcome,
        failureReason,
      });

      const methodLabel = simulatedPreset ? `${checkout.paymentMethod} (${simulatedPreset})` : checkout.paymentMethod;
      const [pmt] = await db
        .insert(payments)
        .values({
          businessId: session.businessId,
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerId: cust.id,
          customerName: cust.name,
          amount: inv.total,
          method: methodLabel,
          status: checkout.status,
          reference: checkout.transactionRef,
          isDemo: true,
          failureReason: checkout.failureReason,
          paidAt: new Date().toISOString().slice(0, 10),
        })
        .returning();

      let updatedInvoice = inv;
      if (checkout.success) {
        const [uInv] = await db
          .update(invoices)
          .set({ status: 'Paid' })
          .where(eq(invoices.id, inv.id))
          .returning();
        updatedInvoice = uInv;

        await db.insert(notifications).values({
          businessId: session.businessId,
          title: `DEMO Portal Payment Received (${inv.invoiceNumber})`,
          message: `${cust.name} completed a simulated ${checkout.paymentMethod} payment (${checkout.transactionRef}).`,
          category: 'Billing',
        });
      }

      res.json({
        success: checkout.success,
        payment: pmt,
        invoice: updatedInvoice,
        checkout,
      });
    } catch (error) {
      console.error('POST portal demo-pay error:', error);
      res.status(500).json({ error: 'Failed to process demo portal payment' });
    }
  });

  router.patch('/portal/me', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const session = verifyPortalToken(token);
      if (!session) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { phone, company } = req.body as { phone?: string; company?: string };
      const [updated] = await db
        .update(customers)
        .set({
          ...(phone !== undefined ? { phone: String(phone) } : {}),
          ...(company !== undefined ? { company: String(company) } : {}),
        })
        .where(and(eq(customers.id, session.customerId), eq(customers.businessId, session.businessId)))
        .returning();
      res.json({ customer: updated });
    } catch (error) {
      console.error('PATCH portal me error:', error);
      res.status(500).json({ error: 'Failed to update customer profile' });
    }
  });

  router.post('/portal/enquiries', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const session = verifyPortalToken(token);
      if (!session) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const [cust] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.id, session.customerId), eq(customers.businessId, session.businessId)));
      if (!cust) {
        res.status(404).json({ error: 'Customer not found' });
        return;
      }

      const { subject, message } = req.body as { subject?: string; message?: string };
      const [comm] = await db
        .insert(communications)
        .values({
          businessId: session.businessId,
          customerId: cust.id,
          customerName: cust.name,
          channel: 'Portal',
          direction: 'Inbound',
          subject: String(subject || 'Customer Portal Enquiry'),
          body: String(message || ''),
          createdBy: cust.email,
        })
        .returning();

      await db.insert(notifications).values({
        businessId: session.businessId,
        title: `Portal Enquiry from ${cust.name}`,
        message: String(subject || 'New customer message'),
        category: 'Portal',
      });

      res.status(201).json({ enquiry: comm });
    } catch (error) {
      console.error('POST portal enquiry error:', error);
      res.status(500).json({ error: 'Failed to submit enquiry' });
    }
  });

  // ---------------- PLATFORM OWNER ADMIN CONSOLE ----------------
  router.get('/admin/overview', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({
        uid: req.user!.uid,
        email: req.user!.email || '',
      });
      if (!dbUser.isPlatformOwner) {
        res.status(403).json({ error: 'Forbidden: Platform Owner privileges required.' });
        return;
      }

      const justification = String(req.query['justification'] || 'Routine platform health & telemetry review');
      await writeAuditLog({
        actorEmail: dbUser.email,
        actorRole: 'platform_owner',
        action: 'ADMIN_OVERVIEW_ACCESS',
        targetType: 'platform',
        justification,
      });

      const [allUsers, allBiz, allBilling, allRuns, allTickets, allAnns, allLogs] = await Promise.all([
        db.select({ id: users.id, email: users.email, fullName: users.fullName, createdAt: users.createdAt }).from(users),
        db.select().from(businesses).orderBy(desc(businesses.createdAt)),
        db.select().from(billingHistory).orderBy(desc(billingHistory.createdAt)),
        db.select().from(automationRuns),
        db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt)),
        db.select().from(platformAnnouncements).orderBy(desc(platformAnnouncements.createdAt)),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)),
      ]);

      const bizNameMap = new Map(allBiz.map((b) => [b.id, b.name]));

      // CRITICAL: Demo billing transactions and demo subscriptions MUST NEVER be counted as real revenue.
      const realRevenue = 0;

      const demoSuccessfulVolume = allBilling
        .filter((tx) => tx.status === 'Paid')
        .reduce((sum, tx) => sum + (tx.amount || 0), 0);
      const demoFailedCount = allBilling.filter((tx) => tx.status === 'Failed').length;

      res.json({
        stats: {
          totalUsers: allUsers.length,
          totalBusinesses: allBiz.length,
          activeBusinesses: allBiz.filter((b) => b.status === 'active').length,
          inactiveBusinesses: allBiz.filter((b) => b.status !== 'active').length,
          realRevenue,
          billingMode: 'demo',
          totalAiCalls: allBiz.reduce((s, b) => s + b.aiCallsUsed, 0),
          totalAutomationRuns: allRuns.length,
          openTickets: allTickets.filter((t) => t.status !== 'Resolved').length,
        },
        demoStats: {
          activeDemoSubscriptions: allBiz.filter((b) => b.subscriptionStatus === 'active').length,
          expiringOrPastDueCount: allBiz.filter((b) => {
            const rem = computeExpiryReminder(b.subscriptionExpiresAt, b.subscriptionStatus);
            return rem.expiryReminder === 'expiring_soon' || rem.expiryReminder === 'expired' || rem.expiryReminder === 'past_due';
          }).length,
          canceledDemoSubscriptions: allBiz.filter((b) => b.subscriptionStatus === 'canceled').length,
          demoTransactionCount: allBilling.length,
          demoSuccessfulVolume,
          demoFailedCount,
        },
        businesses: allBiz.map((b) => ({
          id: b.id,
          name: b.name,
          industry: b.industry,
          plan: b.plan,
          subscriptionStatus: b.subscriptionStatus,
          status: b.status,
          aiCallsUsed: b.aiCallsUsed,
          aiCallsLimit: b.aiCallsLimit,
          activeModulesCount: b.activeModules.length,
          createdAt: b.createdAt,
        })),
        demoSubscriptions: allBiz.map((b) => {
          const rem = computeExpiryReminder(b.subscriptionExpiresAt, b.subscriptionStatus);
          return {
            businessId: b.id,
            businessName: b.name,
            plan: b.plan,
            billingCycle: b.billingCycle,
            subscriptionStatus: b.subscriptionStatus,
            subscriptionExpiresAt: b.subscriptionExpiresAt,
            autoRenew: b.autoRenew,
            isDemo: true,
            expiryReminder: rem.expiryReminder,
            daysUntilExpiry: rem.daysUntilExpiry,
          };
        }),
        demoTransactions: allBilling.slice(0, 60).map((tx) => ({
          ...tx,
          isDemo: true,
          businessName: bizNameMap.get(tx.businessId) || `Workspace #${tx.businessId}`,
        })),
        tickets: allTickets,
        announcements: allAnns,
        recentAuditLogs: allLogs.slice(0, 30),
      });
    } catch (error) {
      console.error('GET admin overview error:', error);
      res.status(500).json({ error: 'Failed to load platform admin overview' });
    }
  });

  router.post('/admin/announcements', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({ uid: req.user!.uid, email: req.user!.email || '' });
      if (!dbUser.isPlatformOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const { title, message, severity } = req.body as { title?: string; message?: string; severity?: string };
      const [created] = await db
        .insert(platformAnnouncements)
        .values({
          title: String(title || 'Announcement'),
          message: String(message || ''),
          severity: String(severity || 'info'),
          createdBy: dbUser.email,
        })
        .returning();
      res.status(201).json({ announcement: created });
    } catch (error) {
      console.error('POST announcement error:', error);
      res.status(500).json({ error: 'Failed to publish announcement' });
    }
  });

  router.patch('/admin/businesses/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({ uid: req.user!.uid, email: req.user!.email || '' });
      if (!dbUser.isPlatformOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const id = Number(req.params['id']);
      const { status, justification } = req.body as { status?: string; justification?: string };
      const [updated] = await db
        .update(businesses)
        .set({ status: String(status || 'active') })
        .where(eq(businesses.id, id))
        .returning();
      await writeAuditLog({
        businessId: id,
        actorEmail: dbUser.email,
        actorRole: 'platform_owner',
        action: `ADMIN_SET_BUSINESS_${String(status).toUpperCase()}`,
        targetType: 'business',
        targetId: String(id),
        justification: justification || 'Platform governance update',
      });
      res.json({ business: updated });
    } catch (error) {
      console.error('PATCH admin business status error:', error);
      res.status(500).json({ error: 'Failed to update business status' });
    }
  });

  router.patch('/admin/tickets/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await getOrCreateUser({ uid: req.user!.uid, email: req.user!.email || '' });
      if (!dbUser.isPlatformOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const id = Number(req.params['id']);
      const { status } = req.body as { status?: string };
      const [updated] = await db
        .update(supportTickets)
        .set({ status: String(status || 'Resolved') })
        .where(eq(supportTickets.id, id))
        .returning();
      res.json({ ticket: updated });
    } catch (error) {
      console.error('PATCH admin ticket error:', error);
      res.status(500).json({ error: 'Failed to update support ticket' });
    }
  });

  return router;
}
