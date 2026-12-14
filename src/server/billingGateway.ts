import { PLAN_RANK, SUBSCRIPTION_PLANS, type SubscriptionPlanId } from '../shared/catalog.ts';

export type SimulatedPaymentMethod = 'UPI' | 'Card' | 'Net Banking' | 'None';
export type SubscriptionActionType =
  | 'upgrade'
  | 'downgrade'
  | 'renewal'
  | 'activation'
  | 'cancellation'
  | 'trial';

export interface BillingCheckoutInput {
  businessId: number;
  planId: SubscriptionPlanId;
  billingCycle: 'monthly' | 'annual';
  actionType: SubscriptionActionType;
  paymentMethod: SimulatedPaymentMethod;
  simulatedPreset?: string;
  simulateOutcome?: 'success' | 'failure';
  failureReason?: string;
}

export interface BillingCheckoutResult {
  success: boolean;
  isDemo: boolean;
  provider: string;
  transactionRef: string;
  invoiceNumber: string;
  amount: number;
  status: 'Paid' | 'Failed';
  paymentMethod: SimulatedPaymentMethod;
  failureReason: string;
  nextExpiresAt: Date;
}

export interface PortalInvoiceCheckoutInput {
  businessId: number;
  customerId: number;
  invoiceId: number;
  invoiceNumber: string;
  amount: number;
  paymentMethod: Exclude<SimulatedPaymentMethod, 'None'>;
  simulatedPreset?: string;
  simulateOutcome?: 'success' | 'failure';
  failureReason?: string;
}

export interface PortalInvoiceCheckoutResult {
  success: boolean;
  isDemo: boolean;
  provider: string;
  transactionRef: string;
  amount: number;
  status: 'Completed' | 'Failed';
  paymentMethod: Exclude<SimulatedPaymentMethod, 'None'>;
  failureReason: string;
}

/**
 * Modular payment gateway contract.
 * Replace or extend with PaytmGatewayAdapter / RazorpayGatewayAdapter / StripeGatewayAdapter
 * in the future without altering route orchestration or frontend checkout state machines.
 */
export interface PaymentGatewayAdapter {
  readonly providerName: string;
  readonly isDemoMode: boolean;
  calculatePlanAmount(planId: SubscriptionPlanId, billingCycle: 'monthly' | 'annual'): number;
  processSubscriptionCheckout(input: BillingCheckoutInput): Promise<BillingCheckoutResult>;
  processPortalInvoicePayment(input: PortalInvoiceCheckoutInput): Promise<PortalInvoiceCheckoutResult>;
}

function generateDemoRef(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `DEMO-${prefix}-${stamp}${rand}`;
}

export class DemoPaymentGateway implements PaymentGatewayAdapter {
  readonly providerName = 'demo_gateway';
  readonly isDemoMode = true;

  calculatePlanAmount(planId: SubscriptionPlanId, billingCycle: 'monthly' | 'annual'): number {
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[0];
    return billingCycle === 'annual' ? plan.annualPrice * 12 : plan.monthlyPrice;
  }

  async processSubscriptionCheckout(input: BillingCheckoutInput): Promise<BillingCheckoutResult> {
    const amount = this.calculatePlanAmount(input.planId, input.billingCycle);
    const shouldFail = input.simulateOutcome === 'failure' && amount > 0;
    const transactionRef = generateDemoRef('TXN');
    const invoiceNumber = generateDemoRef('INV');
    const days = input.billingCycle === 'annual' ? 365 : 30;
    const nextExpiresAt = new Date(Date.now() + days * 86400000);

    if (shouldFail) {
      return {
        success: false,
        isDemo: true,
        provider: this.providerName,
        transactionRef,
        invoiceNumber,
        amount,
        status: 'Failed',
        paymentMethod: input.paymentMethod,
        failureReason: input.failureReason || 'Simulated payment authorization declined in Demo Mode.',
        nextExpiresAt,
      };
    }

    return {
      success: true,
      isDemo: true,
      provider: this.providerName,
      transactionRef,
      invoiceNumber,
      amount,
      status: 'Paid',
      paymentMethod: amount === 0 ? 'None' : input.paymentMethod,
      failureReason: '',
      nextExpiresAt,
    };
  }

