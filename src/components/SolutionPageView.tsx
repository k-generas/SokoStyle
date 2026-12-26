import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Scissors,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  BUSINESS_CATEGORY_SOLUTIONS,
  PRODUCT_CAPABILITY_SOLUTIONS,
  RESOURCE_GUIDES,
  getResourceBySlug,
  getSolutionBySlug,
} from '../data/solutionsData';
import { formatRwf } from '../data/templates';
import { useLanguage } from '../lib/i18n';
import { loadPublicOffers } from '../lib/platformService';
import type { PublicOfferRecord } from '../types/sokostyle';
import { PublicHeader } from './PublicHeader';
import { SokoLogo } from './SokoLogo';

interface PublicPageViewProps {
  path: string;
  onNavigate: (path: string) => void;
  onSignIn: () => void;
  onGetStarted: () => void;
}

const PRICING_TIERS = [
  {
    id: 'free',
    eyebrow: 'Launch free',
    name: 'Free',
    priceRwf: 0,
    period: '/month',
    capacity: '1 branch · 1 owner',
    description: 'Try live queues, QR check-in, and your salon page with zero upfront cost.',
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
    capacity: '1 branch · Up to 3 staff',
    description: 'Built for single-branch Kigali barbershops running busy walk-in queues every day.',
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
    capacity: '1 branch · Up to 10 staff',
    description: 'Established salons combining walk-ins, timed appointments, and verified reviews.',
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
    capacity: 'Multiple branches · Custom roles',
    description: 'Salon groups governing several locations under one account with local overrides.',
    features: [
      'Everything in Growth, plus:',
      'Multiple branches under one business owner',
      'Branch managers & local workflow overrides',
      'Cross-branch daily closing summary',
    ],
  },
];

