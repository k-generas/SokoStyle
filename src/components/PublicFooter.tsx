import { ChevronDown, Globe } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { SokoLogo } from './SokoLogo';
import { useLanguage, type AppLang } from '../lib/i18n';

interface PublicFooterProps {
  onNavigate: (path: string) => void;
  onSignIn?: () => void;
  onGetStarted?: () => void;
}

const LANG_OPTIONS: Array<{ code: AppLang; label: string; short: string }> = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'rw', label: 'Kinyarwanda', short: 'RW' },
  { code: 'fr', label: 'Français', short: 'FR' },
];

export function PublicFooter({
  onNavigate,
  onSignIn,
  onGetStarted,
}: PublicFooterProps) {
  const { lang, setLang } = useLanguage();
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentLang =
    LANG_OPTIONS.find((item) => item.code === lang) ?? LANG_OPTIONS[0];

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
                <button
                  type="button"
                  onClick={() => handleLink('/app')}
                  className={linkClass}
                >
                  Discover Salons &amp; Shops
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/offers')}
                  className={linkClass}
                >
                  Offers &amp; Promotions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/solutions/barbershops')}
                  className={linkClass}
                >
                  For Barbershops
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/solutions/hair-salons')}
                  className={linkClass}
                >
                  For Hair Salons
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/solutions/nail-studios')}
                  className={linkClass}
                >
                  For Nail Studios
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/solutions/queue-management')}
                  className={linkClass}
                >
                  Walk-in Queue Management
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/solutions/online-booking')}
                  className={linkClass}
                >
                  Online Booking &amp; Storefronts
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLink('/resources/how-it-works')}
                  className={linkClass}
                >
                  Solutions &amp; Guides
                </button>
              </li>
            </ul>
          </div>

          {/* Location */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-white">
              Location
            </h3>
            <div className="space-y-2.5 text-[15px] leading-relaxed text-slate-400">
              <p>Kigali, Rwanda</p>
              <p>Currency: RWF · Africa/Kigali</p>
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

          <div className="flex flex-wrap items-center gap-4">
            <div className="relative" ref={langRef}>
              <button
                type="button"
                onClick={() => setLangOpen((prev) => !prev)}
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
                  {LANG_OPTIONS.map((item) => {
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
