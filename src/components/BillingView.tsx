import { ArrowRight, Check } from 'lucide-react';
import { formatRwf } from '../data/templates';

export const SOKOSTYLE_PLANS = [
  {
    id: 'free',
    eyebrow: 'Active base plan',
    name: 'Free',
    priceRwf: 0,
    period: '/month',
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
    name: 'Starter',
    priceRwf: 5000,
    period: '/month',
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
    name: 'Growth',
    priceRwf: 15000,
    period: '/month',
    recommended: true,
    capacity: '1 branch · Up to 10 staff',
    highlight: 'For busy salons using bookings, reviews, and full staff history.',
    features: [
      'Up to 10 staff accounts & roles',
      'Appointments + walk-in hybrid mode',
      'Verified customer reviews & replies',
      'Staff permissions & workload reports',
    ],
  },
  {
    id: 'multi_branch',
    eyebrow: 'Multi-branch',
    name: 'Multi-Branch',
    priceRwf: 35000,
    period: 'starting / month',
    capacity: 'Multiple branches · Group control',
    highlight: 'For growing salon groups operating across multiple locations.',
    features: [
      'Multiple branches under one owner',
      'Branch managers & local overrides',
      'Centralized service catalogue',
      'Cross-branch daily closing summary',
    ],
  },
];

interface BillingViewProps {
  businessName: string;
  activeBranchesCount: number;
  activeStaffCount: number;
}

export function BillingView({
  businessName,
  activeBranchesCount,
  activeStaffCount,
}: BillingViewProps) {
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
          SokoStyle earns from predictable RWF subscriptions—never a compulsory cut of every haircut.
        </p>
      </div>

      <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#006e51]">
            Current Active Plan
          </p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-0.5 tabular-nums">
            Free — {formatRwf(0)}
          </p>
          <p className="text-xs text-slate-700 mt-1 font-medium">
            Active usage: {activeBranchesCount} branch(es) · {activeStaffCount} staff member(s). Registering is free, and your business records are never deleted if a subscription expires.
          </p>
        </div>
        <span className="text-xs font-bold text-[#006e51] bg-white border border-[#a7f3d0] rounded-xl px-4 py-2.5 shrink-0">
          Automated MoMo billing: coming soon
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {SOKOSTYLE_PLANS.map((plan) => {
          const isDark = Boolean(plan.recommended);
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
                      className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide ${
                        isDark
                          ? 'bg-[#006e51]/60 border border-[#19c35b]/40 text-[#4ade80]'
                          : plan.id === 'free'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51]'
                      }`}
                    >
                      {plan.eyebrow}
                    </span>
                    {plan.id === 'free' && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-300 text-[#0b1526] text-[11px] font-extrabold">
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
                  <p className={`text-[11px] mt-2.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Proposed validation price. External MoMo/bank network fees remain separate.
                  </p>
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

              <div
                className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 ${
                  plan.id === 'free'
                    ? 'bg-slate-100 text-slate-600'
                    : isDark
                      ? 'bg-[#19c35b]/20 text-[#4ade80] border border-[#19c35b]/40'
                      : 'bg-[#0b1526]/5 text-[#0b1526] border border-slate-200'
                }`}
              >
                <span>
                  {plan.id === 'free' ? 'Active now' : 'Available when live billing launches'}
                </span>
                {plan.id !== 'free' && <ArrowRight className="w-3.5 h-3.5" />}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2 text-xs text-slate-600">
        <h3 className="font-display text-sm font-extrabold text-[#0b1526]">
          Transparent subscription policies
        </h3>
        <p>• We never charge simply for creating an account or registering your business.</p>
        <p>• Core functions (queue, staff membership, service catalogue, customer records, QR check-in, basic reports) are never split into hidden add-on fees.</p>
        <p>• Live MTN MoMo / Airtel Money subscription checkout is not connected yet—we will not claim automated payment works until callback verification is tested.</p>
        <p>• Optional future usage-based add-ons (SMS / WhatsApp packages) will only be charged per verified provider cost.</p>
      </div>
    </div>
  );
}