function TwoAudienceStrip({
  onNavigate,
  onGetStarted,
}: {
  onNavigate: (path: string) => void;
  onGetStarted: () => void;
}) {
  return (
    <section className="max-w-[1160px] mx-auto px-5 sm:px-6 py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-3xl bg-[#006e51] text-white p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#4ade80]">
              For Beauty Businesses
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold mt-2 leading-tight">
              Register, manage operations &amp; grow with zero commission.
            </h3>
            <p className="text-sm text-emerald-50/85 mt-2 leading-relaxed">
              One flexible SokoStyle platform configured with your category template, staff roles, QR entrance code, and RWF service menu.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold cursor-pointer"
            >
              <span>Get Started Free</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200 text-[#0b1526] p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#006e51]">
              For Customers
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold mt-2 leading-tight">
              Discover salons, book services &amp; join live queues.
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Browse active barbershops, salons, nail studios, and spas across Rwanda—with transparent RWF prices and no account required to check in.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => onNavigate('/app')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
            >
              <span>Explore Businesses</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PublicPageView({ path, onNavigate, onSignIn, onGetStarted }: PublicPageViewProps) {
  const { t } = useLanguage();
  const isOffers = path === '/offers';
  const isPricing = path === '/pricing';
  const solutionSlug = path.startsWith('/solutions/') ? path.slice('/solutions/'.length).split('/')[0] : '';
  const resourceSlug = path.startsWith('/resources/') ? path.slice('/resources/'.length).split('/')[0] : '';

  const solution = solutionSlug ? getSolutionBySlug(solutionSlug) : undefined;
  const resource = resourceSlug ? getResourceBySlug(resourceSlug) : undefined;

  const [liveOffers, setLiveOffers] = useState<PublicOfferRecord[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);

  useEffect(() => {
    if (!isOffers) return;
    let active = true;
    setOffersLoading(true);
    void loadPublicOffers()
      .then((list) => {
        if (active) setLiveOffers(list);
      })
      .catch(() => {
        if (active) setLiveOffers([]);
      })
      .finally(() => {
        if (active) setOffersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOffers]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] flex flex-col">
      <PublicHeader
        activePath={path}
        onNavigate={onNavigate}
        onSignIn={onSignIn}
        onGetStarted={onGetStarted}
      />

      <main className="flex-1">
        {/* Solution Page (/solutions/:slug) */}
        {solution && (
          <>
            <section className="bg-white border-b border-slate-200 py-12 lg:py-16">
              <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#006e51] mb-6 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to SokoStyle home
                </button>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-6 space-y-5">
                    <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] font-extrabold uppercase tracking-wide text-[#006e51]">
                      {solution.kind === 'category' ? (
                        <Scissors className="w-3 h-3" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      {solution.eyebrow}
                    </p>
                    <h1
                      className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526] leading-[1.06]"
                      style={{ textWrap: 'balance' }}
                    >
                      {solution.title}
                    </h1>
                    <p className="text-base text-slate-600 leading-relaxed font-medium">
                      {solution.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={onGetStarted}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold cursor-pointer"
                      >
                        <span>Start Free</span>
                        <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('/app')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-300 hover:border-[#0b1526] text-[#0b1526] text-sm font-bold cursor-pointer"
                      >
                        Explore Businesses
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    {solution.imageUrl && (
                      <div className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-100 h-[300px] sm:h-[360px] shadow-md">
                        <img
                          src={solution.imageUrl}
                          alt={solution.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="max-w-[1160px] mx-auto px-5 sm:px-6 py-12 space-y-8">
              {solution.honestyNote && (
                <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-4 flex items-start gap-3 text-xs text-[#92400e]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-medium leading-relaxed">{solution.honestyNote}</p>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-7 space-y-4">
                  <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
                    Included in the same SokoStyle platform
                  </h2>
                  <ul className="space-y-3">
                    {solution.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-3 text-sm text-slate-700 font-medium">
                        <span className="w-5 h-5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 text-[#006e51] stroke-[3]" />
                        </span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5 bg-[#0b1526] text-white rounded-3xl p-7 space-y-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4ade80]">
                    Configurable Template Defaults
                  </p>
                  <div className="divide-y divide-white/10">
                    {solution.configuredDefaults.map((row) => (
                      <div key={row.label} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-400">{row.label}</span>
                        <span className="font-bold text-white text-right">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {solution.workflowSteps.map((s) => (
                  <div key={s.step} className="bg-white border border-slate-200 rounded-2xl p-6">
                    <span className="font-mono text-xs font-extrabold text-[#006e51]">
                      STEP {s.step}
                    </span>
                    <h3 className="font-display text-lg font-extrabold text-[#0b1526] mt-2">
                      {s.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{s.detail}</p>
                  </div>
                ))}
              </div>

              {/* Quick switcher to other solutions */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Explore other SokoStyle solutions
                </p>
                <div className="flex flex-wrap gap-2">
                  {[...BUSINESS_CATEGORY_SOLUTIONS, ...PRODUCT_CAPABILITY_SOLUTIONS]
                    .filter((item) => item.slug !== solution.slug)
                    .map((item) => (
                      <button
                        key={item.slug}
                        type="button"
                        onClick={() => onNavigate(`/solutions/${item.slug}`)}
                        className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-[#ecfdf5] hover:text-[#006e51] border border-slate-200 text-xs font-bold text-[#0b1526] cursor-pointer transition-colors"
                      >
                        {item.shortLabel}
                      </button>
                    ))}
                </div>
              </div>
            </section>

            <TwoAudienceStrip onNavigate={onNavigate} onGetStarted={onGetStarted} />
          </>
        )}

        {/* Resource Guide Page (/resources/:slug) */}
        {resource && (
          <>
            <section className="bg-white border-b border-slate-200 py-12 lg:py-16">
              <div className="max-w-4xl mx-auto px-5 sm:px-6 space-y-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#006e51] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to home
                </button>
                <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] font-extrabold uppercase tracking-wide text-[#006e51]">
                  <BookOpen className="w-3 h-3" />
                  {resource.eyebrow}
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526]">
                  {resource.title}
                </h1>
                <p className="text-base text-slate-600 font-medium leading-relaxed">
                  {resource.summary}
                </p>
              </div>
            </section>

            <section className="max-w-4xl mx-auto px-5 sm:px-6 py-12 space-y-6">
              {resource.sections.map((sec) => (
                <article key={sec.heading} className="bg-white border border-slate-200 rounded-2xl p-7 space-y-3">
                  <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
                    {sec.heading}
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">{sec.body}</p>
                  {sec.bullets && (
                    <ul className="space-y-2 pt-1">
                      {sec.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <Check className="w-4 h-4 text-[#006e51] shrink-0 mt-0.5 stroke-[2.5]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  More Guides
                </p>
                <div className="flex flex-wrap gap-2">
                  {RESOURCE_GUIDES.filter((g) => g.slug !== resource.slug).map((g) => (
                    <button
                      key={g.slug}
                      type="button"
                      onClick={() => onNavigate(`/resources/${g.slug}`)}
                      className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-[#ecfdf5] hover:text-[#006e51] border border-slate-200 text-xs font-bold text-[#0b1526] cursor-pointer"
                    >
                      {g.title}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <TwoAudienceStrip onNavigate={onNavigate} onGetStarted={onGetStarted} />
          </>
        )}

        {/* Offers Page (/offers) — Live owner-published promotions, zero fake coupons */}
        {isOffers && (
          <>
            <section className="bg-white border-b border-slate-200 py-14 lg:py-20">
              <div className="max-w-[1160px] mx-auto px-5 sm:px-6 space-y-10">
                <div className="max-w-3xl mx-auto text-center space-y-4">
                  <p className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#fff1f2] text-[#e11d48] text-xs font-extrabold uppercase tracking-wide">
                    <Tag className="w-3.5 h-3.5" />
                    {t('offers')}
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526]">
                    {t('offersHeading')}
                  </h1>
                  <p className="text-base text-slate-600 max-w-2xl mx-auto leading-relaxed font-medium">
                    Only active promotions published directly by verified SokoStyle business owners appear here. We never display fake coupons.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('/app')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold cursor-pointer"
                    >
                      <span>Browse Live Salons</span>
                      <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="px-6 py-3 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
                    >
                      Publish Your Offer
                    </button>
                  </div>
                </div>

                {offersLoading ? (
                  <div className="text-center py-8 text-sm text-slate-500">Loading active promotions…</div>
                ) : liveOffers.length === 0 ? (
                  <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-[#f8fafc] p-8 text-center">
                    <p className="text-sm font-bold text-[#0b1526]">{t('offersEmpty')}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {liveOffers.map((offer) => (
                      <article
                        key={offer.id}
                        className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4 shadow-xs"
                      >
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="px-2.5 py-1 rounded-lg bg-[#fff1f2] text-[#e11d48] text-xs font-extrabold">
                              {offer.discountLabel}
                            </span>
                            {offer.promoCode && (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono text-xs font-bold text-[#0b1526]">
                                {offer.promoCode}
                              </span>
                            )}
                          </div>
                          <h2 className="font-display text-lg font-extrabold text-[#0b1526]">
                            {offer.title}
                          </h2>
                          <p className="text-xs font-bold text-[#006e51]">
                            {offer.businessName} · {offer.district}
                          </p>
                          {offer.description && (
                            <p className="text-sm text-slate-600 leading-relaxed">{offer.description}</p>
                          )}
                          {offer.validUntil && (
                            <p className="text-[11px] font-semibold text-slate-500">
                              Valid until {offer.validUntil}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/b/${offer.slug}`)}
                          className="w-full py-2.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Visit Salon Storefront →
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
            <TwoAudienceStrip onNavigate={onNavigate} onGetStarted={onGetStarted} />
          </>
        )}

        {/* Pricing Page (/pricing) */}
        {isPricing && (
          <>
            <section className="max-w-[1160px] mx-auto px-5 sm:px-6 py-14 space-y-10">
              <div className="text-center max-w-3xl mx-auto">
                <p className="inline-block px-3.5 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51] text-xs font-extrabold uppercase tracking-wide mb-4">
                  Transparent RWF pricing
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b1526] leading-[1.08]">
                  Simple Fixed Subscriptions. Never a Cut of Every Haircut.
                </h1>
                <p className="text-base text-slate-600 mt-4 font-medium">
                  Register free with <strong className="text-[#0b1526]">0% SokoStyle commission</strong>. Proposed validation prices shown below; automated MTN MoMo / Airtel billing is coming later.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {PRICING_TIERS.map((plan) => {
                  const isDark = Boolean(plan.featured);
                  return (
                    <div
                      key={plan.id}
                      className={`rounded-3xl p-8 border flex flex-col justify-between gap-6 ${
                        isDark
                          ? 'bg-[#0b1526] border-[#0b1526] text-white shadow-xl'
                          : 'bg-white border-slate-200 text-[#0b1526]'
                      }`}
                    >
                      <div className="space-y-4">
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
                        <h2 className="font-display text-3xl font-extrabold">{plan.name}</h2>
                        <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {plan.description}
                        </p>
                        <div className={`rounded-2xl p-5 border ${isDark ? 'bg-white/[0.06] border-white/10' : 'bg-[#f8fafc] border-slate-200'}`}>
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-display text-4xl font-extrabold tabular-nums">
                              {formatRwf(plan.priceRwf)}
                            </span>
                            <span className={`text-sm font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {plan.period}
                            </span>
                          </div>
                          <p className={`text-xs font-bold mt-2 ${isDark ? 'text-[#4ade80]' : 'text-[#006e51]'}`}>
                            0% haircut commission · {plan.capacity}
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
                      <button
                        type="button"
                        onClick={onGetStarted}
                        className={`w-full py-3.5 rounded-xl text-sm font-extrabold uppercase tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer ${
                          isDark
                            ? 'bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526]'
                            : 'bg-[#0b1526] hover:bg-slate-800 text-white'
                        }`}
                      >
                        <span>Get Started Free</span>
                        <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
            <TwoAudienceStrip onNavigate={onNavigate} onGetStarted={onGetStarted} />
          </>
        )}

        {/* Fallback for unknown solution/resource slug */}
        {!solution && !resource && !isOffers && !isPricing && (
          <section className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
            <h1 className="font-display text-3xl font-extrabold text-[#0b1526]">Page not found</h1>
            <p className="text-sm text-slate-600">
              Choose a solution or resource from the navigation menu above.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold cursor-pointer"
            >
              Return Home
            </button>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <button type="button" onClick={() => onNavigate('/')} className="cursor-pointer">
            <SokoLogo size="sm" />
          </button>
          <p className="text-xs font-medium text-slate-500">
            SokoStyle · Business Operating System for Salons &amp; Barbershops · Rwanda · RWF · Africa/Kigali
          </p>
        </div>
      </footer>
    </div>
  );
}
