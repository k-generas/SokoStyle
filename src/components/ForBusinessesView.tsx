import { useEffect } from 'react';
import { ArrowRight, CheckCircle2, ChevronRight, Layers } from 'lucide-react';
import {
  BUSINESS_ACQUISITION_PAGES,
  getBusinessAcquisitionPage,
  type BusinessAcquisitionPage,
} from '../data/businessAcquisitionPages';
import { applyHeadSeo } from '../lib/seoHead';
import { DEFAULT_PLATFORM_ORIGIN } from '../lib/seoEngine';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';

interface ForBusinessesViewProps {
  path: string;
  onNavigate: (path: string) => void;
  onSignIn: () => void;
  onGetStarted: () => void;
}

function getOrigin(): string {
  if (typeof window !== 'undefined' && window.location.origin.startsWith('https://')) {
    return window.location.origin;
  }
  return DEFAULT_PLATFORM_ORIGIN;
}

export function ForBusinessesView({
  path,
  onNavigate,
  onSignIn,
  onGetStarted,
}: ForBusinessesViewProps) {
  const clean = path.replace(/\/+$/, '') || '/for-businesses';
  const slug = clean.startsWith('/for-businesses/') ? clean.slice('/for-businesses/'.length).split('/')[0] : '';
  const page: BusinessAcquisitionPage | undefined = slug ? getBusinessAcquisitionPage(slug) : undefined;
  const isHub = !slug || !page;

  useEffect(() => {
    const origin = getOrigin();
    if (isHub) {
      const canonicalUrl = `${origin}/for-businesses`;
      applyHeadSeo({
        title: 'Salon & Barbershop Management Platform for Rwanda | SokoStyle',
        description:
          'All-in-one software for Rwanda barbershops, hair salons, beauty studios, nail salons, and spas: queues, bookings, POS, inventory, staff roles, websites, and SEO.',
        canonicalUrl,
        robots: 'index, follow',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'SoftwareApplication',
              name: 'SokoStyle Business OS',
              applicationCategory: 'BusinessApplication',
              operatingSystem: 'Web',
              url: canonicalUrl,
              offers: {
                '@type': 'Offer',
                price: 0,
                priceCurrency: 'RWF',
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
                { '@type': 'ListItem', position: 2, name: 'For Businesses', item: canonicalUrl },
              ],
            },
          ],
        },
      });
      return;
    }

    const canonicalUrl = `${origin}/for-businesses/${page.slug}`;
    applyHeadSeo({
      title: page.metaTitle,
      description: page.metaDescription,
      canonicalUrl,
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'SoftwareApplication',
            name: `SokoStyle — ${page.title}`,
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            description: page.metaDescription,
            url: canonicalUrl,
            offers: {
              '@type': 'Offer',
              price: 0,
              priceCurrency: 'RWF',
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'For Businesses', item: `${origin}/for-businesses` },
              { '@type': 'ListItem', position: 3, name: page.shortLabel, item: canonicalUrl },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: page.faqs.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          },
        ],
      },
    });
  }, [isHub, page]);

  const linkNav = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] flex flex-col">
      <PublicHeader
        activePath={path}
        onNavigate={onNavigate}
        onSignIn={onSignIn}
        onGetStarted={onGetStarted}
      />

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-5 sm:px-6 pt-8 pb-24 space-y-12">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
          <a href="/" onClick={(e) => linkNav(e, '/')} className="hover:text-[#006e51] hover:underline">Home</a>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          {isHub ? (
            <span className="text-[#0b1526]">For Businesses</span>
          ) : (
            <>
              <a href="/for-businesses" onClick={(e) => linkNav(e, '/for-businesses')} className="hover:text-[#006e51] hover:underline">
                For Businesses
              </a>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[#0b1526]">{page.shortLabel}</span>
            </>
          )}
        </nav>

        {isHub ? (
          <>
            <header className="space-y-5 max-w-3xl">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#006e51]">
                SokoStyle Business Operating System
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
                All-in-One Salon &amp; Barbershop Management Platform for Rwanda
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                Replace WhatsApp chaos, paper waiting lists, and untracked cash books with one Rwanda-first platform built for RWF pricing, Africa/Kigali hours, English, Kinyarwanda, and French.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold cursor-pointer"
                >
                  <span>Start Managing Your Business with SokoStyle</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
                <a
                  href="/pricing"
                  onClick={(e) => linkNav(e, '/pricing')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0b1526] text-sm font-extrabold"
                >
                  View RWF Pricing
                </a>
              </div>
            </header>

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {BUSINESS_ACQUISITION_PAGES.map((item) => (
                <a
                  key={item.slug}
                  href={`/for-businesses/${item.slug}`}
                  onClick={(e) => linkNav(e, `/for-businesses/${item.slug}`)}
                  className="bg-white border border-slate-200 rounded-2xl p-6 hover:border-[#006e51] transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
                      {item.eyebrow}
                    </p>
                    <h2 className="font-display text-lg font-extrabold text-[#0b1526] mt-1">
                      {item.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-3">
                      {item.howSokoStyleSolvesIt}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#006e51]">
                    Explore feature <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </a>
              ))}
            </section>
          </>
        ) : (
          <>
            <header className="space-y-5 max-w-3xl">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#006e51]">
                {page.eyebrow}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
                {page.h1}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                {page.howSokoStyleSolvesIt}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold cursor-pointer"
                >
                  <span>Start Managing Your Business with SokoStyle</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
                <a
                  href="/for-businesses"
                  onClick={(e) => linkNav(e, '/for-businesses')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0b1526] text-sm font-extrabold"
                >
                  <span>Explore SokoStyle Features</span>
                </a>
              </div>
            </header>

            {/* Problem & Why It Matters */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
                <h2 className="font-display text-lg font-extrabold text-[#0b1526]">The Business Problem</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{page.problem}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
                <h2 className="font-display text-lg font-extrabold text-[#0b1526]">Why It Matters</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{page.whyItMatters}</p>
              </div>
            </section>

            {/* Included Functionality */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#006e51]" />
                <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
                  What Is Included in SokoStyle Today
                </h2>
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {page.includedFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-[#19c35b] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* How It Works */}
            <section className="space-y-4">
              <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
                How Your Business Uses It
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {page.howToUseSteps.map((st) => (
                  <div key={st.step} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
                    <p className="font-mono text-xs font-extrabold text-[#006e51]">STEP {st.step}</p>
                    <h3 className="font-display text-base font-extrabold text-[#0b1526]">{st.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{st.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Honest Measurable Outcomes */}
            <section className="bg-[#0b1526] text-white rounded-3xl p-7 sm:p-8 space-y-4">
              <h2 className="font-display text-xl font-extrabold">
                What Results You Can Realistically Measure
              </h2>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {page.measurableResults.map((res) => (
                  <li key={res} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-[#19c35b] shrink-0 mt-0.5" />
                    <span>{res}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* FAQs */}
            <section className="space-y-3 max-w-3xl">
              <h2 className="font-display text-xl font-extrabold text-[#0b1526]">
                Frequently Asked Questions
              </h2>
              <div className="space-y-3">
                {page.faqs.map((faq) => (
                  <details key={faq.q} className="bg-white border border-slate-200 rounded-xl p-4">
                    <summary className="text-sm font-extrabold text-[#0b1526] cursor-pointer">
                      {faq.q}
                    </summary>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{faq.a}</p>
                  </details>
                ))}
              </div>
            </section>

            {/* Related Solutions */}
            <section className="pt-6 border-t border-slate-200 space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Related SokoStyle Features
              </h2>
              <div className="flex flex-wrap gap-2">
                {page.relatedSlugs.map((rel) => {
                  const r = getBusinessAcquisitionPage(rel);
                  if (!r) return null;
                  return (
                    <a
                      key={rel}
                      href={`/for-businesses/${rel}`}
                      onClick={(e) => linkNav(e, `/for-businesses/${rel}`)}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#006e51] text-xs font-bold text-[#0b1526]"
                    >
                      {r.shortLabel}
                    </a>
                  );
                })}
                <a
                  href="/explore"
                  onClick={(e) => linkNav(e, '/explore')}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#006e51] text-xs font-bold text-[#006e51]"
                >
                  Browse Public Salons →
                </a>
              </div>
            </section>
          </>
        )}
      </main>

      <PublicFooter onNavigate={onNavigate} onSignIn={onSignIn} onGetStarted={onGetStarted} />
    </div>
  );
}
