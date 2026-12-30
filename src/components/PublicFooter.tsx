import { ChevronDown, Globe } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { SokoLogo } from './SokoLogo';
import { useLanguage, type AppCountryCode, type AppLang } from '../lib/i18n';
import { SUPPORTED_COUNTRIES, getCountryConfig } from '../lib/countriesConfig';

interface PublicFooterProps {
  onNavigate: (path: string) => void;
  onSignIn?: () => void;
  onGetStarted?: () => void;
}

const LANG_OPTIONS: Array<{ code: AppLang; label: string; short: string }> = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'rw', label: 'Kinyarwanda', short: 'RW' },
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'sw', label: 'Kiswahili', short: 'SW' },
];

export function PublicFooter({
  onNavigate,
  onSignIn,
  onGetStarted,
}: PublicFooterProps) {
  const { lang, setLang, countryCode, setCountryCode, enabledLanguages } = useLanguage();
  const [langOpen, setLangOpen] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const langRef = useRef<HTMLDivElement | null>(null);
  const countryRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
      if (countryRef.current && !countryRef.current.contains(e.target as Node)) {
        setCountryOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentLang =
    LANG_OPTIONS.find((item) => item.code === lang) ?? LANG_OPTIONS[0];
  const currentCountry = getCountryConfig(countryCode);

  const handleLink = (path: string) => {
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateBusiness = () => {
    if (onGetStarted) {
      onGetStarted();
    } else {
      handleLink('/login');
    }
  };

  const handleSignIn = () => {
    if (onSignIn) {
      onSignIn();
    } else {
      handleLink('/login');
    }
  };

  const linkClass =
    'text-left text-[15px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer';

  return (
    <footer className="bg-[#0b1526] text-slate-300 border-t border-slate-800/80">
      <div className="max-w-[1280px] mx-auto px-6 pt-14 pb-36 md:pb-16 sm:pt-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {/* Brand */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => handleLink('/')}
              className="inline-flex cursor-pointer"
            >
              <SokoLogo variant="dark" size="md" />
            </button>
            <p className="text-[15px] leading-relaxed text-slate-400 max-w-[260px]">
              Run your beauty business online in minutes. Built for barbershops,
              hair salons, nail studios, spas, and independent artists in Rwanda.
            </p>
          </div>

          {/* For Businesses */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-white">
              For Businesses
            </h3>
            <ul className="space-y-3">
              <li>
                <button
                  type="button"
                  onClick={handleCreateBusiness}
                  className={linkClass}
                >
                  Create My Business
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className={linkClass}
                >
                  Owner &amp; Staff Sign In
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/pricing')}
                  className={linkClass}
                >
                  Pricing Plans
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/resources/owner-guide')}
                  className={linkClass}
                >
                  Owner Guide
                </button>
              </li>
            </ul>
          </div>

          {/* Ecosystem */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-white">
              Ecosystem
            </h3>
            <ul className="space-y-3">
              <li>
                <a
                  href="/explore"
                  onClick={(e) => { e.preventDefault(); handleLink('/explore'); }}
                  className={linkClass}
                >
                  Explore Salons &amp; Barbershops
                </a>
              </li>
              <li>
                <a
                  href="/categories"
                  onClick={(e) => { e.preventDefault(); handleLink('/categories'); }}
                  className={linkClass}
                >
                  Browse Categories
                </a>
              </li>
              <li>
                <a
                  href="/services"
                  onClick={(e) => { e.preventDefault(); handleLink('/services'); }}
                  className={linkClass}
                >
                  Services &amp; RWF Prices
                </a>
              </li>
              <li>
                <a
                  href="/locations"
                  onClick={(e) => { e.preventDefault(); handleLink('/locations'); }}
                  className={linkClass}
                >
                  Browse by Location
                </a>
              </li>
              <li>
                <a
                  href="/for-businesses"
                  onClick={(e) => { e.preventDefault(); handleLink('/for-businesses'); }}
                  className={linkClass}
                >
                  Software for Businesses
                </a>
              </li>
              <li>
                <a
                  href="/offers"
                  onClick={(e) => { e.preventDefault(); handleLink('/offers'); }}
                  className={linkClass}
                >
                  Offers &amp; Promotions
                </a>
              </li>
              <li>
                <a
                  href="/resources/how-it-works"
                  onClick={(e) => { e.preventDefault(); handleLink('/resources/how-it-works'); }}
                  className={linkClass}
                >
                  Solutions &amp; Guides
                </a>
              </li>
            </ul>
          </div>

          {/* Location */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-white">
              Region &amp; Currency
            </h3>
            <div className="space-y-2.5 text-[15px] leading-relaxed text-slate-400">
              <p>
                {currentCountry.flag} {currentCountry.name}
                {currentCountry.availability !== 'live' ? ' (Coming soon)' : ''}
              </p>
              <p>
                Currency: {currentCountry.defaultCurrency} · {currentCountry.timezone}
              </p>
              <div className="pt-1 flex flex-col items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => handleLink('/resources/contact-support')}
                  className={linkClass}
                >
                  Contact Support
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/resources/getting-started')}
                  className={linkClass}
                >
                  Getting Started Guide
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-7 border-t border-slate-800/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-400">
            © {new Date().getFullYear()} SokoStyle. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative" ref={countryRef}>
              <button
                type="button"
                onClick={() => {
                  setCountryOpen((prev) => !prev);
                  setLangOpen(false);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-700 bg-slate-900/60 hover:border-slate-500 text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
                aria-haspopup="listbox"
                aria-expanded={countryOpen}
              >
                <span>{currentCountry.flag}</span>
                <span>{currentCountry.code}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {countryOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 bottom-full mb-2 w-56 rounded-xl border border-slate-700 bg-[#0f1c30] py-1.5 shadow-xl z-20"
                >
                  {SUPPORTED_COUNTRIES.map((c) => {
                    const active = c.code === currentCountry.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setCountryCode(c.code as AppCountryCode);
                          setCountryOpen(false);
                          handleLink(c.code === 'RW' ? '/explore' : `/${c.urlPrefix}`);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 text-[#19c35b]'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span>{c.flag}</span>
                          <span>{c.name}</span>
                        </span>
                        <span className="text-[11px] font-mono opacity-80">
                          {c.availability === 'live' ? c.defaultCurrency : 'Soon'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="relative" ref={langRef}>
              <button
                type="button"
                onClick={() => {
                  setLangOpen((prev) => !prev);
                  setCountryOpen(false);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-700 bg-slate-900/60 hover:border-slate-500 text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
                aria-haspopup="listbox"
                aria-expanded={langOpen}
              >
                <Globe className="w-4 h-4 text-[#19c35b]" />
                <span>{currentLang.short}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {langOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 bottom-full mb-2 w-40 rounded-xl border border-slate-700 bg-[#0f1c30] py-1.5 shadow-xl z-20"
                >
                  {LANG_OPTIONS.filter((item) => enabledLanguages.includes(item.code)).map((item) => {
                    const active = item.code === lang;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setLang(item.code);
                          setLangOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 text-[#19c35b]'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className="text-xs font-mono opacity-80">
                          {item.short}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleLink('/resources/help-center')}
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              Support Center
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
