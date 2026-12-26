import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Globe,
  Menu,
  Scissors,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  BUSINESS_CATEGORY_SOLUTIONS,
  PRODUCT_CAPABILITY_SOLUTIONS,
  RESOURCE_GUIDES,
} from '../data/solutionsData';
import { useLanguage, type AppLang } from '../lib/i18n';
import { SokoLogo } from './SokoLogo';

interface PublicHeaderProps {
  activePath?: string;
  onNavigate: (path: string) => void;
  onSignIn: () => void;
  onGetStarted: () => void;
}

const CAPABILITY_ICON_MAP: Record<string, typeof CalendarClock> = {
  'online-booking': CalendarClock,
  'queue-management': Ticket,
  'digital-storefronts': Globe,
  'staff-management': Users,
  'customer-management': UserCheck,
  'payments-deposits': CreditCard,
};

export function PublicHeader({
  activePath = '/',
  onNavigate,
  onSignIn,
  onGetStarted,
}: PublicHeaderProps) {
  const { lang, setLang, t } = useLanguage();
  const [openMenu, setOpenMenu] = useState<'solutions' | 'resources' | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const go = (path: string) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div
        ref={navRef}
        className="max-w-[1280px] mx-auto px-5 sm:px-6 h-[72px] flex items-center justify-between gap-6"
      >
        {/* Brand */}
        <button type="button" onClick={() => go('/')} className="shrink-0 cursor-pointer">
          <SokoLogo />
        </button>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-6 text-[14.5px] font-bold text-[#0b1526]">
          <button
            type="button"
            onClick={() => go('/app')}
            className={`inline-flex items-center gap-1.5 hover:text-[#006e51] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePath === '/app' ? 'text-[#006e51]' : ''
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-[#19c35b]" />
            {t('discover')}
          </button>

          <button
            type="button"
            onClick={() => go('/offers')}
            className={`px-3 py-1 rounded-lg text-[13.5px] font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePath === '/offers'
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#fff1f2] text-[#e11d48] hover:bg-rose-100'
            }`}
          >
            {t('offers')}
          </button>

          {/* Solutions Mega-Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'solutions' ? null : 'solutions'))}
              aria-expanded={openMenu === 'solutions'}
              className={`inline-flex items-center gap-1 hover:text-[#006e51] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                openMenu === 'solutions' || activePath.startsWith('/solutions/')
                  ? 'text-[#006e51]'
                  : ''
              }`}
            >
              <span>{t('solutions')}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  openMenu === 'solutions' ? 'rotate-180 text-[#006e51]' : 'text-slate-400'
                }`}
              />
            </button>

            {openMenu === 'solutions' && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[48px] w-[660px] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden z-50">
                <div className="grid grid-cols-2 divide-x divide-slate-100 p-5 gap-2">
                  {/* Column 1: For Beauty Businesses */}
                  <div className="pr-3 space-y-1">
                    <p className="px-3 pb-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#006e51]">
                      For Beauty Businesses
                    </p>
                    {BUSINESS_CATEGORY_SOLUTIONS.map((item) => (
                      <button
                        key={item.slug}
                        type="button"
                        onClick={() => go(`/solutions/${item.slug}`)}
                        className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#ecfdf5] transition-colors group cursor-pointer"
                      >
                        <p className="text-[13.5px] font-extrabold text-[#0b1526] group-hover:text-[#006e51] flex items-center gap-2">
                          <Scissors className="w-3.5 h-3.5 text-[#19c35b] shrink-0" />
                          <span>{item.shortLabel}</span>
                        </p>
                        <p className="text-[11.5px] text-slate-500 pl-[22px] mt-0.5 line-clamp-1 font-medium">
                          {item.tagline}
                        </p>
                      </button>
                    ))}
                  </div>

                  {/* Column 2: Business Solutions */}
                  <div className="pl-4 space-y-1">
                    <p className="px-3 pb-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-400">
                      Business Solutions
                    </p>
                    {PRODUCT_CAPABILITY_SOLUTIONS.map((item) => {
                      const Icon = CAPABILITY_ICON_MAP[item.slug] ?? Sparkles;
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => go(`/solutions/${item.slug}`)}
                          className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors group cursor-pointer"
                        >
                          <p className="text-[13.5px] font-extrabold text-[#0b1526] group-hover:text-[#006e51] flex items-center gap-2">
                            <Icon className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#006e51] shrink-0" />
                            <span>{item.shortLabel}</span>
                          </p>
                          <p className="text-[11.5px] text-slate-500 pl-[22px] mt-0.5 line-clamp-1 font-medium">
                            {item.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Two-audience footer bar */}
                <div className="bg-[#f8fafc] border-t border-slate-200 px-6 py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2 text-slate-600">
                    <strong className="text-[#0b1526]">One platform:</strong>
                    <span>Same SokoStyle engine with configurable templates.</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => go('/app')}
                      className="font-bold text-[#006e51] hover:underline cursor-pointer"
                    >
                      Explore Businesses
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onGetStarted();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0b1526] text-white font-bold hover:bg-slate-800 cursor-pointer"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              if (activePath === '/') {
                document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
              } else {
                go('/pricing');
              }
            }}
            className={`hover:text-[#006e51] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePath === '/pricing' ? 'text-[#006e51]' : ''
            }`}
          >
            {t('pricing')}
          </button>

          {/* Resources Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'resources' ? null : 'resources'))}
              aria-expanded={openMenu === 'resources'}
              className={`inline-flex items-center gap-1 hover:text-[#006e51] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                openMenu === 'resources' || activePath.startsWith('/resources/')
                  ? 'text-[#006e51]'
                  : ''
              }`}
            >
              <span>{t('resources')}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  openMenu === 'resources' ? 'rotate-180 text-[#006e51]' : 'text-slate-400'
                }`}
              />
            </button>

            {openMenu === 'resources' && (
              <div className="absolute right-0 top-[48px] w-[280px] rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 z-50 space-y-0.5">
                {RESOURCE_GUIDES.map((guide) => (
                  <button
                    key={guide.slug}
                    type="button"
                    onClick={() => go(`/resources/${guide.slug}`)}
                    className="w-full text-left flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13.5px] font-bold text-[#0b1526] hover:bg-[#ecfdf5] hover:text-[#006e51] transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{guide.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-extrabold"
            role="group"
            aria-label="Language"
          >
            {(['en', 'rw', 'fr'] as AppLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md uppercase transition-colors cursor-pointer ${
                  lang === code
                    ? 'bg-white text-[#006e51] shadow-xs'
                    : 'text-slate-500 hover:text-[#0b1526]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onSignIn();
            }}
            className="hidden sm:inline-flex px-3.5 py-2 text-sm font-bold text-slate-700 hover:text-[#0b1526] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('signIn')}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onGetStarted();
            }}
            className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold text-[#0b1526] bg-[#19c35b] hover:bg-[#14a84d] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <span>{t('getStarted')}</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#0b1526] cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white max-h-[82vh] overflow-y-auto px-5 py-5 space-y-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => go('/app')}
                className="px-4 py-2 rounded-xl bg-[#ecfdf5] text-[#006e51] text-sm font-extrabold cursor-pointer"
              >
                {t('discover')}
              </button>
              <button
                type="button"
                onClick={() => go('/offers')}
                className="px-4 py-2 rounded-xl bg-[#fff1f2] text-[#e11d48] text-sm font-extrabold cursor-pointer"
              >
                {t('offers')}
              </button>
              <button
                type="button"
                onClick={() => go('/pricing')}
                className="px-4 py-2 rounded-xl bg-slate-100 text-[#0b1526] text-sm font-extrabold cursor-pointer"
              >
                {t('pricing')}
              </button>
            </div>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-extrabold">
              {(['en', 'rw', 'fr'] as AppLang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 rounded-md uppercase cursor-pointer ${
                    lang === code ? 'bg-white text-[#006e51] shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
              For Beauty Businesses
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {BUSINESS_CATEGORY_SOLUTIONS.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => go(`/solutions/${item.slug}`)}
                  className="text-left px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold text-[#0b1526] cursor-pointer"
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Business Solutions
            </p>
            <div className="space-y-1">
              {PRODUCT_CAPABILITY_SOLUTIONS.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => go(`/solutions/${item.slug}`)}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Resources
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {RESOURCE_GUIDES.map((g) => (
                <button
                  key={g.slug}
                  type="button"
                  onClick={() => go(`/resources/${g.slug}`)}
                  className="text-left px-3 py-2 rounded-xl bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {g.title}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onSignIn();
              }}
              className="flex-1 py-3 rounded-xl border border-slate-300 text-sm font-bold text-[#0b1526] cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onGetStarted();
              }}
              className="flex-1 py-3 rounded-xl bg-[#19c35b] text-sm font-extrabold text-[#0b1526] cursor-pointer"
            >
              Get Started →
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
