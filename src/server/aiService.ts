import { GoogleGenAI, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AssistantActionProposal {
  actionType: 'create_task' | 'create_appointment' | 'draft_email' | 'create_automation' | 'none';
  title: string;
  summary: string;
  payload: Record<string, string>;
}

export interface AssistantChatResult {
  reply: string;
  proposal: AssistantActionProposal | null;
}

export async function runBusinessAssistantChat(params: {
  businessName: string;
  industry: string;
  currency: string;
  userRole: string;
  prompt: string;
  contextSnapshot: Record<string, unknown>;
}): Promise<AssistantChatResult> {
  const ai = getAiClient();
  const systemInstruction = `You are BizFlow AI, an executive business operations assistant for "${params.businessName}" (Industry: ${params.industry}, Currency: ${params.currency}).
The current user's role is "${params.userRole}".
Strict permission rule: If userRole is "staff", do NOT reveal aggregate company profit/billing totals or sensitive owner-only financial metrics; focus on tasks, appointments, stock, and customer support.
Analyze the live business snapshot provided and answer concisely with actionable recommendations.
If the user asks you to create a task, schedule an appointment, draft a customer email, or create an automation workflow, set proposal.actionType to the matching type and fill proposal.payload so the user can review and confirm before execution. Otherwise set proposal.actionType to "none".`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Live Business Data Snapshot:\n${JSON.stringify(params.contextSnapshot)}\n\nUser Request:\n${params.prompt}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: 'Clear, helpful analysis, summary, or draft response grounded in the business data.',
          },
          proposal: {
            type: Type.OBJECT,
            properties: {
              actionType: {
                type: Type.STRING,
                description: 'One of: create_task, create_appointment, draft_email, create_automation, none',
              },
              title: { type: Type.STRING, description: 'Short label for the proposed action.' },
              summary: { type: Type.STRING, description: 'One-sentence description of what will happen on confirmation.' },
              payload: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  priority: { type: Type.STRING },
                  dueDate: { type: Type.STRING },
                  customerName: { type: Type.STRING },
                  timeSlot: { type: Type.STRING },
                  subject: { type: Type.STRING },
                  body: { type: Type.STRING },
                  triggerType: { type: Type.STRING },
                  conditionField: { type: Type.STRING },
                  conditionValue: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as {
    reply?: string;
    proposal?: AssistantActionProposal;
  };

  const proposal =
    parsed.proposal && parsed.proposal.actionType && parsed.proposal.actionType !== 'none'
      ? parsed.proposal
      : null;

  return {
    reply: parsed.reply || 'Unable to generate an answer right now.',
    proposal,
  };
}

export async function generateAutomationProposalFromNL(
  businessName: string,
  description: string,
) {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Business: ${businessName}\nAutomation request: ${description}`,
    config: {
      systemInstruction: `Convert the user's natural language automation request into a structured BizFlow workflow rule.
Valid triggerType values: lead.created, invoice.overdue, inventory.low_stock, appointment.created, payment.received, customer.created, schedule.daily.
Valid conditionOp values: equals, not_equals, contains, gte, lte.
Valid actionType values: create_task, send_notification, create_reminder, log_communication, update_status.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          triggerType: { type: Type.STRING },
          conditionField: { type: Type.STRING },
          conditionOp: { type: Type.STRING },
          conditionValue: { type: Type.STRING },
          actionType: { type: Type.STRING },
          actionTitle: { type: Type.STRING },
          actionMessage: { type: Type.STRING },
        },
      },
    },
  });

  return JSON.parse(response.text || '{}') as {
    name: string;
    description: string;
    triggerType: string;
    conditionField: string;
    conditionOp: string;
    conditionValue: string;
    actionType: string;
    actionTitle: string;
    actionMessage: string;
  };
}

export async function generateExecutiveReportSummary(params: {
  businessName: string;
  industry: string;
  currency: string;
  metrics: Record<string, unknown>;
}) {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate an executive performance brief for ${params.businessName} (${params.industry}, currency ${params.currency}) based on these metrics:\n${JSON.stringify(params.metrics)}`,
    config: {
      systemInstruction:
        'Write a crisp 3-paragraph executive summary highlighting revenue momentum, operational risks (overdue invoices, low stock, pipeline bottlenecks), and 3 concrete next actions. Plain prose, no markdown code blocks.',
    },
  });
  return response.text || 'Summary unavailable.';
}
