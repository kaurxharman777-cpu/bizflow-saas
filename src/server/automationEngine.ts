import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  automationRuns,
  automations,
  communications,
  invoices,
  leads,
  notifications,
  tasks,
} from '../db/schema.ts';

export interface TriggerPayload {
  businessId: number;
  triggerType: string;
  entityId?: string | number;
  data: Record<string, unknown>;
}

function evaluateCondition(
  field: string,
  op: string,
  expected: string,
  data: Record<string, unknown>,
): boolean {
  if (!field || !expected) return true;
  const rawVal = data[field];
  if (rawVal === undefined || rawVal === null) return false;
  const strVal = String(rawVal).toLowerCase();
  const strExp = expected.toLowerCase();
  const numVal = Number(rawVal);
  const numExp = Number(expected);

  switch (op) {
    case 'equals':
      return strVal === strExp;
    case 'not_equals':
      return strVal !== strExp;
    case 'contains':
      return strVal.includes(strExp);
    case 'gte':
      return !Number.isNaN(numVal) && !Number.isNaN(numExp) && numVal >= numExp;
    case 'lte':
      return !Number.isNaN(numVal) && !Number.isNaN(numExp) && numVal <= numExp;
    default:
      return true;
  }
}

export async function dispatchAutomationTrigger(payload: TriggerPayload): Promise<number> {
  const activeRules = await db
    .select()
    .from(automations)
    .where(
      and(
        eq(automations.businessId, payload.businessId),
        eq(automations.triggerType, payload.triggerType),
        eq(automations.isActive, true),
      ),
    );

  let executedCount = 0;

  for (const rule of activeRules) {
    const dedupeKey = `${rule.id}:${payload.triggerType}:${payload.entityId ?? 'manual'}:${new Date().toISOString().slice(0, 13)}`;
    if (payload.entityId !== undefined) {
      const existing = await db
        .select({ id: automationRuns.id })
        .from(automationRuns)
        .where(
          and(
            eq(automationRuns.businessId, payload.businessId),
            eq(automationRuns.dedupeKey, dedupeKey),
          ),
        );
      if (existing.length > 0) {
        continue;
      }
    }

    const matched = evaluateCondition(
      rule.conditionField,
      rule.conditionOp,
      rule.conditionValue,
      payload.data,
    );

    if (!matched) {
      await db.insert(automationRuns).values({
        businessId: payload.businessId,
        automationId: rule.id,
        automationName: rule.name,
        triggerEvent: payload.triggerType,
        dedupeKey,
        status: 'skipped',
        resultSummary: `Condition ${rule.conditionField} ${rule.conditionOp} ${rule.conditionValue} not met.`,
      });
      continue;
    }

    try {
      const summaries: string[] = [];
      const today = new Date().toISOString().slice(0, 10);

      for (const action of rule.actions) {
        if (action.type === 'create_task') {
          const title = action.params['title'] || `Follow up: ${rule.name}`;
          await db.insert(tasks).values({
            businessId: payload.businessId,
            title,
            description: `Automatically created by workflow "${rule.name}".`,
            priority: action.params['priority'] || 'High',
            status: 'Todo',
            dueDate: today,
            assignedTo: action.params['assignedTo'] || 'Operations Team',
          });
          summaries.push(`Created task "${title}"`);
        } else if (action.type === 'send_notification' || action.type === 'create_reminder') {
          const title = action.params['title'] || rule.name;
          const message =
            action.params['message'] ||
            `Triggered by ${payload.triggerType} (${JSON.stringify(payload.data).slice(0, 120)})`;
          await db.insert(notifications).values({
            businessId: payload.businessId,
            title,
            message,
            category: 'Automation',
          });
          summaries.push(`Sent notification "${title}"`);
        } else if (action.type === 'log_communication') {
          await db.insert(communications).values({
            businessId: payload.businessId,
            customerName: String(payload.data['customerName'] || payload.data['name'] || 'Customer'),
            channel: 'Email',
            direction: 'Outbound',
            subject: action.params['subject'] || `Automated message: ${rule.name}`,
            body: action.params['body'] || 'Automated follow-up message dispatched.',
            createdBy: 'Automation Engine',
          });
          summaries.push('Logged outbound communication');
        } else if (action.type === 'update_status' && payload.entityId) {
          const nextStatus = action.params['status'] || 'Contacted';
          const entityIdNum = Number(payload.entityId);
          if (payload.triggerType.startsWith('lead.') && !Number.isNaN(entityIdNum)) {
            await db
              .update(leads)
              .set({ status: nextStatus })
              .where(and(eq(leads.id, entityIdNum), eq(leads.businessId, payload.businessId)));
            summaries.push(`Updated lead status to ${nextStatus}`);
          } else if (payload.triggerType.startsWith('invoice.') && !Number.isNaN(entityIdNum)) {
            await db
              .update(invoices)
              .set({ status: nextStatus })
              .where(and(eq(invoices.id, entityIdNum), eq(invoices.businessId, payload.businessId)));
            summaries.push(`Updated invoice status to ${nextStatus}`);
          }
        }
      }

      await db.insert(automationRuns).values({
        businessId: payload.businessId,
        automationId: rule.id,
        automationName: rule.name,
        triggerEvent: payload.triggerType,
        dedupeKey,
        status: 'success',
        resultSummary: summaries.length ? summaries.join('; ') : 'Executed workflow with 0 actions.',
      });

      await db
        .update(automations)
        .set({ runCount: rule.runCount + 1, lastRunAt: new Date() })
        .where(eq(automations.id, rule.id));

      executedCount++;
    } catch (err) {
      console.error('Automation execution failed:', err);
      await db.insert(automationRuns).values({
        businessId: payload.businessId,
        automationId: rule.id,
        automationName: rule.name,
        triggerEvent: payload.triggerType,
        dedupeKey,
        status: 'failed',
        resultSummary: err instanceof Error ? err.message : 'Execution error',
      });
    }
  }

  return executedCount;
}
