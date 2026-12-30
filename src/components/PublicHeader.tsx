import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Globe,
  Headphones,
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

const LANG_OPTIONS: Array<{ code: AppLang; label: string; short: string }> = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'rw', label: 'Kinyarwanda', short: 'RW' },
  { code: 'fr', label: 'Français', short: 'FR' },
];

export function PublicHeader({
  activePath = '/',
  onNavigate,
  onSignIn,
  onGetStarted,
}: PublicHeaderProps) {
  const { lang, setLang, enabledLanguages, t } = useLanguage();
  const [openMenu, setOpenMenu] = useState<'solutions' | 'resources' | 'lang' | null>(null);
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

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const go = (path: string) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <>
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
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'lang' ? null : 'lang'))}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
                openMenu === 'lang'
                  ? 'border-[#006e51] bg-emerald-50 text-[#006e51]'
                  : 'border-transparent hover:border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-[#0b1526]'
              }`}
              aria-label="Change language"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'lang'}
            >
              <Globe className="w-[18px] h-[18px]" />
            </button>

            {openMenu === 'lang' && (
              <div
                role="listbox"
                className="absolute right-0 top-full mt-2 w-40 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-30"
              >
                {LANG_OPTIONS.filter((item) => enabledLanguages.includes(item.code)).map((item) => {
                  const active = lang === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setLang(item.code);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-50 text-[#006e51]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="text-[11px] font-mono opacity-70">{item.short}</span>
                    </button>
                  );
                })}
              </div>
            )}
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

    </header>

      {/* Full-viewport Scrollable Mobile Drawer (rendered outside blurred header) */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-white flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          {/* Pinned top bar */}
          <div className="shrink-0 h-[68px] px-5 border-b border-slate-200 flex items-center justify-between gap-3 bg-white">
            <button type="button" onClick={() => go('/')} className="shrink-0 cursor-pointer">
              <SokoLogo />
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <label className="relative w-9 h-9 inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 cursor-pointer">
                <Globe className="w-[18px] h-[18px]" aria-hidden="true" />
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as AppLang)}
                  aria-label="Change language"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  {LANG_OPTIONS.filter((item) => enabledLanguages.includes(item.code)).map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1526] transition-colors cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable middle content */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-4 pb-10 space-y-5">
            {/* Primary Directory & Offers Cards */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => go('/app')}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 text-left cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-[15px] font-extrabold text-[#0b1526]">
                  <span className="w-2 h-2 rounded-full bg-[#19c35b]" />
                  <span>{t('discover')} (Salons &amp; Shops)</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#ecfdf5] text-[#006e51] text-[11px] font-extrabold shrink-0">
                  Directory
                </span>
              </button>
              <button
                type="button"
                onClick={() => go('/offers')}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 bg-white hover:bg-rose-50/40 text-left cursor-pointer"
              >
                <span className="text-[15px] font-extrabold text-[#e11d48]">
                  {t('offers')} (Daily Deals)
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#fff1f2] text-[#e11d48] text-[11px] font-extrabold shrink-0">
                  Hot Deals
                </span>
              </button>
            </div>

            {/* Quick Links Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => go('/pricing')}
                className="text-left px-3.5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[13px] font-bold text-[#0b1526] cursor-pointer"
              >
                {t('pricing')}
              </button>
              <button
                type="button"
                onClick={() => go('/resources/how-it-works')}
                className="text-left px-3.5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[13px] font-bold text-[#0b1526] cursor-pointer"
              >
                How It Works
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
                For Beauty Businesses
              </p>
              <div className="grid grid-cols-2 gap-2">
                {BUSINESS_CATEGORY_SOLUTIONS.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => go(`/solutions/${item.slug}`)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-100 text-[13px] font-bold text-[#0b1526] cursor-pointer"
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
              <div className="grid grid-cols-1 gap-1.5">
                {PRODUCT_CAPABILITY_SOLUTIONS.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => go(`/solutions/${item.slug}`)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-100 bg-white hover:bg-slate-50 text-[13px] font-bold text-slate-800 cursor-pointer"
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
              <div className="grid grid-cols-2 gap-2">
                {RESOURCE_GUIDES.filter((g) => g.slug !== 'contact-support').map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => go(`/resources/${g.slug}`)}
                    className="text-left px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[13px] font-semibold text-slate-700 cursor-pointer"
                  >
                    {g.title}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => go('/resources/contact-support')}
                className="w-full mt-2 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center gap-2 text-[14px] font-bold text-slate-700 cursor-pointer"
              >
                <Headphones className="w-4 h-4 text-slate-500" />
                <span>Support</span>
              </button>
            </div>

            {/* Primary Actions (visible cleanly once scrolled down) */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onGetStarted();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-[#19c35b] hover:bg-[#14a84d] text-[16px] font-extrabold text-[#0b1526] cursor-pointer shadow-xs"
              >
                <span>{t('getStarted')}</span>
                <ArrowRight className="w-5 h-5 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignIn();
                }}
                className="w-full py-3 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-[15px] font-bold text-[#0b1526] cursor-pointer"
              >
                {t('signIn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