  async processPortalInvoicePayment(input: PortalInvoiceCheckoutInput): Promise<PortalInvoiceCheckoutResult> {
    const shouldFail = input.simulateOutcome === 'failure';
    const transactionRef = generateDemoRef('PTX');

    if (shouldFail) {
      return {
        success: false,
        isDemo: true,
        provider: this.providerName,
        transactionRef,
        amount: input.amount,
        status: 'Failed',
        paymentMethod: input.paymentMethod,
        failureReason: input.failureReason || 'Simulated customer payment declined in Demo Mode.',
      };
    }

    return {
      success: true,
      isDemo: true,
      provider: this.providerName,
      transactionRef,
      amount: input.amount,
      status: 'Completed',
      paymentMethod: input.paymentMethod,
      failureReason: '',
    };
  }
}

// Active gateway instance — swap implementation here when integrating Paytm or another real provider.
export const billingGateway: PaymentGatewayAdapter = new DemoPaymentGateway();

export function classifySubscriptionAction(params: {
  currentPlan: string;
  currentStatus: string;
  targetPlan: SubscriptionPlanId;
  requestedAction?: string;
}): SubscriptionActionType {
  if (params.requestedAction === 'cancel') return 'cancellation';
  if (params.requestedAction === 'renew') return 'renewal';
  if (params.currentStatus === 'canceled' || params.currentStatus === 'expired' || params.currentStatus === 'past_due') {
    return params.targetPlan === params.currentPlan ? 'activation' : 'upgrade';
  }
  const curRank = PLAN_RANK[(params.currentPlan as SubscriptionPlanId) || 'free'] ?? 0;
  const nextRank = PLAN_RANK[params.targetPlan] ?? 0;
  if (nextRank > curRank) return 'upgrade';
  if (nextRank < curRank) return 'downgrade';
  return 'renewal';
}

export function computeExpiryReminder(
  expiresAt: Date | string | null | undefined,
  subscriptionStatus: string,
): {
  daysUntilExpiry: number | null;
  expiryReminder: 'ok' | 'expiring_soon' | 'expired' | 'past_due' | 'canceled';
  reminderMessage: string | null;
} {
  if (subscriptionStatus === 'canceled') {
    return {
      daysUntilExpiry: expiresAt ? Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000) : null,
      expiryReminder: 'canceled',
      reminderMessage: 'Your DEMO subscription is canceled. Reactivate anytime with Demo Checkout.',
    };
  }
  if (subscriptionStatus === 'past_due') {
    return {
      daysUntilExpiry: expiresAt ? Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000) : 0,
      expiryReminder: 'past_due',
      reminderMessage: 'Last DEMO renewal payment failed. Retry Demo Checkout to restore active status.',
    };
  }
  if (!expiresAt) {
    return { daysUntilExpiry: null, expiryReminder: 'ok', reminderMessage: null };
  }
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  const days = Math.ceil(diffMs / 86400000);
  if (subscriptionStatus === 'expired' || days <= 0) {
    return {
      daysUntilExpiry: days,
      expiryReminder: 'expired',
      reminderMessage: 'Your DEMO subscription period has expired. Renew in Demo Mode to keep workspace access uninterrupted.',
    };
  }
  if (days <= 7) {
    return {
      daysUntilExpiry: days,
      expiryReminder: 'expiring_soon',
      reminderMessage: `Subscription expiry reminder: your DEMO plan expires in ${days} day${days === 1 ? '' : 's'}. Renew early or enable Auto-Renew.`,
    };
  }
  return { daysUntilExpiry: days, expiryReminder: 'ok', reminderMessage: null };
}
