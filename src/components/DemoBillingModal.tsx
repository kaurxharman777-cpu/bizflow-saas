import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Landmark,
  Printer,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  X,
  XCircle,
} from 'lucide-react';
import { DEMO_PAYMENT_PRESETS } from '../shared/catalog.ts';

export type DemoMethod = 'UPI' | 'Card' | 'Net Banking';

export interface DemoCheckoutOutcome {
  success: boolean;
  transactionRef: string;
  invoiceNumber?: string;
  failureReason?: string;
  message?: string;
  onDownloadInvoice?: () => void;
}

export interface DemoCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  summaryRows: Array<{ label: string; value: string }>;
  amountDisplay: string;
  actionLabel?: string;
  isZeroAmount?: boolean;
  onProcessCheckout: (params: {
    paymentMethod: DemoMethod;
    simulatedPreset: string;
    simulateOutcome: 'success' | 'failure';
    failureReason: string;
  }) => Promise<DemoCheckoutOutcome>;
}

const FAILURE_REASONS = [
  'Simulated insufficient funds in sandbox account',
  'Simulated bank gateway timeout',
  'Simulated UPI collect request expired',
  'Simulated card authorization declined',
];

export const DemoCheckoutModal: React.FC<DemoCheckoutModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  summaryRows,
  amountDisplay,
  actionLabel = 'Complete Demo Payment',
  isZeroAmount = false,
  onProcessCheckout,
}) => {
  const [step, setStep] = useState<'method' | 'success' | 'failure'>('method');
  const [method, setMethod] = useState<DemoMethod>('UPI');
  const [preset, setPreset] = useState<string>(DEMO_PAYMENT_PRESETS[0].presets[0]);
  const [simulateOutcome, setSimulateOutcome] = useState<'success' | 'failure'>('success');
  const [failureReason, setFailureReason] = useState<string>(FAILURE_REASONS[0]);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<DemoCheckoutOutcome | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('method');
      setMethod('UPI');
      setPreset(DEMO_PAYMENT_PRESETS[0].presets[0]);
      setSimulateOutcome('success');
      setFailureReason(FAILURE_REASONS[0]);
      setResult(null);
      setSubmitError(null);
      setProcessing(false);
    }
  }, [isOpen, title]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentMethodConfig =
    DEMO_PAYMENT_PRESETS.find((m) => m.method === method) || DEMO_PAYMENT_PRESETS[0];

  const handleMethodChange = (next: DemoMethod) => {
    setMethod(next);
    const cfg = DEMO_PAYMENT_PRESETS.find((m) => m.method === next);
    if (cfg && cfg.presets.length > 0) {
      setPreset(cfg.presets[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setSubmitError(null);
    try {
      const res = await onProcessCheckout({
        paymentMethod: method,
        simulatedPreset: preset,
        simulateOutcome: isZeroAmount ? 'success' : simulateOutcome,
        failureReason,
      });
      setResult(res);
      setStep(res.success ? 'success' : 'failure');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Demo checkout error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4 flex items-center justify-center"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Pinned Top Header (always visible) */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 bg-white dark:bg-slate-900">
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              DEMO CHECKOUT · NO REAL MONEY CHARGED
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close demo checkout"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 'method' && (
          <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Explicit Demo Guardrail Notice */}
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <strong>Demo Billing Sandbox:</strong> Real payment gateways are disabled. Never enter real card numbers, CVVs, UPI PINs, or bank passwords—choose a simulated test option below.
              </div>
            </div>

            {/* Order Summary */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-2 text-xs">
              {summaryRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">{row.label}</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{row.value}</span>
                </div>
              ))}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">Simulated Demo Total</span>
                <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {amountDisplay} <span className="text-[10px] font-semibold text-amber-600">DEMO</span>
                </span>
              </div>
            </div>

            {!isZeroAmount && (
              <>
                {/* Simulated Payment Method Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    1. Select Simulated Payment Method
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['UPI', 'Card', 'Net Banking'] as const).map((m) => {
                      const active = method === m;
                      const Icon = m === 'UPI' ? Smartphone : m === 'Card' ? CreditCard : Landmark;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleMethodChange(m)}
                          className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border py-2.5 px-2 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span>{m}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Safe Sandbox Presets (No Real Credentials) */}
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-500">{currentMethodConfig.description}</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {currentMethodConfig.presets.map((p) => (
                      <label
                        key={p}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                          preset === p
                            ? 'border-indigo-600 bg-indigo-50/30 dark:bg-indigo-950/20'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="demoPreset"
                            checked={preset === p}
                            onChange={() => setPreset(p)}
                          />
                          <span className="font-mono text-slate-800 dark:text-slate-200">{p}</span>
                        </span>
                        <span className="text-[10px] font-mono text-amber-600">SANDBOX</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Outcome Simulator */}
                <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    2. Simulate Gateway Response
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSimulateOutcome('success')}
                      className={`rounded-lg border px-3 py-2 text-left font-medium cursor-pointer ${
                        simulateOutcome === 'success'
                          ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600'
                      }`}
                    >
                      Simulate Success
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimulateOutcome('failure')}
                      className={`rounded-lg border px-3 py-2 text-left font-medium cursor-pointer ${
                        simulateOutcome === 'failure'
                          ? 'border-red-600 bg-red-50/50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600'
                      }`}
                    >
                      Simulate Failure
                    </button>
                  </div>
                  {simulateOutcome === 'failure' && (
                    <select
                      value={failureReason}
                      onChange={(e) => setFailureReason(e.target.value)}
                      className="w-full rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                    >
                      {FAILURE_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </>
            )}

            {submitError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {submitError}
              </div>
            )}
            </div>

            {/* Pinned Footer Actions (always visible) */}
            <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3.5 bg-slate-50/70 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {processing ? 'Processing Demo...' : actionLabel}
              </button>
            </div>
          </form>
        )}

        {step === 'success' && result && (
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-600">
                DEMO PAYMENT SUCCEEDED
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                {result.message || 'Demo transaction completed'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Simulated via <strong className="text-slate-700 dark:text-slate-300">{method}</strong> ({preset}) · No real funds were transferred.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-left text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Demo Transaction Ref</span>
                <span>{result.transactionRef}</span>
              </div>
              {result.invoiceNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Demo Invoice</span>
                  <span>{result.invoiceNumber}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Simulated Amount</span>
                <span>{amountDisplay} (DEMO)</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {result.onDownloadInvoice && (
                <button
                  type="button"
                  onClick={result.onDownloadInvoice}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Sample Invoice (DEMO)
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {step === 'failure' && result && (
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-center justify-center text-red-600">
              <XCircle className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-red-600">
                DEMO PAYMENT FAILED
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                Simulated Transaction Declined
              </h3>
              <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                {result.failureReason || 'Simulated payment failure recorded in Demo Transaction History.'}
              </p>
            </div>

            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 p-3.5 text-left text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Failed Demo Ref</span>
                <span>{result.transactionRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Attempted Method</span>
                <span className="font-sans">{method} (DEMO)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Recorded Status</span>
                <span className="text-red-600 font-semibold">Failed (DEMO)</span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSimulateOutcome('success');
                  setStep('method');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Demo Payment
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface SampleInvoicePayload {
  invoiceNumber: string;
  transactionRef: string;
  issuedDate: string;
  sellerName: string;
  sellerEmail: string;
  buyerName: string;
  buyerEmail: string;
  status: string;
  paymentMethod: string;
  currency: string;
  amount: number;
  lineItems: Array<{ description: string; qty: number; unitPrice: number }>;
  notes?: string;
}

export function downloadDemoInvoiceHtml(inv: SampleInvoicePayload) {
  const rowsHtml = inv.lineItems
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${item.description}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${item.qty}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${inv.currency} ${item.unitPrice.toFixed(2)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${inv.currency} ${(item.qty * item.unitPrice).toFixed(2)}</td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${inv.invoiceNumber} — DEMO Sample Invoice</title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f8fafc;color:#0f172a;padding:32px;">
  <div style="max-width:720px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:32px;">
    <div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:10px 14px;border-radius:8px;font-size:12px;font-weight:700;margin-bottom:24px;">
      DEMO SAMPLE INVOICE — FOR DEMONSTRATION ONLY · NO REAL PAYMENT PROCESSED
    </div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;">
      <div>
        <div style="font-size:20px;font-weight:800;">${inv.sellerName}</div>
        <div style="font-size:12px;color:#64748b;">${inv.sellerEmail}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:700;font-family:monospace;">${inv.invoiceNumber}</div>
        <div style="font-size:12px;color:#64748b;">Issued: ${inv.issuedDate}</div>
        <div style="font-size:12px;font-weight:700;color:#4f46e5;">Status: DEMO · ${inv.status}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;background:#f8fafc;padding:14px;border-radius:8px;margin-bottom:24px;font-size:12px;">
      <div>
        <div style="color:#64748b;">Billed To</div>
        <div style="font-weight:700;margin-top:2px;">${inv.buyerName}</div>
        <div>${inv.buyerEmail}</div>
      </div>
      <div style="text-align:right;">
        <div style="color:#64748b;">Demo Payment Reference</div>
        <div style="font-family:monospace;font-weight:700;margin-top:2px;">${inv.transactionRef || 'DEMO-PENDING'}</div>
        <div>Method: ${inv.paymentMethod} (Simulated)</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px;">
      <thead>
        <tr style="background:#f1f5f9;color:#475569;text-align:left;font-size:11px;text-transform:uppercase;">
          <th style="padding:10px 12px;">Description</th>
          <th style="padding:10px 12px;text-align:right;">Qty</th>
          <th style="padding:10px 12px;text-align:right;">Rate</th>
          <th style="padding:10px 12px;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div style="text-align:right;font-size:16px;font-weight:800;">
      Demo Total: ${inv.currency} ${inv.amount.toFixed(2)} <span style="font-size:11px;color:#d97706;">(DEMO)</span>
    </div>
    <p style="margin-top:24px;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;">
      ${inv.notes || 'This sample invoice was generated in BizFlow Demo Billing Mode. It is not a valid tax receipt or commercial billing document.'}
    </p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${inv.invoiceNumber || 'DEMO-INVOICE'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export const SampleInvoiceModal: React.FC<{
  invoice: SampleInvoicePayload | null;
  onClose: () => void;
}> = ({ invoice, onClose }) => {
  useEffect(() => {
    if (!invoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [invoice, onClose]);

  if (!invoice) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 no-print">
          <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="h-4 w-4 text-indigo-600" />
            Sample Invoice Preview (DEMO)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadDemoInvoiceHtml(invoice)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Sample Invoice
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 p-6 space-y-5 text-xs overflow-y-auto">
          <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-amber-900 dark:text-amber-200 font-semibold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            DEMO SAMPLE INVOICE — Simulated billing record only. No real funds were charged.
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="font-display text-lg font-bold text-slate-900 dark:text-white">{invoice.sellerName}</div>
              <div className="text-slate-500">{invoice.sellerEmail}</div>
            </div>
            <div className="text-right font-mono">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{invoice.invoiceNumber}</div>
              <div className="text-slate-500">Date: {invoice.issuedDate}</div>
              <div className="text-indigo-600 font-semibold mt-0.5">DEMO · {invoice.status}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
            <div>
              <div className="text-[11px] text-slate-500">Billed To</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">{invoice.buyerName}</div>
              <div className="text-slate-500">{invoice.buyerEmail}</div>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] text-slate-500">Demo Transaction Reference</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                {invoice.transactionRef || 'DEMO-PENDING'}
              </div>
              <div className="text-slate-500">Method: {invoice.paymentMethod} (Simulated)</div>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500">
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoice.lineItems.map((line, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3">{line.description}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{line.qty}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {invoice.currency} {line.unitPrice.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                      {invoice.currency} {(line.qty * line.unitPrice).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-500">
              {invoice.notes || 'Generated by BizFlow Demo Billing System (non-commercial sample).'}
            </span>
            <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {invoice.currency} {invoice.amount.toFixed(2)}{' '}
              <span className="text-[11px] text-amber-600">DEMO</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
