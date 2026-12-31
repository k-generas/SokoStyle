import { ArrowRight, Check, Scissors, ShieldCheck, X } from 'lucide-react';
import { BUSINESS_CATEGORIES, formatRwf } from '../data/templates';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { TemplateShowcaseRail } from './TemplateShowcaseRail';

interface LandingViewProps {
  onSignIn: () => void;
  onCreateAccount?: () => void;
  onOpenCustomerPortal: () => void;
  onNavigate?: (path: string) => void;
  signingIn: boolean;
  authError: string | null;
}

const SAMPLE_PREVIEW_SERVICES = [
  { name: 'Skin Fade & Beard Trim', tag: 'Popular', price: 6000, duration: '35 min' },
  { name: 'Classic Scissor Cut', tag: 'Walk-in', price: 5000, duration: '30 min' },
  { name: 'Loc Retwist & Wash', tag: 'Booked', price: 15000, duration: '75 min' },
];

const LANDING_PLANS = [
  {
    id: 'free',
    eyebrow: 'Launch free',
    name: 'Free',
    priceRwf: 0,
    period: '/month',
    commission: '0% haircut commission',
    capacity: '1 branch · 1 owner',
    description: 'Try live queues, QR check-in, and your salon page with zero upfront cost.',
    cta: 'Start free',
    features: [
      'Public salon link & QR entrance poster',
      'Live walk-in queue management',
      'Basic service catalogue in RWF',
      'Daily studio dashboard overview',
    ],
  },
  {
    id: 'starter',
    eyebrow: 'Growing shop',
    name: 'Starter',
    priceRwf: 5000,
    period: '/month',
    commission: '0% haircut commission',
    capacity: '1 branch · Up to 3 staff',
    description: 'Built for single-branch Kigali barbershops running busy walk-in queues every day.',
    cta: 'Start with Starter',
    features: [
      'Everything in Free, plus:',
      'Up to 3 staff accounts & availability bar',
      'Atomic assign-next-available queue',
      'Returning customer records & daily closing',
    ],
  },
  {
    id: 'growth',
    eyebrow: 'Recommended',
    name: 'Growth',
    priceRwf: 15000,
    period: '/month',
    featured: true,
    commission: '0% haircut commission',
    capacity: '1 branch · Up to 10 staff',
    description: 'Established salons combining walk-ins, timed appointments, and verified reviews.',
    cta: 'Start with Growth',
    features: [
      'Everything in Starter, plus:',
      'Up to 10 staff accounts & custom roles',
      'Appointments + walk-in hybrid scheduling',
      'Verified customer reviews & owner replies',
    ],
  },
  {
    id: 'multi_branch',
    eyebrow: 'Multi-branch',
    name: 'Multi-Branch',
    priceRwf: 35000,
    period: '/month starting',
    commission: '0% haircut commission',
    capacity: 'Multiple branches · Custom roles',
    description: 'Salon groups governing several locations under one account with local overrides.',
    cta: 'Register business group',
    features: [
      'Everything in Growth, plus:',
      'Multiple branches under one business owner',
      'Branch managers & local workflow overrides',
      'Cross-branch daily closing summary',
    ],
  },
];

