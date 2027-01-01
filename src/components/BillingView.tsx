import { useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Copy, MessageCircle, Plug } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import { createSupportTicket } from '../lib/platformService';
import { EXTERNAL_INTEGRATION_SLOTS } from '../lib/integrations';
import { PLAN_LIMITS } from '../lib/planLimits';
import type { BusinessRecord, PlanId, PlanStatus } from '../types/sokostyle';

export const SOKOSTYLE_PLANS: Array<{
  id: PlanId;
  eyebrow: string;
  name: string;
  priceRwf: number;
  period: string;
  recommended?: boolean;
  maxBranches: number;
  maxStaff: number;
  capacity: string;
  highlight: string;
  features: string[];
}> = [
  {
    id: 'free',
    eyebrow: 'Active base plan',
    name: PLAN_LIMITS.free.name,
    priceRwf: PLAN_LIMITS.free.priceRwf,
    period: '/month',
    maxBranches: PLAN_LIMITS.free.maxBranches,
    maxStaff: PLAN_LIMITS.free.maxStaff,
    capacity: '1 branch · 1 owner',
    highlight: 'Try live queues, QR check-in, and your salon page with zero upfront cost.',
    features: [
      '1 business profile & 1 branch',
      'Basic service catalogue in RWF',
      'Walk-in queue & QR ticket entry',
      'Basic daily studio dashboard',
    ],
  },
  {
    id: 'starter',
    eyebrow: 'Growing shop',
    name: PLAN_LIMITS.starter.name,
    priceRwf: PLAN_LIMITS.starter.priceRwf,
    period: '/month',
    maxBranches: PLAN_LIMITS.starter.maxBranches,
    maxStaff: PLAN_LIMITS.starter.maxStaff,
    capacity: '1 branch · Up to 3 staff',
    highlight: 'Built for single-branch Kigali barbershops running daily queues.',
    features: [
      '1 branch & up to 3 staff accounts',
      'Full live queue & atomic assignment',
      'QR check-in & printable tickets',
      'Customer records & daily reports',
    ],
  },
  {
    id: 'growth',
    eyebrow: 'Recommended',
    name: PLAN_LIMITS.growth.name,
    priceRwf: PLAN_LIMITS.growth.priceRwf,
    period: '/month',
    recommended: true,
    maxBranches: PLAN_LIMITS.growth.maxBranches,
    maxStaff: PLAN_LIMITS.growth.maxStaff,
    capacity: '1 branch · Up to 10 staff',
    highlight: 'For busy salons using bookings, reviews, and full staff history.',
    features: [
      'Up to 10 staff accounts & roles',
      'Appointments + walk-in hybrid mode',
      'Verified customer reviews & replies',
      'Staff permissions & workload reports',
      'Up to 10 short gallery videos (Premium)',
    ],
  },
  {
    id: 'multi_branch',
    eyebrow: 'Multi-branch',
    name: PLAN_LIMITS.multi_branch.name,
    priceRwf: PLAN_LIMITS.multi_branch.priceRwf,
    period: 'starting / month',
    maxBranches: PLAN_LIMITS.multi_branch.maxBranches,
    maxStaff: PLAN_LIMITS.multi_branch.maxStaff,
    capacity: 'Multiple branches · Group control',
    highlight: 'For growing salon groups operating across multiple locations.',
    features: [
      'Multiple branches under one owner',
      'Branch managers & local overrides',
      'Centralized service catalogue',
      'Cross-branch daily closing summary',
      'Up to 50 short gallery videos (Premium)',
    ],
  },
];