export function LandingView({
  onSignIn,
  onCreateAccount,
  onOpenCustomerPortal,
  onNavigate,
  signingIn,
  authError,
}: LandingViewProps) {
  const startAction = onCreateAccount ?? onSignIn;
  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (path === '/app') {
      onOpenCustomerPortal();
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#0b1526]">
      <PublicHeader
        activePath="/"
        onNavigate={navigateTo}
        onSignIn={onSignIn}
        onGetStarted={startAction}
      />

      <main id="top">
        {/* Split Hero with subtle mint wash + Deep Pine Phone Storefront Preview */}
        <section className="relative overflow-hidden bg-white border-b border-slate-100">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-[#19c35b]/[0.07] blur-3xl"
          />
          <div className="relative max-w-[1280px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 xl:gap-10 items-center">
              <div className="lg:col-span-6 xl:col-span-5">
                <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] font-extrabold tracking-[0.06em] uppercase text-[#006e51] mb-6">
                  <span className="w-2 h-2 rounded-full bg-[#19c35b]" />
                  SokoStyle Rwanda · RWF
                </p>
                <h1
                  className="font-display text-[40px] sm:text-[52px] lg:text-[58px] font-extrabold tracking-[-0.035em] text-[#0b1526] leading-[1.03] mb-6"
                  style={{ textWrap: 'balance' }}
                >
                  Run Your Salon. Zero Chaos. Zero Guesswork.
                </h1>
                <p className="text-lg text-slate-600 leading-relaxed max-w-[46ch] mb-8 font-medium">
                  Publish your services in RWF, organize walk-ins and timed bookings, track payments and staff workload, and close every branch cleanly—with 0% commission on haircuts.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={startAction}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-extrabold text-[#0b1526] bg-[#19c35b] hover:bg-[#14a84d] rounded-xl disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                  >
                    <span>{signingIn ? 'Connecting...' : 'Start Free Today'}</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCustomerPortal}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-bold text-[#0b1526] bg-white border border-slate-300 hover:border-[#0b1526] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Browse Salons
                  </button>
                </div>

                {authError && (
                  <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                    {authError}
                  </p>
                )}

                <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-md">
                  <div>
                    <div className="font-mono text-2xl font-bold text-[#0b1526] tabular-nums">6</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">Category templates</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold text-[#006e51] tabular-nums">0%</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">Haircut commission</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold text-[#0b1526] tabular-nums">EAT</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">Africa/Kigali time</div>
                  </div>
                </div>
              </div>

              {/* Right: Clean CSS Deep-Pine Mobile Storefront Preview flanked by slowly drifting template rails */}
              <div className="lg:col-span-6 xl:col-span-7 flex items-center justify-center gap-3.5 xl:gap-4 relative">
                <div className="hidden xl:block w-[148px] 2xl:w-[162px] h-[540px] shrink-0 opacity-95 hover:opacity-100 transition-opacity">
                  <TemplateShowcaseRail
                    side="left"
                    direction="up"
                    fadeColor="mask"
                    compact
                    durationSeconds={42}
                    className="h-full w-full"
                  />
                </div>

                {/* Soft peeking rails on md/lg viewports where side-by-side space is tighter */}
                <div className="hidden md:block xl:hidden absolute left-0 top-1/2 -translate-y-1/2 w-[124px] h-[490px] opacity-60 pointer-events-none">
                  <TemplateShowcaseRail
                    side="left"
                    direction="up"
                    fadeColor="mask"
                    compact
                    durationSeconds={44}
                    className="h-full w-full"
                  />
                </div>
                <div className="hidden md:block xl:hidden absolute right-0 top-1/2 -translate-y-1/2 w-[124px] h-[490px] opacity-60 pointer-events-none">
                  <TemplateShowcaseRail
                    side="right"
                    direction="down"
                    fadeColor="mask"
                    compact
                    durationSeconds={48}
                    className="h-full w-full"
                  />
                </div>

                <div className="relative z-10 w-full max-w-[360px] xl:max-w-[356px] shrink-0 rounded-[34px] border-[10px] border-[#006e51] bg-slate-50 shadow-2xl shadow-[#006e51]/15 overflow-hidden">
                  <div className="bg-slate-50 pt-2.5 pb-1.5 flex justify-center">
                    <div className="w-20 h-1.5 rounded-full bg-[#006e51]/80" />
                  </div>
                  <div className="p-3.5 space-y-3">
                    <div className="rounded-2xl bg-[#006e51] text-white p-4">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#19c35b] text-[#0b1526] text-[10px] font-extrabold uppercase tracking-wide">
                          <ShieldCheck className="w-3 h-3" />
                          Live Queue
                        </span>
                        <span className="font-mono text-[10px] text-emerald-100 truncate">
                          sokostyle.app/b/kimironko
                        </span>
                      </div>
                      <p className="font-display text-lg font-extrabold tracking-tight">
                        Kigali Cuts · Kimironko
                      </p>
                      <p className="text-xs text-emerald-100/90 mt-0.5">
                        Barbershop · Walk-ins &amp; Appointments · Open now
                      </p>
                    </div>

                    <div className="flex items-center gap-2 overflow-hidden">
                      <span className="px-3 py-1.5 rounded-full bg-[#006e51] text-white text-xs font-bold whitespace-nowrap">
                        All Services
                      </span>
                      <span className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 text-xs font-semibold whitespace-nowrap">
                        Haircuts
                      </span>
                      <span className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 text-xs font-semibold whitespace-nowrap">
                        Beard
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {SAMPLE_PREVIEW_SERVICES.map((svc) => (
                        <div
                          key={svc.name}
                          className="bg-white border border-slate-200 rounded-2xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] flex items-center justify-center shrink-0">
                              <Scissors className="w-5 h-5 text-[#006e51]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold text-[#006e51]">{svc.tag} · {svc.duration}</p>
                              <p className="text-sm font-bold text-[#0b1526] truncate">{svc.name}</p>
                              <p className="font-mono text-xs font-bold text-slate-900 tabular-nums mt-0.5">
                                {formatRwf(svc.price)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenCustomerPortal}
                            className="px-3 py-1.5 rounded-lg bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Join
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#006e51]">Example storefront preview</span>
                      <span className="font-mono font-bold text-[#0b1526]">3 waiting</span>
                    </div>
                  </div>
                </div>

                <div className="hidden xl:block w-[148px] 2xl:w-[162px] h-[540px] shrink-0 opacity-95 hover:opacity-100 transition-opacity">
                  <TemplateShowcaseRail
                    side="right"
                    direction="down"
                    fadeColor="mask"
                    compact
                    durationSeconds={48}
                    className="h-full w-full"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Cards + Deep Pine Solution Banner */}
        <section className="py-16 lg:py-24 bg-[#f8fafc] border-b border-slate-200">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <p className="inline-block px-3.5 py-1 rounded-full bg-[#fff1f2] text-[#e11d48] text-xs font-extrabold tracking-wide uppercase mb-4">
                The daily salon struggle
              </p>
              <h2
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526] leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Running a salon shouldn&apos;t depend on memory and chaos.
              </h2>
              <p className="text-base text-slate-600 mt-4 leading-relaxed font-medium">
                Paper notebooks lose customers, unrecorded cash leaks revenue, and owners are forced to guess how each barber or branch actually performed.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
              {[
                {
                  title: 'Losing track of who arrived first',
                  body: 'Walk-ins argue about their turn and step out because there is no clear ticket number, queue status, or staff availability view.',
                },
                {
                  title: 'Mixing service sales with memory',
                  body: 'Without separate payment recording for cash, MTN MoMo, and Airtel Money, closing the day becomes stressful guesswork.',
                },
                {
                  title: 'Rebuilding rules for every branch',
                  body: 'Opening a second location shouldn’t force duplicate spreadsheets or broken logins when one owner runs both shops.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="bg-white border border-slate-200 rounded-2xl p-7 shadow-xs"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#fff1f2] flex items-center justify-center mb-5">
                    <X className="w-5 h-5 text-[#e11d48] stroke-[2.5]" />
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-[#0b1526] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>

            {/* Deep Pine Full-Width Callout Banner */}
            <div className="rounded-3xl bg-gradient-to-br from-[#00865e] via-[#006e51] to-[#005841] px-8 py-14 sm:px-14 sm:py-16 text-center text-white shadow-xl shadow-[#006e51]/15">
              <p className="inline-block px-4 py-1.5 rounded-full bg-white/15 text-xs font-extrabold tracking-wide uppercase mb-5">
                The SokoStyle solution
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08]">
                Run it cleanly with SokoStyle.
              </h2>
              <p className="text-base sm:text-lg text-emerald-50/90 max-w-2xl mx-auto mt-4 leading-relaxed font-medium">
                One personal login for customers, staff, receptionists, and owners. Set up your branches, QR entrance code, and service menu in minutes.
              </p>
              <div className="mt-8">
                <button
                  type="button"
                  onClick={startAction}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-white hover:bg-emerald-50 text-[#0b1526] text-sm font-extrabold uppercase tracking-wide transition-colors cursor-pointer shadow-sm"
                >
                  <span>Start Free Now</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Six Business Categories */}
        <section id="categories" className="bg-white py-16 lg:py-24 border-b border-slate-200">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <p className="inline-block px-3.5 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51] text-xs font-extrabold tracking-wide uppercase mb-4">
                Made for every studio
              </p>
              <h2
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526]"
                style={{ textWrap: 'balance' }}
              >
                Built for Every Type of Service Business
              </h2>
              <p className="text-base text-slate-600 mt-3 leading-relaxed">
                Start from one of six smart templates—customize entry channels, queues, rooms, and booking rules without breaking owner policies.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {BUSINESS_CATEGORIES.map((cat) => {
                const slugMap: Record<string, string> = {
                  barbershop: 'barbershops',
                  hair_salon: 'hair-salons',
                  beauty_salon: 'beauty-salons',
                  nail_studio: 'nail-studios',
                  spa: 'spas-wellness',
                  other: 'independent-artists',
                };
                const targetSlug = slugMap[cat.id] ?? 'barbershops';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigateTo(`/solutions/${targetSlug}`)}
                    className="text-left border border-slate-200 rounded-2xl overflow-hidden bg-white hover:border-[#006e51] hover:shadow-md transition-all flex flex-col cursor-pointer group"
                  >
                    {cat.imageUrl ? (
                      <div className="h-48 overflow-hidden bg-slate-100 w-full">
                        <img
                          src={cat.imageUrl}
                          alt={`${cat.label} workspace in Rwanda`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div className="h-48 w-full bg-[#ecfdf5] flex items-center justify-center border-b border-[#a7f3d0]">
                        <span className="font-display text-2xl font-extrabold text-[#006e51]">
                          Independent Studio
                        </span>
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col w-full">
                      <h3 className="font-display text-lg font-extrabold text-[#0b1526] group-hover:text-[#006e51] flex items-center justify-between gap-2">
                        <span>{cat.label}</span>
                        <ArrowRight className="w-4 h-4 text-[#19c35b] opacity-80 group-hover:translate-x-0.5 transition-transform" />
                      </h3>
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                        {cat.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Multi-branch Architecture */}
        <section id="architecture" className="bg-[#f8fafc] py-16 lg:py-24 border-b border-slate-200">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#006e51] mb-3">
                  Multi-branch architecture
                </p>
                <h2
                  className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0b1526]"
                  style={{ textWrap: 'balance' }}
                >
                  One account. Many businesses &amp; branches.
                </h2>
                <p className="text-base text-slate-600 mt-4 leading-relaxed">
                  A person keeps one SokoStyle login whether they own Business A, work as a barber at Business B, or visit salons as a customer. Every workspace enforces its own scoped permissions.
                </p>
                <ul className="mt-6 space-y-3 text-sm font-medium text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#006e51] mt-0.5 shrink-0 stroke-[2.5]" />
                    <span>Platform defaults → Template → Business → Branch precedence</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#006e51] mt-0.5 shrink-0 stroke-[2.5]" />
                    <span>Hardened backend role rules protect financial &amp; customer records</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#006e51] mt-0.5 shrink-0 stroke-[2.5]" />
                    <span>Archiving preserves completed history and audit logs</span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
                <div className="pb-5 border-b border-slate-200 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Illustrative business
                    </p>
                    <h3 className="font-display text-2xl font-extrabold text-[#0b1526] mt-1">
                      Kigali Beauty Group
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      One business account · One owner · Locked payment &amp; receipt policies
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] font-bold text-[#006e51] shrink-0">
                    Active
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-6">
                  <div className="p-5 rounded-2xl bg-[#f8fafc] border border-slate-200">
                    <p className="text-xs text-[#006e51] font-mono font-semibold">Branch A · KGL-KIM</p>
                    <h4 className="font-display text-lg font-extrabold text-[#0b1526] mt-1">
                      Kimironko
                    </h4>
                    <div className="mt-3 space-y-1.5 text-sm text-slate-700 font-medium">
                      <p>Walk-ins only</p>
                      <p>Shared FIFO queue</p>
                      <p className="tabular-nums font-mono text-xs text-slate-900 pt-1">
                        4 stylists · Local haircut 6,500 RWF
                      </p>
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#f8fafc] border border-slate-200">
                    <p className="text-xs text-[#006e51] font-mono font-semibold">Branch B · KGL-NYA</p>
                    <h4 className="font-display text-lg font-extrabold text-[#0b1526] mt-1">
                      Nyarugenge
                    </h4>
                    <div className="mt-3 space-y-1.5 text-sm text-slate-700 font-medium">
                      <p>Appointments + walk-ins</p>
                      <p>Receptionist allocation</p>
                      <p className="tabular-nums font-mono text-xs text-slate-900 pt-1">
                        6 stylists · Treatment room enabled
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section with Dark Recommended Card */}
        <section id="pricing" className="bg-white py-16 lg:py-24">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <p className="inline-block px-3.5 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51] text-xs font-extrabold tracking-wide uppercase mb-4">
                Transparent RWF pricing
              </p>
              <h2
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526] leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Simple Fixed Subscriptions. Never a Cut of Every Haircut.
              </h2>
              <p className="text-base text-slate-600 mt-4 font-medium">
                Start free with <strong className="text-[#0b1526]">0% SokoStyle commission</strong>. Proposed validation prices shown below; automated MTN MoMo / Airtel billing is not connected yet.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {LANDING_PLANS.map((plan) => {
                const isDark = Boolean(plan.featured);
                return (
                  <div
                    key={plan.id}
                    className={`rounded-3xl p-7 sm:p-8 border flex flex-col justify-between gap-6 ${
                      isDark
                        ? 'bg-[#0b1526] border-[#0b1526] text-white shadow-xl'
                        : 'bg-white border-slate-200 text-[#0b1526]'
                    }`}
                  >
                    <div className="space-y-5">
                      <div>
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide ${
                            isDark
                              ? 'bg-[#006e51]/60 border border-[#19c35b]/40 text-[#4ade80]'
                              : plan.id === 'starter'
                                ? 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51]'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {plan.eyebrow}
                        </span>
                        <h3 className="font-display text-3xl font-extrabold mt-4">{plan.name}</h3>
                        <p className={`text-sm mt-2 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {plan.description}
                        </p>
                      </div>

                      <div
                        className={`rounded-2xl p-5 border ${
                          isDark
                            ? 'bg-white/[0.06] border-white/10'
                            : 'bg-[#f8fafc] border-slate-200'
                        }`}
                      >
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
                            {formatRwf(plan.priceRwf)}
                          </span>
                          <span className={`text-sm font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {plan.period}
                          </span>
                        </div>
                        <div className={`mt-4 pt-4 border-t space-y-2 text-xs ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>SokoStyle Commission</span>
                            <span className={`font-bold ${isDark ? 'text-[#4ade80]' : 'text-[#006e51]'}`}>
                              {plan.commission}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Scope / Team</span>
                            <span className="font-bold">{plan.capacity}</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className={`text-[11px] font-extrabold uppercase tracking-wider mb-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          Included features
                        </p>
                        <ul className="space-y-2.5 text-sm">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2.5">
                              <Check className={`w-4 h-4 mt-0.5 shrink-0 stroke-[2.5] ${isDark ? 'text-[#19c35b]' : 'text-[#006e51]'}`} />
                              <span className={isDark ? 'text-slate-200' : 'text-slate-700'}>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={startAction}
                      disabled={signingIn}
                      className={`w-full py-3.5 px-5 rounded-xl text-sm font-extrabold uppercase tracking-wide inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526]'
                          : 'bg-[#0b1526] hover:bg-slate-800 text-white'
                      }`}
                    >
                      <span>{plan.cta}</span>
                      <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Two Major Audiences */}
        <section className="border-t border-slate-200 bg-[#f8fafc] py-16">
          <div className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-[#006e51] text-white p-8 flex flex-col justify-between gap-6">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#4ade80]">
                  For Beauty Businesses
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-2 leading-tight">
                  Register, manage operations, receive customers and grow.
                </h2>
                <p className="text-sm text-emerald-50/85 mt-2 leading-relaxed">
                  All six categories run on one configurable SokoStyle engine with zero haircut commission.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={startAction}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200 text-[#0b1526] p-8 flex flex-col justify-between gap-6">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#006e51]">
                  For Customers
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-2 leading-tight">
                  Discover businesses, book services and join queues.
                </h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Browse active Rwandan salons, transparent RWF pricing, and live ticket tracking—no account required.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => navigateTo('/app')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
                >
                  <span>Explore Businesses</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter
        onNavigate={navigateTo}
        onSignIn={onSignIn}
        onGetStarted={startAction}
      />
    </div>
  );
}