const PLAN_STATUS_LABELS: Record<PlanStatus, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-[#ecfdf5] text-[#006e51] border-[#a7f3d0]' },
  trial: { label: 'Trial', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  pending_payment: { label: 'Pending payment', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  past_due: { label: 'Past due', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

interface BillingViewProps {
  businessName: string;
  activeBranchesCount: number;
  activeStaffCount: number;
  business?: BusinessRecord;
  user?: User | null;
}

export function BillingView({
  businessName,
  activeBranchesCount,
  activeStaffCount,
  business,
  user,
}: BillingViewProps) {
  const activePlanId: PlanId = business?.planId ?? 'free';
  const activePlanStatus: PlanStatus = business?.planStatus ?? 'active';
  const activePlan = SOKOSTYLE_PLANS.find((p) => p.id === activePlanId) ?? SOKOSTYLE_PLANS[0];
  const statusMeta = PLAN_STATUS_LABELS[activePlanStatus] ?? PLAN_STATUS_LABELS.active;

  const [requestingPlanId, setRequestingPlanId] = useState<PlanId | null>(null);
  const [requestSentFor, setRequestSentFor] = useState<PlanId | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const overBranchLimit = activeBranchesCount > activePlan.maxBranches;
  const overStaffLimit = activeStaffCount > activePlan.maxStaff;

  const handleRequestUpgrade = async (plan: (typeof SOKOSTYLE_PLANS)[number]) => {
    if (!user || !business) {
      setRequestError('Sign in as the business owner to submit an upgrade request.');
      return;
    }
    setRequestingPlanId(plan.id);
    setRequestError(null);
    try {
      await createSupportTicket(user, {
        requesterType: 'business',
        businessId: business.id,
        subject: `Plan upgrade request: ${plan.name} (${business.name})`,
        message: `Business "${business.name}" (${business.id}) requested a manual subscription change from ${activePlan.name} to ${plan.name} (${formatRwf(plan.priceRwf)} ${plan.period}). Current usage: ${activeBranchesCount} branch(es), ${activeStaffCount} staff member(s).`,
      });
      setRequestSentFor(plan.id);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Unable to send upgrade request.');
    } finally {
      setRequestingPlanId(null);
    }
  };

  const handleCopyUpgradeMessage = async (planName: string) => {
    const msg = `Hello SokoStyle team, I would like to upgrade "${businessName}" from ${activePlan.name} to the ${planName} plan. Current usage: ${activeBranchesCount} branch(es), ${activeStaffCount} staff member(s). Please share payment instructions.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2200);
    } catch {
      setCopiedMsg(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-[#006e51]">
          Subscription pricing · Separate from service sales
        </p>
        <h2 className="font-display text-3xl font-extrabold text-[#0b1526] mt-1">
          Plan &amp; Billing — {businessName}
        </h2>
        <p className="text-sm text-slate-600 mt-1.5 font-medium">
          SokoStyle earns from predictable subscriptions—never a compulsory cut of every haircut. Plans are assigned by Platform Admin after manual confirmation while automated MoMo/payment APIs are prepared.
        </p>
      </div>

      <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#006e51]">
              Current Stored Plan
            </p>
            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${statusMeta.cls}`}>
              {statusMeta.label}
            </span>
          </div>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] tabular-nums">
            {activePlan.name} — {formatRwf(activePlan.priceRwf)}
            <span className="text-xs font-semibold text-slate-500 ml-1">{activePlan.period}</span>
          </p>
          <p className="text-xs text-slate-700 font-medium">
            Usage: <strong className={overBranchLimit ? 'text-amber-800' : ''}>{activeBranchesCount}/{activePlan.maxBranches === 25 ? '∞' : activePlan.maxBranches} branch(es)</strong> ·{' '}
            <strong className={overStaffLimit ? 'text-amber-800' : ''}>{activeStaffCount}/{activePlan.maxStaff === 100 ? '∞' : activePlan.maxStaff} staff</strong>.
            Your business records are never deleted if a plan changes.
          </p>
          {business?.planBillingNote && (
            <p className="text-xs text-slate-600 italic">Billing note: {business.planBillingNote}</p>
          )}
        </div>
        <span className="text-xs font-bold text-[#006e51] bg-white border border-[#a7f3d0] rounded-xl px-4 py-2.5 shrink-0">
          Manual activation (MoMo API slot ready)
        </span>
      </div>

      {requestError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
          {requestError}
        </div>
      )}

      {requestSentFor && (
        <div className="p-4 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs text-[#006e51] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Upgrade request submitted to Platform Admin for the{' '}
            <strong>{SOKOSTYLE_PLANS.find((p) => p.id === requestSentFor)?.name}</strong> plan.
          </span>
          <button
            type="button"
            onClick={() =>
              void handleCopyUpgradeMessage(
                SOKOSTYLE_PLANS.find((p) => p.id === requestSentFor)?.name || requestSentFor,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#a7f3d0] font-bold text-[#006e51] cursor-pointer shrink-0"
          >
            {copiedMsg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <MessageCircle className="w-3.5 h-3.5" />
            {copiedMsg ? 'Message copied' : 'Copy WhatsApp message'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {SOKOSTYLE_PLANS.map((plan) => {
          const isDark = Boolean(plan.recommended);
          const isCurrent = plan.id === activePlanId;
          const sentForThis = requestSentFor === plan.id;
          return (
            <div
              key={plan.id}
              className={`rounded-3xl p-7 border flex flex-col justify-between gap-6 ${
                isDark
                  ? 'bg-[#0b1526] border-[#0b1526] text-white shadow-lg'
                  : 'bg-white border-slate-200 text-[#0b1526]'
              }`}
            >
              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-block px-3 py-1 rounded text-[11px] font-extrabold uppercase tracking-wide ${
                        isDark
                          ? 'bg-[#006e51]/60 border border-[#19c35b]/40 text-[#4ade80]'
                          : plan.id === 'free'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51]'
                      }`}
                    >
                      {plan.eyebrow}
                    </span>
                    {isCurrent && (
                      <span className="px-2.5 py-1 rounded bg-amber-300 text-[#0b1526] text-[11px] font-extrabold">
                        Current Plan
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-2xl font-extrabold mt-4">{plan.name}</h3>
                  <p className={`text-sm mt-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {plan.highlight}
                  </p>
                </div>

                <div
                  className={`rounded-2xl p-4 border ${
                    isDark ? 'bg-white/[0.06] border-white/10' : 'bg-[#f8fafc] border-slate-200'
                  }`}
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold tabular-nums">
                      {formatRwf(plan.priceRwf)}
                    </span>
                    <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {plan.period}
                    </span>
                  </div>
                  <div className={`mt-3 pt-3 border-t space-y-1.5 text-xs ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>SokoStyle Commission</span>
                      <span className={`font-bold ${isDark ? 'text-[#4ade80]' : 'text-[#006e51]'}`}>
                        0% haircut commission
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Capacity</span>
                      <span className="font-bold">{plan.capacity}</span>
                    </div>
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className={`w-4 h-4 mt-0.5 shrink-0 stroke-[2.5] ${isDark ? 'text-[#19c35b]' : 'text-[#006e51]'}`} />
                      <span className={isDark ? 'text-slate-200' : 'text-slate-700'}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <div
                  className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 ${
                    isDark ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Active on your business
                </div>
              ) : (
                <button
                  type="button"
                  disabled={requestingPlanId === plan.id || sentForThis}
                  onClick={() => void handleRequestUpgrade(plan)}
                  className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 ${
                    isDark
                      ? 'bg-[#19c35b] text-[#0b1526] hover:bg-[#16b052]'
                      : 'bg-[#0b1526] text-white hover:bg-[#17253d]'
                  }`}
                >
                  <span>
                    {requestingPlanId === plan.id
                      ? 'Submitting request...'
                      : sentForThis
                        ? 'Upgrade requested'
                        : `Request ${plan.name} plan`}
                  </span>
                  {!sentForThis && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Plug className="w-4 h-4 text-[#006e51]" />
          <h3 className="font-display text-sm font-extrabold text-[#0b1526]">
            External Payment &amp; Messaging Connectors (Ready for Credentials)
          </h3>
        </div>
        <p className="text-xs text-slate-600">
          Automated API billing and messaging are intentionally left unconfigured until live credentials are added. Manual WhatsApp messaging works everywhere today via ready-to-send links.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {EXTERNAL_INTEGRATION_SLOTS.map((slot) => (
            <div key={slot.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0b1526] truncate">{slot.name}</p>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">
                  Not connected
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">{slot.currentFallback}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
